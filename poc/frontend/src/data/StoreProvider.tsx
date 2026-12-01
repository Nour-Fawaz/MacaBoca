import { useEffect, useState, type ReactNode } from 'react';
import { findAssessmentIn, findPatientIn, patients as seed, type Assessment, type Patient } from './mock';
import { StoreContext, type Store } from './store';

const KEY = 'telac-poc-data-v3';

function load(): Patient[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Patient[]) : seed;
  } catch {
    return seed;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState<Patient[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(patients));
    } catch {
    }
  }, [patients]);

  const mapAssessment = (id: string, fn: (a: Assessment) => Assessment) =>
    setPatients((list) =>
      list.map((p) =>
        p.assessments.some((a) => a.id === id)
          ? { ...p, assessments: p.assessments.map((a) => (a.id === id ? fn(a) : a)) }
          : p,
      ),
    );

  const store: Store = {
    patients,
    findPatient: (id) => findPatientIn(patients, id),
    findAssessment: (id) => findAssessmentIn(patients, id),
    addPatient: (p) => setPatients((list) => [...list, p]),
    updatePatient: (p) => setPatients((list) => list.map((x) => (x.id === p.id ? p : x))),
    updateAssessment: (id, patch) => mapAssessment(id, (a) => ({ ...a, ...patch })),
    updateQuestion: (id, num, patch) =>
      mapAssessment(id, (a) => {
        const questions = a.questions.map((q) => (q.num === num ? { ...q, ...patch } : q));
        return { ...a, questions, score: questions.filter((q) => q.result === 'correct').length };
      }),
    saveTranscript: (id, segments) =>
      mapAssessment(id, (a) => {
        const chunks = new Set(segments.map((s) => s.chunk));
        const kept = (a.segments ?? []).filter((s) => !chunks.has(s.chunk));
        return { ...a, transcribed: true, segments: [...kept, ...segments].sort((x, y) => x.start - y.start) };
      }),
    setSpeakerRole: (id, speakerId, role) =>
      mapAssessment(id, (a) => {
        const speakerRoles = { ...(a.speakerRoles ?? {}) };
        if (role) speakerRoles[speakerId] = role;
        else delete speakerRoles[speakerId];
        return { ...a, speakerRoles };
      }),
    resetData: () => setPatients(seed),
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
