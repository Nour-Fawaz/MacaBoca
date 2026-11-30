import { createContext, useContext } from 'react';
import type { Assessment, Patient, Question, Segment } from './mock';

export type Store = {
  patients: Patient[];
  findPatient: (id?: string) => Patient | undefined;
  findAssessment: (id?: string) => { patient: Patient; assessment: Assessment } | undefined;
  addPatient: (p: Patient) => void;
  updatePatient: (p: Patient) => void;
  updateAssessment: (id: string, patch: Partial<Assessment>) => void;
  updateQuestion: (assessmentId: string, num: number, patch: Partial<Question>) => void;
  saveTranscript: (assessmentId: string, segments: Segment[]) => void;
};

export const StoreContext = createContext<Store | null>(null);

// in-memory app state shared by every page, resets on refresh (no backend yet)
export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be inside StoreProvider');
  return store;
}
