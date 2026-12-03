"""run the whole pipeline on any audio/video by hand and save every step.

    python -m tests.samples.try_audio path/to/video.mp4 A-1005 [--speakers 3]

writes tests/samples/<file name>/: whisper.json, turns.json, transcript.json, segments.csv
"""

import argparse
import csv
import json
import os
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

from app.diarize import diarize
from app.merge import merge

FFMPEG = os.getenv("FFMPEG", "ffmpeg")  # point this at another ffmpeg if it's not on PATH
HERE = Path(__file__).parent


def to_wav(src: str, dst: str):
    # 16 kHz mono is what both whisper and pyannote want
    subprocess.run([FFMPEG, "-loglevel", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", dst], check=True)


def whisper(wav: str) -> dict:
    from faster_whisper import WhisperModel

    # pass samples instead of the path, faster-whisper's own decoder clashes with newer av versions
    with wave.open(wav) as w:
        audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, info = model.transcribe(audio, word_timestamps=True)
    return {
        "language": info.language,
        "segments": [
            {
                "start": round(s.start, 2),
                "end": round(s.end, 2),
                "text": s.text.strip(),
                "avg_logprob": round(s.avg_logprob, 3),
                "no_speech_prob": round(s.no_speech_prob, 3),
                "words": [
                    {"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word, "probability": round(w.probability, 3)}
                    for w in s.words
                ],
            }
            for s in segments
        ],
    }


def save_csv(transcript: dict, path: Path):
    cols = ["id", "chunk", "start", "end", "speaker", "confidence", "lowConfidence", "text"]
    with open(path, "w", newline="") as f:
        out = csv.writer(f)
        out.writerow(cols)
        for s in transcript["segments"]:
            out.writerow([s[c] for c in cols])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("assessment_id")
    ap.add_argument("--speakers", type=int, default=None, help="how many people talk, if you know")
    args = ap.parse_args()

    out = HERE / Path(args.file).stem
    out.mkdir(exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        wav = f"{tmp}/audio.wav"
        print("audio...")
        to_wav(args.file, wav)
        with wave.open(wav) as w:
            duration = round(w.getnframes() / w.getframerate(), 2)
        print("whisper...")
        words = whisper(wav)
        print("diarization...")
        turns = diarize(wav, num_speakers=args.speakers)

    print("merge...")
    transcript = merge(words, turns, args.assessment_id, duration, media=f"/media/{Path(args.file).name}")

    for name, data in [("whisper", words), ("turns", turns), ("transcript", transcript)]:
        (out / f"{name}.json").write_text(json.dumps(data, indent=2) + "\n")
    save_csv(transcript, out / "segments.csv")
    print(f"saved to {out}")


if __name__ == "__main__":
    main()
