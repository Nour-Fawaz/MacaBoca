import os
import shutil
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .diarize import MissingToken, diarize

app = FastAPI(title="TeLaC backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("CORS_ORIGIN", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"ok": True, "token": bool(os.getenv("HF_TOKEN"))}


@app.post("/api/diarize")
def diarize_audio(file: UploadFile = File(...), num_speakers: int | None = None):
    # save the upload to a temp file since pyannote reads from disk
    suffix = Path(file.filename or "audio.wav").suffix
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        shutil.copyfileobj(file.file, tmp)
    try:
        return {"segments": diarize(tmp.name, num_speakers)}
    except MissingToken as e:
        raise HTTPException(503, str(e))
    finally:
        os.unlink(tmp.name)
