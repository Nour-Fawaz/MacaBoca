import json
import os
import shutil
import tempfile
import threading
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from . import pipeline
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


# in-memory jobs, lost on restart which is fine for the poc
jobs: dict[str, dict] = {}
running: dict[str, str] = {}  # assessment id -> job id


def run_job(job_id: str, assessment_id: str, video: Path):
    job = jobs[job_id]

    def on_step(step, progress):
        job.update(step=step, progress=progress)

    try:
        pipeline.run(str(video), assessment_id, on_step)
        job["status"] = "done"
    except Exception as e:
        job.update(status="error", error=str(e))
    finally:
        running.pop(assessment_id, None)


@app.post("/api/transcribe/{assessment_id}")
def start_transcription(assessment_id: str):
    # a second request while this assessment is running gets the same job back
    if assessment_id in running:
        return {"jobId": running[assessment_id]}
    video = pipeline.MEDIA / f"lily-chen-{assessment_id}.mp4"
    if not video.exists():
        raise HTTPException(404, f"no video for {assessment_id}")
    job_id = uuid.uuid4().hex[:8]
    jobs[job_id] = {"status": "running", "step": "audio", "progress": 0.0}
    running[assessment_id] = job_id
    threading.Thread(target=run_job, args=(job_id, assessment_id, video), daemon=True).start()
    return {"jobId": job_id}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404, "job not found")
    return jobs[job_id]


@app.get("/api/transcripts/{assessment_id}")
def get_transcript(assessment_id: str):
    path = pipeline.MEDIA / f"{assessment_id}.transcript.json"
    if not path.exists():
        raise HTTPException(404, f"no transcript for {assessment_id}")
    return json.loads(path.read_text())
