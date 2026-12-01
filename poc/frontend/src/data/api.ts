import type { Segment, Speaker } from './mock';

const BASE = 'http://localhost:8000';

export type JobStep = 'audio' | 'asr' | 'diarization' | 'merge' | 'done';
export type Job = { status: 'running' | 'done' | 'error'; step: JobStep; progress: number; error?: string };

// shape of transcript.json (see poc/backend/README.md)
export type TranscriptJson = {
  assessmentId: string;
  media: string;
  duration: number;
  language: string;
  speakers: Speaker[];
  segments: Omit<Segment, 'original' | 'verified'>[];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function startTranscription(id: string): Promise<string> {
  const res = await fetch(`${BASE}/api/transcribe/${id}`, { method: 'POST' });
  if (!res.ok) throw new Error(`Could not start transcription (${res.status})`);
  return (await res.json()).jobId;
}

export async function getJob(jobId: string): Promise<Job> {
  const res = await fetch(`${BASE}/api/jobs/${jobId}`);
  if (!res.ok) throw new Error(`Could not read job status (${res.status})`);
  return res.json();
}

export async function fetchTranscript(id: string): Promise<TranscriptJson> {
  const res = await fetch(`${BASE}/api/transcripts/${id}`);
  if (!res.ok) throw new Error(`Could not load transcript (${res.status})`);
  return res.json();
}

const languageName = (code: string) => (code === 'en' ? 'English' : code === 'zh' ? 'Mandarin' : code);

// backend json -> the Segment type the app uses
export function toSegments(t: TranscriptJson): Segment[] {
  return t.segments.map((s) => ({ ...s, language: languageName(s.language), original: s.text, verified: false }));
}

const order: JobStep[] = ['audio', 'asr', 'diarization', 'merge'];

// backend is off: fake the steps, then load the sample
async function fakeTranscribe(onJob: (j: Job) => void, cancelled: () => boolean): Promise<TranscriptJson> {
  for (let i = 0; i < order.length; i++) {
    if (cancelled()) throw new Error('cancelled');
    onJob({ status: 'running', step: order[i], progress: i / order.length });
    await sleep(1500);
  }
  onJob({ status: 'done', step: 'done', progress: 1 });
  const res = await fetch('/media/A-1005.transcript.json');
  return res.json();
}

// runs the whole job, reporting each poll through onJob
export async function transcribe(id: string, onJob: (j: Job) => void, cancelled: () => boolean): Promise<TranscriptJson> {
  let jobId: string;
  try {
    jobId = await startTranscription(id);
  } catch (e) {
    // a TypeError means the server couldn't be reached at all
    if (e instanceof TypeError) return fakeTranscribe(onJob, cancelled);
    throw e;
  }
  while (!cancelled()) {
    const job = await getJob(jobId);
    onJob(job);
    if (job.status === 'error') throw new Error(job.error ?? 'Transcription failed');
    if (job.status === 'done') return fetchTranscript(id);
    await sleep(1000);
  }
  throw new Error('cancelled');
}