import { useState, type ReactNode } from 'react';
import { findAssessmentIn, findPatientIn, patients as seed, type Assessment, type Patient } from './mock';
import { StoreContext, type Store } from './store';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState<Patient[]>(seed);

  // apply a change to one assessment wherever it lives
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
      mapAssessment(id, (a) => ({ ...a, questions: a.questions.map((q) => (q.num === num ? { ...q, ...patch } : q)) })),
    saveTranscript: (id, segments) =>
      mapAssessment(id, (a) => {
        const chunks = new Set(segments.map((s) => s.chunk));
        const kept = (a.segments ?? []).filter((s) => !chunks.has(s.chunk));
        return { ...a, transcribed: true, segments: [...kept, ...segments].sort((x, y) => x.start - y.start) };
      }),
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
