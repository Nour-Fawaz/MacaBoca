import { Button, Grid, Group, Paper, Stack, Switch, Text, Title } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router';
import { PageHeader, SectionCard } from '@molecules';
import { InterferenceFlag, NotesCard } from '@organisms';
import { formatDate, formatTime, type Result, type Question } from '../data/mock';
import { useStore } from '../data/store';

// remount per question so local state resets
export function QuestionPage() {
  const { id, num } = useParams();
  return <QuestionView key={`${id}-${num}`} id={id} num={Number(num)} />;
}

function QuestionView({ id, num }: { id?: string; num: number }) {
  const navigate = useNavigate();
  const { findAssessment, updateQuestion } = useStore();
  const found = findAssessment(id);
  const q = found?.assessment.questions.find((x) => x.num === num);

  if (!found || !q) return <Text>Question not found.</Text>;
  const { patient, assessment: a } = found;
  const total = a.questions.length;
  const go = (n: number) => navigate(`/assessments/${a.id}/q/${n}`);

  const set = (patch: Partial<Question>) => updateQuestion(a.id, q.num, patch);
  const result = q.result;
  const setResult = (r: Result) => set({ result: r, manual: true });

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
            <Switch
              size="sm"
              label="Verified"
              checked={q.verified}
              onChange={(e) => set({ verified: e.currentTarget.checked })}
            />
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
              <SectionCard title="Mark answer">
                <Text size="sm" c="dimmed" mb="sm">
                  Choose an outcome for this answer
                </Text>
                <Group grow>
                  <Button
                    variant={result === 'correct' ? 'light' : 'default'}
                    color="green"
                    leftSection={<IconCheck size={16} />}
                    onClick={() => setResult('correct')}
                  >
                    Correct
                  </Button>
                  <Button
                    variant={result === 'incorrect' ? 'light' : 'default'}
                    color="red"
                    leftSection={<IconX size={16} />}
                    onClick={() => setResult('incorrect')}
                  >
                    Incorrect
                  </Button>
                </Group>
              </SectionCard>
              {/* one notes box; this is the note the report shows */}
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
