import wave
from functools import lru_cache

MODEL = "small"


@lru_cache(maxsize=1)
def model():
    # loaded once on first use, the model download is slow.
    # cpu only: on cuda, faster-whisper needs cuda 12 libs that pip's torch doesn't ship
    from faster_whisper import WhisperModel

    return WhisperModel(MODEL, device="cpu", compute_type="int8")


def load_wav(path: str):
    # 16 kHz mono 16-bit wav from audio.py -> float32 samples. reading it ourselves
    # skips faster-whisper's own decoder, which breaks on the newest av
    import numpy as np

    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def transcribe(path: str) -> dict:
    # path must be a wav from audio.py. returns the whisper_json shape from backend/README.md
    segments, info = model().transcribe(load_wav(path), word_timestamps=True, vad_filter=True)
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
                    {"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word.strip(), "probability": round(float(w.probability), 3)}
                    for w in s.words or []
                ],
            }
            for s in segments
        ],
    }
