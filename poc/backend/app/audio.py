import os
import subprocess
import tempfile
from contextlib import contextmanager


@contextmanager
def extract_wav(video_path: str):
    # 16 kHz mono wav in a temp file, deleted when the with-block ends
    fd, wav = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", video_path, "-vn", "-ac", "1", "-ar", "16000", wav],
            check=True,
        )
        yield wav
    finally:
        os.unlink(wav)
