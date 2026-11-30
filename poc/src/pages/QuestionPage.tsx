import { Anchor, Badge, Button, Grid, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageHeader, SectionCard } from '@molecules';
import { InterferenceFlag, NotesCard } from '@organisms';
import { formatDate, formatTime, type Result, type Question } from '../data/mock';
import { useStore } from '../data/store';

export function QuestionPage() {
  const { id, num } = useParams();
  return <QuestionView key={`${id}-${num}`} id={id} num={Number(num)} />;
}

function QuestionView({ id, num }: { id?: string; num: number }) {
  const navigate = useNavigate();
  const { findAssessment, updateQuestion } = useStore();
  const found = findAssessment(id);
  const q = found?.assessment.questions.find((x) => x.num === num);

  const [choice, setChoice] = useState<Result | null>(q && q.result !== 'manual' ? q.result : null);

  if (!found || !q) return <Text>Question not found.</Text>;
  const { patient, assessment: a } = found;
  const total = a.questions.length;
  const go = (n: number) => navigate(`/assessments/${a.id}/q/${n}`);

  const set = (patch: Partial<Question>) => updateQuestion(a.id, q.num, patch);
  // correct/incorrect only pick; confirm saves, verifies and moves on to the next question
  const next = () => (q.num < total ? go(q.num + 1) : navigate(`/assessments/${a.id}`));
  const confirm = () => {
    if (!choice) return;
    set({ result: choice, manual: choice !== q.autoResult, verified: true });
    next();
  };
  const label = { correct: 'Correct', incorrect: 'Incorrect', manual: 'Needs manual evaluation' };
  const autoLabel = label[q.autoResult];
  // already confirmed and the pick hasn't changed, so there's nothing new to confirm
  const unchanged = q.verified && choice === q.result;
  const changing = q.verified && choice && choice !== q.result;

  return (
    <>
      <PageHeader
        title={`Question ${q.num} · ${q.task}`}
        crumbs={[
          { label: 'Patients', to: '/patients' },
          { label: patient.name, to: `/patients/${patient.id}` },
          { label: a.name, to: `/assessments/${a.id}` },
          { label: `Question ${q.num}` },
        ]}
        subtitle={`${a.name} · ${formatDate(a.date)}`}
        right={
          <Group gap="xs">
            <Button variant="default" onClick={() => navigate(`/assessments/${a.id}`)}>
              Return to assessment
            </Button>
            <Button variant="default" disabled={q.num === 1} onClick={() => go(q.num - 1)}>
              Previous
            </Button>
            <Button disabled={q.num === total} onClick={() => go(q.num + 1)}>
              Next question
            </Button>
          </Group>
        }
      />

      <Paper bg="gray.1" withBorder p="md">
        <Group justify="space-between" mb="md">
          <Title order={5}>Question review</Title>
          {/* flag and verify sit right here instead of a hidden side panel */}
          <Group gap="md">
            <Text size="sm" c="dimmed">
              Question start {formatTime(q.start)}
            </Text>
            <InterferenceFlag flag={q.flag} onChange={(flag) => set({ flag })} />
          </Group>
        </Group>

        <Grid>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack>
              <SectionCard title="Question">
                <Text size="lg">{q.prompt}</Text>
                <Text size="xs" c="dimmed" mt="xs">
                  {a.language} · {q.task}
                </Text>
              </SectionCard>
              <SectionCard title="Answer">
                <Text size="lg">“{q.answer}”</Text>
                <Text size="sm" c="dimmed" mt="xs">
                  Expected: {q.target}
                </Text>
                <Text size="xs" c="dimmed">
                  From the transcript · answer at {formatTime(q.start + 4)}
                </Text>
              </SectionCard>
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Stack>
              <SectionCard
                title="Mark answer"
                right={
                  q.verified && (
                    <Group gap="xs">
                      <Badge variant="light" tt="none" leftSection={<IconCheck size={12} />}>
                        Verified
                      </Badge>
                      <Anchor size="xs" c="dimmed" onClick={() => set({ verified: false })}>
                        Undo
                      </Anchor>
                    </Group>
                  )
                }
              >
                <Text size="sm" c="dimmed" mb="sm">
                  {q.verified
                    ? `You confirmed this as ${label[q.result]}. Pick the other option to change it.`
                    : q.autoResult === 'manual'
                      ? 'The system could not score this answer. Mark it correct or incorrect.'
                      : `Automatic result: ${autoLabel}. Change it if needed, then confirm.`}
                </Text>
                <Group grow>
                  <Button
                    variant={choice === 'correct' ? 'light' : 'default'}
                    color="green"
                    leftSection={<IconCheck size={16} />}
                    onClick={() => setChoice('correct')}
                  >
                    Correct
                  </Button>
                  <Button
                    variant={choice === 'incorrect' ? 'light' : 'default'}
                    color="red"
                    leftSection={<IconX size={16} />}
                    onClick={() => setChoice('incorrect')}
                  >
                    Incorrect
                  </Button>
                </Group>
                <Button
                  mt="sm"
                  fullWidth
                  onClick={confirm}
                  disabled={!choice || unchanged}
                  leftSection={unchanged ? <IconCheck size={14} /> : undefined}
                >
                  {unchanged ? 'Result confirmed' : changing ? `Change result to ${label[choice]}` : 'Confirm result'}
                </Button>
              </SectionCard>
              <NotesCard
                title="Notes"
                placeholder="Notes about this question, e.g. what the interference was"
                initial={q.note}
                rows={5}
                onSave={(note) => set({ note })}
              />
            </Stack>
          </Grid.Col>
        </Grid>

        <Text size="xs" c="dimmed" mt="md">
          Question {q.num} of {total}
        </Text>
      </Paper>
    </>
  );
}
