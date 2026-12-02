import json
import wave
from pathlib import Path

from .asr import MODEL as ASR_MODEL
from .asr import transcribe
from .audio import extract_wav
from .diarize import MODEL as DIARIZATION_MODEL
from .diarize import diarize

MEDIA = Path(__file__).resolve().parents[2] / "frontend" / "public" / "media"

try:
    from .merge import merge
except ImportError:
    # placeholder until part 2's merge.py exists: one segment per whisper segment,
    # speaker = the turn that overlaps it the most
    def merge(whisper_json: dict, turns: list[dict], assessment_id: str, duration: float) -> dict:
        def speaker_for(seg):
            overlap = lambda t: min(t["end"], seg["end"]) - max(t["start"], seg["start"])
            return max(turns, key=overlap)["speaker"] if turns else "SPEAKER_00"

        segments = []
        for i, s in enumerate(whisper_json["segments"], 1):
            probs = [w["probability"] for w in s["words"]] or [0]
            confidence = round(sum(probs) / len(probs), 2)
            segments.append({
                "id": f"s-{i:04d}", "chunk": int(s["start"] // 1200) + 1,
                "start": s["start"], "end": s["end"], "speaker": speaker_for(s),
                "text": s["text"], "language": whisper_json["language"],
                "confidence": confidence, "lowConfidence": confidence < 0.6 or min(probs) < 0.4,
                "words": s["words"],
            })

        speakers = []
        for sp in sorted({s["speaker"] for s in segments}):
            longest = max((s for s in segments if s["speaker"] == sp), key=lambda s: s["end"] - s["start"])
            speakers.append({"id": sp, "sample": longest["text"]})

        return {
            "assessmentId": assessment_id,
            "media": f"/media/lily-chen-{assessment_id}.mp4",
            "duration": duration,
            "language": whisper_json["language"],
            "models": {"asr": f"faster-whisper {ASR_MODEL}", "diarization": DIARIZATION_MODEL},
            "speakers": speakers,
            "segments": segments,
        }


def run(video_path: str, assessment_id: str, on_step=lambda step, progress: None) -> Path:
    # video -> transcript.json, calls on_step(step, progress) as it goes
    on_step("audio", 0.0)
    with extract_wav(video_path) as wav:
        with wave.open(wav) as w:
            duration = round(w.getnframes() / w.getframerate(), 2)
        on_step("asr", 0.25)
        whisper_json = transcribe(wav)
        on_step("diarization", 0.5)
        turns = diarize(wav)
    on_step("merge", 0.75)
    transcript = merge(whisper_json, turns, assessment_id, duration)
    out = MEDIA / f"{assessment_id}.transcript.json"
    out.write_text(json.dumps(transcript, indent=2, ensure_ascii=False))
    on_step("done", 1.0)
    return out
