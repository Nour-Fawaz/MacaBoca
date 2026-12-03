# poc

proof of concept for telac. frontend is react + mantine with mock data, backend is fastapi for speaker diarization (pyannote).

```
poc/
  frontend/   react app
  backend/    fastapi server
```

## frontend

need node 22+

```bash
cd poc/frontend
npm install
npm run dev
```

then go to http://localhost:5173. any email/password works on the login page.

if the demo data gets messy, hit the reset button in the sidebar (above log out).

## backend

need python 3.12 (pyannote doesn't like 3.13 yet)

### 1. hugging face token

- make an account at https://huggingface.co
- accept the conditions on both of these (just fill in the form):
  - https://hf.co/pyannote/segmentation-3.0
  - https://hf.co/pyannote/speaker-diarization-3.1
- go to https://hf.co/settings/tokens, make a **read** token and copy it

### 2. install

```bash
cd poc/backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

this takes a while since it pulls in torch

### 3. add ur token

```bash
cp .env.example .env
```

then paste ur token after `HF_TOKEN=` in `.env`. don't commit it, `.env` is gitignored already

### 4. transcription setup

- install ffmpeg: `sudo apt install ffmpeg` (mac: `brew install ffmpeg`)
- `faster-whisper` is in `requirements.txt`, so if you set up before it was added, run `pip install -r requirements.txt` again
- put the test video at `poc/frontend/public/media/lily-chen-A-1005.mp4`. it's gitignored, never commit videos or audio
- whisper runs on cpu (int8). the `small` model downloads on the first run, then a 2 min video takes about a minute

### 5. run it

```bash
uvicorn app.main:app --reload --port 8000
```

check http://localhost:8000/api/health, it should say `"token": true`
