import math

# split rules
MAX_PAUSE = 1.0  # seconds of silence before a new segment
MAX_LENGTH = 15.0  # seconds before a segment is cut
SENTENCE_END = (".", "?", "!")

# confidence rules
LOW_MEAN = 0.6  # segment average under this is low confidence
LOW_WORD = 0.4  # any single word under this is low confidence

CHUNK_SECONDS = 1200  # 20 min chunks

MODELS = {"asr": "faster-whisper small", "diarization": "pyannote/speaker-diarization-3.1"}
NO_SPEAKER = "UNKNOWN"  # only used when diarization found nobody


def merge(
    whisper_json: dict,
    turns: list[dict],
    assessment_id: str,
    duration: float,
    media: str | None = None,
) -> dict:
    """combines whisper output with diarize() output. returns the transcript.json dict"""
    language = whisper_json.get("language", "en")
    words = [w for s in whisper_json.get("segments", []) for w in s.get("words", [])]
    words = [clean(w) for w in words if w["word"].strip()]
    for w in words:
        w["speaker"] = speaker_for(w, turns)

    segments = []
    for group in split(words):
        segments.append(segment(group, len(segments) + 1, language))

    return {
        "assessmentId": assessment_id,
        "media": media,
        "duration": duration,
        "language": language,
        "models": MODELS,
        "speakers": speakers(segments),
        "segments": segments,
    }


def clean(w: dict) -> dict:
    # whisper puts a leading space on each word and can hand back numpy numbers
    return {
        "start": round(float(w["start"]), 2),
        "end": round(float(w["end"]), 2),
        "word": w["word"].strip(),
        "probability": round(float(w["probability"]), 2),
    }


def overlap(w: dict, t: dict) -> float:
    return min(w["end"], t["end"]) - max(w["start"], t["start"])


def gap(w: dict, t: dict) -> float:
    # distance between the word and the turn, 0 if they touch
    return max(t["start"] - w["end"], w["start"] - t["end"], 0)


def speaker_for(w: dict, turns: list[dict]) -> str:
    # most overlap wins, otherwise the nearest turn
    if not turns:
        return NO_SPEAKER
    best = max(turns, key=lambda t: overlap(w, t))
    if overlap(w, best) > 0:
        return best["speaker"]
    return min(turns, key=lambda t: gap(w, t))["speaker"]


def ends_sentence(word: str) -> bool:
    # "dog..." is a trailing pause, not the end of a sentence
    return word.endswith(SENTENCE_END) and not word.endswith("...")


def split(words: list[dict]) -> list[list[dict]]:
    groups: list[list[dict]] = []
    for w in words:
        cur = groups[-1] if groups else None
        if (
            cur is None
            or w["speaker"] != cur[-1]["speaker"]
            or ends_sentence(cur[-1]["word"])
            or w["start"] - cur[-1]["end"] > MAX_PAUSE
            or w["end"] - cur[0]["start"] > MAX_LENGTH
        ):
            groups.append([w])
        else:
            cur.append(w)
    return groups


def segment(group: list[dict], n: int, language: str) -> dict:
    probs = [w["probability"] for w in group]
    mean = sum(probs) / len(probs)
    start = group[0]["start"]
    return {
        "id": f"s-{n:04d}",
        "chunk": math.floor(start / CHUNK_SECONDS) + 1,
        "start": start,
        "end": group[-1]["end"],
        "speaker": group[0]["speaker"],
        "text": " ".join(w["word"] for w in group),
        "language": language,
        "confidence": round(mean, 2),
        "lowConfidence": mean < LOW_MEAN or min(probs) < LOW_WORD,
        "words": [{k: w[k] for k in ("start", "end", "word", "probability")} for w in group],
    }


def speakers(segments: list[dict]) -> list[dict]:
    # each speaker's sample is their longest segment, first one wins a tie
    longest: dict[str, dict] = {}
    for s in segments:
        best = longest.get(s["speaker"])
        if best is None or s["end"] - s["start"] > best["end"] - best["start"]:
            longest[s["speaker"]] = s
    return [{"id": sp, "sample": longest[sp]["text"]} for sp in sorted(longest)]
