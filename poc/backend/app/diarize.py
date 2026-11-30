import os
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()

MODEL = "pyannote/speaker-diarization-3.1"


class MissingToken(RuntimeError):
    pass


@lru_cache(maxsize=1)
def pipeline():
    # loaded once on first use, the model download is slow
    token = os.getenv("HF_TOKEN")
    if not token:
        raise MissingToken("HF_TOKEN is not set, see backend/.env.example")

    import torch
    from pyannote.audio import Pipeline

    p = Pipeline.from_pretrained(MODEL, use_auth_token=token)
    if torch.cuda.is_available():
        p.to(torch.device("cuda"))
    elif torch.backends.mps.is_available():
        p.to(torch.device("mps"))
    return p


def diarize(path: str, num_speakers: int | None = None) -> list[dict]:
    # returns [{start, end, speaker}] in seconds, sorted by start
    result = pipeline()(path, num_speakers=num_speakers)
    return [
        {"start": round(turn.start, 2), "end": round(turn.end, 2), "speaker": speaker}
        for turn, _, speaker in result.itertracks(yield_label=True)
    ]
