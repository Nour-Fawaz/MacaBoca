import json
from pathlib import Path

import pytest

from app.merge import merge

SAMPLE = Path(__file__).parents[2] / "frontend/public/media/A-1005.transcript.json"


def word(start, end, text, p=0.9):
    # whisper words come with a leading space
    return {"start": start, "end": end, "word": f" {text}", "probability": p}


def run(words, turns, duration=60.0):
    whisper = {"language": "en", "segments": [{"start": 0, "end": 0, "text": "", "words": words}]}
    return merge(whisper, turns, "A-test", duration)


def texts(out):
    return [s["text"] for s in out["segments"]]


A = {"start": 0.0, "end": 100.0, "speaker": "A"}


# speakers


def test_word_across_two_turns_gets_the_bigger_overlap():
    turns = [{"start": 0.0, "end": 1.2, "speaker": "A"}, {"start": 1.2, "end": 3.0, "speaker": "B"}]
    out = run([word(1.0, 2.0, "hello")], turns)  # 0.2 s in A, 0.8 s in B
    assert out["segments"][0]["speaker"] == "B"


def test_word_with_no_turn_gets_the_nearest():
    turns = [{"start": 0.0, "end": 1.0, "speaker": "A"}, {"start": 5.0, "end": 6.0, "speaker": "B"}]
    out = run([word(4.0, 4.5, "hi")], turns)  # 3 s from A, 0.5 s from B
    assert out["segments"][0]["speaker"] == "B"


def test_no_turns_at_all():
    out = run([word(0.0, 0.5, "hi")], [])
    assert out["segments"][0]["speaker"] == "UNKNOWN"


# split rules


def test_split_on_speaker_change():
    turns = [{"start": 0.0, "end": 1.0, "speaker": "A"}, {"start": 1.0, "end": 2.0, "speaker": "B"}]
    out = run([word(0.1, 0.5, "hi"), word(1.1, 1.5, "hey")], turns)
    assert texts(out) == ["hi", "hey"]
    assert [s["speaker"] for s in out["segments"]] == ["A", "B"]


@pytest.mark.parametrize("end", [".", "?", "!"])
def test_split_after_sentence_end(end):
    out = run([word(0.0, 0.3, f"one{end}"), word(0.4, 0.7, "two")], [A])
    assert texts(out) == [f"one{end}", "two"]


def test_no_split_on_ellipsis():
    out = run([word(0.0, 0.3, "dog..."), word(0.4, 0.7, "running.")], [A])
    assert texts(out) == ["dog... running."]


def test_split_on_pause_over_one_second():
    out = run([word(0.0, 0.5, "a"), word(1.5, 2.0, "b"), word(3.1, 3.5, "c")], [A])
    assert texts(out) == ["a b", "c"]  # 1.0 s gap stays, 1.1 s gap splits


def test_split_when_segment_passes_15_seconds():
    words = [word(i, i + 0.9, f"w{i}") for i in range(20)]  # no pauses, no punctuation
    out = run(words, [A])
    first, second = out["segments"]
    assert first["end"] - first["start"] <= 15
    assert first["words"][-1]["word"] == "w14"
    assert second["start"] == 15


# confidence


def test_confidence_is_mean_word_probability():
    out = run([word(0.0, 0.3, "a", 0.9), word(0.4, 0.7, "b", 0.7)], [A])
    s = out["segments"][0]
    assert s["confidence"] == 0.8
    assert s["lowConfidence"] is False


def test_low_confidence_from_mean():
    out = run([word(0.0, 0.3, "a", 0.55), word(0.4, 0.7, "b", 0.6)], [A])
    assert out["segments"][0]["lowConfidence"] is True


def test_low_confidence_from_one_bad_word():
    out = run([word(0.0, 0.3, "a", 0.99), word(0.4, 0.7, "b", 0.99), word(0.8, 1.0, "c", 0.39)], [A])
    s = out["segments"][0]
    assert s["confidence"] > 0.6
    assert s["lowConfidence"] is True


# chunks and ids


def test_chunk_boundary_at_1200_seconds():
    words = [word(1199.0, 1199.5, "before."), word(1200.0, 1200.5, "after.")]
    out = run(words, [{"start": 1190.0, "end": 1210.0, "speaker": "A"}], duration=1300.0)
    assert [s["chunk"] for s in out["segments"]] == [1, 2]
    assert [s["id"] for s in out["segments"]] == ["s-0001", "s-0002"]


def test_speaker_sample_is_longest_segment():
    words = [word(0.0, 0.5, "short."), word(1.0, 3.0, "much longer one."), word(3.5, 4.0, "end.")]
    out = run(words, [A])
    assert out["speakers"] == [{"id": "A", "sample": "much longer one."}]


# full sample


@pytest.mark.skipif(not SAMPLE.exists(), reason="sample transcript missing")
def test_matches_sample_transcript():
    sample = json.loads(SAMPLE.read_text())
    # rebuild what whisper and pyannote would have given us
    whisper = {
        "language": sample["language"],
        "segments": [
            {"start": s["start"], "end": s["end"], "text": s["text"], "words": [word(**w_args(w)) for w in s["words"]]}
            for s in sample["segments"]
        ],
    }
    turns = [{"start": s["start"], "end": s["end"], "speaker": s["speaker"]} for s in sample["segments"]]
    out = merge(whisper, turns, sample["assessmentId"], sample["duration"], media=sample["media"])
    assert out == sample


def w_args(w):
    return {"start": w["start"], "end": w["end"], "text": w["word"], "p": w["probability"]}
