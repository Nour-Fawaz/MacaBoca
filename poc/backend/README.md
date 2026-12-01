# backend

fastapi server for transcription (whisper) and speaker diarization (pyannote). setup steps are in [../README.md](../README.md#backend)

quick version once it's set up:

```bash
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

## pipeline

```
video.mp4 → audio.wav → whisper (what + when)       ┐
                      → diarization (who + when)    ┴→ merge → transcript.json → SAFA
```

## who owns what

| file | part | status |
|---|---|---|
| `app/diarize.py` | speakers + merge | done |
| `app/main.py` | whisper + server | `/api/health` and `/api/diarize` done, transcribe endpoints to add |
| `app/audio.py`, `app/asr.py`, `app/pipeline.py` | whisper + server | to do |
| `app/merge.py`, `tests/test_merge.py` | speakers + merge | to do |

## shared functions

don't change these without telling the other part.

```python
# app/diarize.py (exists)
def diarize(path: str, num_speakers: int | None = None) -> list[dict]:
    """who spoke when. returns [{"start": 0.8, "end": 3.1, "speaker": "SPEAKER_00"}, ...]
    sorted by start, times in seconds"""

# app/merge.py (to do)
def merge(whisper_json: dict, turns: list[dict], assessment_id: str, duration: float) -> dict:
    """combines whisper output with diarize() output. returns the transcript.json dict (format below)"""
```

`whisper_json` is what `app/asr.py` produces from faster-whisper with `word_timestamps=True`:

```json
{
  "language": "en",
  "segments": [
    {
      "start": 0.8, "end": 3.1, "text": "Hi Lily, are you ready to start?",
      "avg_logprob": -0.21, "no_speech_prob": 0.01,
      "words": [ { "start": 0.8, "end": 1.08, "word": "Hi", "probability": 0.97 } ]
    }
  ]
}
```

## output: `transcript.json`

saved to `poc/frontend/public/media/<assessmentId>.transcript.json`. full example (hand-written sample, gets overwritten by the real run): `poc/frontend/public/media/A-1005.transcript.json`

```json
{
  "assessmentId": "A-1005",
  "media": "/media/lily-chen-A-1005.mp4",
  "duration": 31.5,
  "language": "en",
  "models": { "asr": "faster-whisper small", "diarization": "pyannote/speaker-diarization-3.1" },
  "speakers": [ { "id": "SPEAKER_00", "sample": "longest sentence by this speaker" } ],
  "segments": [
    {
      "id": "s-0001", "chunk": 1, "start": 0.8, "end": 3.1, "speaker": "SPEAKER_00",
      "text": "Hi Lily, are you ready to start?", "language": "en",
      "confidence": 0.95, "lowConfidence": false,
      "words": [ { "start": 0.8, "end": 1.08, "word": "Hi", "probability": 0.97 } ]
    }
  ]
}
```

the frontend turns each segment into a `Segment` (`poc/frontend/src/data/mock.ts`) and adds `original = text` and `verified = false` itself.

### merge rules
1. each word gets the speaker whose turn overlaps it the most. if no turn overlaps, use the nearest turn
2. start a new segment when the speaker changes, after a word ending in `.` `?` `!`, after a pause over 1 s, or when a segment passes 15 s
3. `confidence` = average word probability. `lowConfidence` = confidence < 0.6, or any word < 0.4
4. `chunk` = `floor(start / 1200) + 1` (20 min chunks). ids are `s-0001`, `s-0002`, ...
5. each speaker's `sample` = their longest segment's text

## api

| call | returns | status |
|---|---|---|
| `GET /api/health` | `{ ok, token }` | done |
| `POST /api/diarize` (file upload) | `{ segments: [{start, end, speaker}] }` | done |
| `POST /api/transcribe/{assessmentId}` | `{ "jobId": "..." }`. ignore a second request while that assessment's job is running | to do |
| `GET /api/jobs/{jobId}` | `{ "status": "running" \| "done" \| "error", "step": "audio" \| "asr" \| "diarization" \| "merge" \| "done", "progress": 0-1, "error"?: "..." }` | to do |
| `GET /api/transcripts/{assessmentId}` | the `transcript.json` | to do |

the frontend calls `http://localhost:8000` directly (cors is set from `CORS_ORIGIN` in `.env`).

## extra setup for transcription

- ffmpeg: `sudo apt install ffmpeg` (mac: `brew install ffmpeg`)
- add `faster-whisper` to `requirements.txt`, then `pip install -r requirements.txt` again
- the test video goes in `poc/frontend/public/media/lily-chen-A-1005.mp4`. it's gitignored, never commit videos or audio
