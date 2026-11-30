# backend

FastAPI server for the parts the browser can't do, starting with speaker diarization (pyannote).

## setup

1. Accept the conditions for [pyannote/segmentation-3.0](https://hf.co/pyannote/segmentation-3.0) and [pyannote/speaker-diarization-3.1](https://hf.co/pyannote/speaker-diarization-3.1).
2. Make a **read** token at [hf.co/settings/tokens](https://hf.co/settings/tokens).
3. Install and add the token:

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then paste the token after HF_TOKEN=
```

## run

```bash
uvicorn app.main:app --reload --port 8000
```

- `GET /api/health` returns whether the token is set
- `POST /api/diarize` takes an audio `file` (wav is safest) and optional `num_speakers`, returns `{ segments: [{ start, end, speaker }] }`

The first diarize call downloads the model, so it's slow once.

```bash
curl -F file=@sample.wav "localhost:8000/api/diarize?num_speakers=3"
```
