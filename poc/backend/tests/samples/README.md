# samples

real outputs from running the pipeline on actual recordings, so we can see what whisper, pyannote and `merge()` really give back (not just the hand-written sample).

no audio or video goes in here, just the json/csv outputs.

## how it fits in the pipeline

```
video.mp4 ─ ffmpeg ─→ audio.wav (16 kHz mono)
                         ├─ faster-whisper small ─→ whisper.json     what was said + word timings
                         └─ diarize()           ─→ turns.json       who spoke when
                                                     │
                         merge(whisper, turns) ─→ transcript.json  ─→ frontend SAFA review
                                               └→ segments.csv      same thing, easy to skim
```

| file | made by | what's in it |
|---|---|---|
| `whisper.json` | faster-whisper (`app/asr.py` once part 1 is done) | `{ language, segments: [{ start, end, text, words: [{ start, end, word, probability }] }] }` |
| `turns.json` | `app/diarize.py` | `[{ start, end, speaker }]` |
| `transcript.json` | `app/merge.py` | the final format from `backend/README.md`, what the frontend loads |
| `segments.csv` | `try_audio.py` | one row per segment, for skimming in a spreadsheet |

## lily-chen-A-1005

`lily-chen-A-1005/`, from `frontend/public/media/lily-chen-A-1005.mp4` (2:00)

- whisper: 17 lines, all english
- pyannote: 16 turns, **1 speaker** (even when forced to 2 or 3)
- merge: 17 segments, all `SPEAKER_00`, 2 low confidence

turns out the only voice is the **automatic test voice**, not lily. it's a picture-pointing task ("the girl has the apples", "press the start button to keep going") and lily taps the screen instead of talking. the gaps between lines are basically silent (~ -60 dB vs ~ -20 dB when the voice is talking).

| id | time | text | confidence |
|---|---|---|---|
| s-0001 | 0:00 | and you will find the right picture. | 0.87 |
| s-0002 | 0:02 | Let's try it out. | 0.98 |
| s-0003 | 0:04 | Are you ready? | 1.00 |
| s-0004 | 0:13 | The picture is on the bed. | 0.99 |
| s-0005 | 0:23 | Keep it up. | 0.99 |
| s-0006 | 0:25 | Let's do some more. | 1.00 |
| s-0007 | 0:26 | Press the start button to keep going. | 0.95 |
| s-0008 | 0:41 | The blue snake is eating apples. | 0.93 |
| s-0009 | 0:50 | The girl has the apples. | 0.99 |
| s-0010 | 0:56 | The apples. | **0.36 low** |
| s-0011 | 1:04 | The farmer has the pumpkin. | 0.78 **low** ("farmer" was 0.02) |
| s-0012 | 1:14 | The girl makes the cakes. | 0.85 |
| s-0013 | 1:23 | The cat plays with the ball. | 0.99 |
| s-0014 | 1:31 | The squirrel has the flowers. | 0.93 |
| s-0015 | 1:40 | The duck has the leaf. | 0.96 |
| s-0016 | 1:47 | The horse eats the carrots. | 0.99 |
| s-0017 | 1:55 | The fox points at the tree. | 0.93 |

things worth knowing:
- **s-0010 "The apples."** is faint and pyannote didn't count it as speech, so it got the nearest speaker. could be lily repeating it quietly, or noise. worth a listen
- this video is good for testing whisper, but useless for testing diarization. we need a clip where lily or a clinician actually talks back

## test on your own audio

works on any audio or video ffmpeg can open (mp4, mov, wav, mp3, m4a...).

1. setup from `poc/README.md` done (venv + `.env` with your hf token)
2. install ffmpeg: `brew install ffmpeg` (mac) or `sudo apt install ffmpeg`
3. install whisper if part 1 hasn't added it to `requirements.txt` yet:

   ```bash
   pip install faster-whisper
   ```

4. from `poc/backend`:

   ```bash
   source .venv/bin/activate
   python -m tests.samples.try_audio path/to/recording.mp4 A-1234
   # if you know how many people talk, it helps pyannote:
   python -m tests.samples.try_audio path/to/recording.mp4 A-1234 --speakers 3
   ```

5. outputs land in `tests/samples/<file name>/`. open `segments.csv` and check:
   - are the speakers right? if two people got merged, try `--speakers`
   - are lines cut in weird places? tweak `MAX_PAUSE` / `MAX_LENGTH` at the top of `app/merge.py`
   - are too many/few lines flagged low confidence? tweak `LOW_MEAN` / `LOW_WORD`

a 2 min clip takes ~2 min on a laptop cpu. the first run also downloads the whisper and pyannote models.

if ffmpeg isn't on your PATH, point at it with `FFMPEG=/path/to/ffmpeg python -m tests.samples.try_audio ...`

**don't commit the recordings.** only the output folder goes in git, and only if it's not a real patient.
