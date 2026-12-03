import { Button, Group, Menu, Stepper, Text, Tooltip } from '@mantine/core';
import { IconCheck, IconChevronDown, IconFileText, IconPrinter, IconShare2, IconTable } from '@tabler/icons-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '@molecules';
import { CompleteDialog, SafaReview, SafaSelect, SafaSpeakers, SafaTranscribe } from '@organisms';
import { toSegments, type TranscriptJson } from '../data/api';
import { useStore } from '../data/store';
import { downloadCsv, downloadTxt, printPdf, transcriptCsv, transcriptText } from '../data/transcript';
import { chunksFor, outOfOrder, segmentsFor, speakers as detected, type Role, type Segment } from '../data/mock';

const steps = ['Select', 'Transcribe', 'Speakers', 'Review', 'Complete'];

// remount per assessment so local state resets
export function SafaPage() {
  const { id } = useParams();
  return <SafaView key={id} id={id} />;
}

function SafaView({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { findAssessment, saveTranscript, updateAssessment, setSpeakerRole } = useStore();
  const found = findAssessment(id);
  const a0 = found?.assessment;
  const usesPipeline = Boolean(a0?.media); // assessments with media use the real pipeline

  const chunks = useMemo(() => (found ? chunksFor(found.assessment) : []), [found]);
  const allSegments = useMemo(() => (found ? segmentsFor(found.assessment) : []), [found]);
  const mockOriginals = useMemo(() => Object.fromEntries(allSegments.map((s) => [s.id, s])), [allSegments]);

  const saved = a0?.segments ?? [];
  const savedChunks = new Set(saved.map((s) => s.chunk));
  const loadSegments = (ids: number[]) => [
    ...saved.filter((s) => ids.includes(s.chunk)),
    ...allSegments.filter((s) => ids.includes(s.chunk) && !savedChunks.has(s.chunk)),
  ];
  const firstStep = (ids: number[]) => (ids.every((c) => savedChunks.has(c)) ? 3 : 1);

  // a saved transcript opens straight on Review, no stepper
  const [reviewOnly, setReviewOnly] = useState(saved.length > 0);
  const [step, setStep] = useState(saved.length > 0 ? 3 : 0);
  const [selected, setSelected] = useState<number[]>(Array.from(savedChunks));
  const [segments, setSegments] = useState<Segment[]>(saved);
  const [pipelineOriginals, setPipelineOriginals] = useState<Record<string, Segment>>(() =>
    Object.fromEntries(saved.map((s) => [s.id, { ...s, text: s.original }])),
  );
  const [redo, setRedo] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [jumpTo, setJumpTo] = useState<string>(); // sentence picked with Play on the Speakers step
  const review = useRef<{ nextUnverified: () => void }>(null);

  // roles live on the assessment, so they can be changed later
  const defaultRoles = Object.fromEntries(detected.map((s) => [s.id, s.role]));
  const roles: Record<string, Role | undefined> = { ...(usesPipeline ? {} : defaultRoles), ...a0?.speakerRoles };
  const speakerList: { id: string; sample: string }[] = usesPipeline ? (a0?.speakers ?? []) : detected;
  const originals = usesPipeline ? pipelineOriginals : mockOriginals;

  const picked = chunks.filter((c) => selected.includes(c.id));
  const startTranscribe = () => {
    if (usesPipeline) {
      setSegments([]);
      setStep(1);
      return;
    }
    setSegments(redo ? allSegments.filter((s) => selected.includes(s.chunk)) : loadSegments(selected));
    setStep(redo ? 1 : firstStep(selected));
  };
  const retranscribe = () => {
    setReviewOnly(false);
    setRedo(true);
    setSelected([]);
    setSegments([]);
    setStep(0);
  };
  const doneTranscribing = useCallback(() => setStep(2), []);
  const cancelTranscribing = useCallback(() => setStep(0), []);

  if (!found) return <Text>Assessment not found.</Text>;
  const { patient, assessment: a } = found;
  const badOrder = outOfOrder(segments).size;

  // real pipeline finished: load segments + speakers
  const donePipeline = (t?: TranscriptJson) => {
    if (!t) return;
    const segs = toSegments(t);
    setSegments(segs);
    setPipelineOriginals(Object.fromEntries(segs.map((s) => [s.id, s])));
    updateAssessment(a.id, { speakers: t.speakers, speakerRoles: {} });
    setStep(2);
  };

  return (
    <>
      <PageHeader
        title="Transcribe & annotate"
        crumbs={[
          { label: 'Patients', to: '/patients' },
          { label: patient.name, to: `/patients/${patient.id}` },
          { label: a.name, to: `/assessments/${a.id}` },
          { label: 'SAFA' },
        ]}
        right={
          step === 3 && (
            <Group gap="sm">
              <Group gap={4} c="dimmed">
                <IconCheck size={14} />
                <Text size="xs">All changes saved</Text>
              </Group>
              {reviewOnly && (
                <Button variant="default" onClick={retranscribe}>
                  Re-transcribe
                </Button>
              )}
              <Menu position="bottom-end">
                <Menu.Target>
                  <Button variant="default" leftSection={<IconShare2 size={14} />} rightSection={<IconChevronDown size={14} />}>
                    Export
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  {/* exports whatever is on screen, even mid-review */}
                  <Menu.Item
                    leftSection={<IconFileText size={14} />}
                    onClick={() => downloadTxt(patient, a, transcriptText(patient, a, segments, roles))}
                  >
                    Text (.txt)
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconPrinter size={14} />}
                    onClick={() => printPdf(patient, a, transcriptText(patient, a, segments, roles))}
                  >
                    PDF
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconTable size={14} />}
                    onClick={() => downloadCsv(patient, a, transcriptCsv(segments, roles))}
                  >
                    Spreadsheet (.csv)
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
              {/* blocked until every timestamp is back in order */}
              <Tooltip
                label={`Fix ${badOrder} out-of-order ${badOrder === 1 ? 'timestamp' : 'timestamps'} first`}
                disabled={badOrder === 0}
              >
                <Button data-disabled={badOrder > 0 || undefined} onClick={() => badOrder === 0 && setDialog(true)}>
                  Complete annotation
                </Button>
              </Tooltip>
            </Group>
          )
        }
      />

      {!reviewOnly && (
        <Stepper active={step} size="xs" mb="lg" allowNextStepsSelect={false} onStepClick={setStep}>
          {steps.map((s) => (
            <Stepper.Step key={s} label={s} />
          ))}
        </Stepper>
      )}

      {step === 0 && <SafaSelect chunks={chunks} selected={selected} setSelected={setSelected} onNext={startTranscribe} />}
      {step === 1 && (
        <SafaTranscribe
          chunks={picked}
          assessmentId={usesPipeline ? a.id : undefined}
          onDone={usesPipeline ? donePipeline : doneTranscribing}
          onCancel={cancelTranscribing}
        />
      )}
      {step === 2 && (
        <SafaSpeakers
          speakers={speakerList.map((s) => ({ ...s, role: roles[s.id] }))}
          segments={segments}
          setRole={(sid, role) => setSpeakerRole(a.id, sid, role)}
          onNext={() => {
            setJumpTo(undefined);
            setStep(3);
          }}
          onPlay={(segId) => {
            setJumpTo(segId);
            setStep(3);
          }}
        />
      )}
      {step === 3 && (
        <SafaReview
          assessment={a}
          chunks={picked}
          segments={segments}
          setSegments={setSegments}
          speakerRoles={roles}
          originals={originals}
          startAt={jumpTo}
          ref={review}
        />
      )}

      <CompleteDialog
        opened={dialog}
        onClose={() => setDialog(false)}
        segments={segments}
        onFirstUnverified={() => {
          setDialog(false);
          review.current?.nextUnverified();
        }}
        onComplete={() => {
          // roles stay on the assessment (speakerRoles), not baked into each segment
          saveTranscript(a.id, segments);
          setStep(4);
          navigate(`/assessments/${a.id}`);
        }}
      />
    </>
  );
}