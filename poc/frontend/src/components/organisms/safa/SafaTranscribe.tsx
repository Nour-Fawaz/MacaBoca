import { Button, Group, Loader, Paper, Progress, Stack, Text, Title } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { transcribe, type JobStep, type TranscriptJson } from '../../../data/api';
import { formatTime, type Chunk } from '../../../data/mock';

type Props = {
  chunks: Chunk[];
  assessmentId?: string; // set for assessments that use the real pipeline
  onDone: (t?: TranscriptJson) => void;
  onCancel: () => void;
};

export function SafaTranscribe({ chunks, assessmentId, onDone, onCancel }: Props) {
  if (assessmentId) return <PipelineProgress assessmentId={assessmentId} onDone={onDone} onCancel={onCancel} />;
  return <ChunkProgress chunks={chunks} onDone={onDone} onCancel={onCancel} />;
}

const pipelineSteps: { key: JobStep; label: string }[] = [
  { key: 'audio', label: 'Extracting audio' },
  { key: 'asr', label: 'Transcribing' },
  { key: 'diarization', label: 'Identifying speakers' },
  { key: 'merge', label: 'Combining' },
];

// real pipeline: polls the backend (or fakes it if the backend is off)
function PipelineProgress({
  assessmentId,
  onDone,
  onCancel,
}: {
  assessmentId: string;
  onDone: (t?: TranscriptJson) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<JobStep>('audio');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // keep the latest onDone without restarting the job when the parent re-renders
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    let cancelled = false;
    transcribe(
      assessmentId,
      (job) => {
        if (cancelled) return;
        setStep(job.step);
        setProgress(job.progress);
      },
      () => cancelled,
    )
      .then((t) => {
        if (!cancelled) onDoneRef.current(t);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [assessmentId, attempt]);

  const retry = () => {
    setError(null);
    setStep('audio');
    setProgress(0);
    setAttempt((n) => n + 1);
  };

  const active = step === 'done' ? pipelineSteps.length : pipelineSteps.findIndex((s) => s.key === step);

  return (
    <Paper withBorder p="lg" maw={760} mx="auto">
      <Title order={4}>Transcribing the recording...</Title>
      <Text size="sm" c="dimmed" mb="md">
        Creating the transcript with timestamps and speaker labels.
      </Text>
      <Progress value={Math.max(progress, active / pipelineSteps.length) * 100} animated={!error} mb="md" />

      <Stack gap={0}>
        {pipelineSteps.map((s, i) => (
          <Group key={s.key} justify="space-between" py="xs" style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
            <Text size="sm" fw={600} c={i > active ? 'dimmed' : undefined}>
              {s.label}
            </Text>
            {i < active ? (
              <Group gap={4} c="cyan.7">
                <IconCheck size={14} />
                <Text size="xs">Done</Text>
              </Group>
            ) : i === active && !error ? (
              <Group gap={6}>
                <Loader size={12} />
                <Text size="xs" fw={600}>
                  In progress
                </Text>
              </Group>
            ) : (
              <Text size="xs" c="dimmed">
                Waiting
              </Text>
            )}
          </Group>
        ))}
      </Stack>

      {error && (
        <Text size="sm" c="red" mt="md">
          {error}
        </Text>
      )}

      <Group justify="space-between" mt="xl">
        <Text size="xs" c="dimmed">
          You'll go to the next step automatically when it's done.
        </Text>
        <Group>
          {error && <Button onClick={retry}>Try again</Button>}
          <Button variant="default" onClick={onCancel}>
            Cancel transcription
          </Button>
        </Group>
      </Group>
    </Paper>
  );
}

// fake progress for the mock assessments, a couple of seconds per chunk
function ChunkProgress({ chunks, onDone, onCancel }: { chunks: Chunk[]; onDone: () => void; onCancel: () => void }) {
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (done >= chunks.length) {
      const t = setTimeout(onDone, 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDone((d) => d + 1), 2000);
    return () => clearTimeout(t);
  }, [done, chunks.length, onDone]);

  const current = Math.min(done + 1, chunks.length);

  return (
    <Paper withBorder p="lg" maw={760} mx="auto">
      <Title order={4}>
        Transcribing {current} of {chunks.length} {chunks.length === 1 ? 'chunk' : 'chunks'}...
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        Creating the transcript with timestamps, speaker and language labels.
      </Text>
      <Progress value={((done + 0.5) / chunks.length) * 100} animated mb="md" />

      <Stack gap={0}>
        {chunks.map((c, i) => (
          <Group key={c.id} justify="space-between" py="xs" style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
            <Text size="sm" fw={600} c={i > done ? 'dimmed' : undefined}>
              Chunk {c.id}{' '}
              <Text span size="xs" c="dimmed" fw={400}>
                · {c.tasks.length} tasks · {c.language}
              </Text>
            </Text>
            <Group gap="lg">
              <Text size="xs" c="dimmed">
                {formatTime(c.start)} – {formatTime(c.end)}
              </Text>
              {i < done ? (
                <Group gap={4} c="cyan.7">
                  <IconCheck size={14} />
                  <Text size="xs">Done</Text>
                </Group>
              ) : i === done ? (
                <Group gap={6}>
                  <Loader size={12} />
                  <Text size="xs" fw={600}>
                    In progress
                  </Text>
                </Group>
              ) : (
                <Text size="xs" c="dimmed">
                  Waiting
                </Text>
              )}
            </Group>
          </Group>
        ))}
      </Stack>

      <Group justify="space-between" mt="xl">
        <Text size="xs" c="dimmed">
          You'll go to the next step automatically when it's done.
        </Text>
        <Button variant="default" onClick={onCancel}>
          Cancel transcription
        </Button>
      </Group>
    </Paper>
  );
}