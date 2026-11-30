import { PageHeader } from '@molecules';
import { AssessmentTable } from '@organisms';
import { useStore } from '../data/store';

// every assessment across patients, same list as the patient page
export function AssessmentsPage() {
  const { patients } = useStore();
  const owner = new Map(patients.flatMap((p) => p.assessments.map((a) => [a.id, p.name] as const)));
  const assessments = patients.flatMap((p) => p.assessments);

  return (
    <>
      <PageHeader
        title="Assessments"
        subtitle={`${assessments.length} assessments · ${assessments.filter((a) => !a.reviewed).length} not reviewed`}
      />
      <AssessmentTable title="All assessments" assessments={assessments} patientName={(a) => owner.get(a.id) ?? ''} />
    </>
  );
}
