import { Badge, Button, Grid, Group, Paper, Stack, Text } from '@mantine/core';
import { IconCheck, IconFileText, IconScissors, IconWaveSine } from '@tabler/icons-react';
import { WarningChip } from '@atoms';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '@molecules';
import { NotesCard, QuestionList, RecordingPlayer, TranscriptCard } from '@organisms';
import { formatDate } from '../data/mock';
import { useStore } from '../data/store';

export function AssessmentPage() {
  const { id } = useParams();
  return <AssessmentView key={id} id={id} />;
}

function AssessmentView({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { findAssessment, updateAssessment } = useStore();
  const [time, setTime] = useState(0);
  const found = findAssessment(id);

  if (!found) return <Text>Assessment not found.</Text>;
  const { patient, assessment: a } = found;
  const percent = Math.round((a.score / a.maxScore) * 100);

  return (
    <>
      <PageHeader
        title={`${a.name} · ${a.language}`}
        titleRight={
          a.reviewed ? (
            <Badge variant="light" tt="none" leftSection={<IconCheck size={12} />}>
              Reviewed
            </Badge>
          ) : (
            <WarningChip label="Not reviewed" />
          )
        }
        crumbs={[
          { label: 'Patients', to: '/patients' },
          { label: patient.name, to: `/patients/${patient.id}` },
          { label: a.name },
        ]}
        subtitle={`${formatDate(a.date)} · Overall score ${percent}%`}
        rightAlign="bottom"
        right={
          <Group gap="xs">
            {/* uc14 */}
            <Button
              variant="default"
              leftSection={<IconCheck size={14} />}
              onClick={() => updateAssessment(a.id, { reviewed: !a.reviewed })}
            >
              {a.reviewed ? 'Mark as not reviewed' : 'Mark as reviewed'}
            </Button>
            {/* workflow b: whole recording */}
            <Button
              variant="default"
              leftSection={<IconWaveSine size={14} />}
              onClick={() => navigate(`/assessments/${a.id}/safa?mode=full`)}
            >
              Annotate in SAFA
            </Button>
            {/* workflow c: pick parts first */}
            <Button
              variant="default"
              leftSection={<IconScissors size={14} />}
              onClick={() => navigate(`/assessments/${a.id}/safa`)}
            >
              Refine in SAFA
            </Button>
            <Button leftSection={<IconFileText size={14} />} onClick={() => navigate(`/assessments/${a.id}/report`)}>
              Generate report
            </Button>
          </Group>
        }
      />

      <Paper bg="gray.1" withBorder p="md">
        <Grid>
          <Grid.Col span={{ base: 12, md: 5 }}>
            <Stack>
              <RecordingPlayer
                duration={a.duration}
                time={time}
                setTime={setTime}
                markers={a.questions.map((q) => q.start)}
                label="Assessment recording"
              />
              <TranscriptCard assessment={a} />
              <NotesCard title="Assessment notes" placeholder="Notes about the assessment" initial={a.notes} />
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 7 }}>
            {/* stretches to the height of the left column */}
            <QuestionList assessment={a} onSeek={setTime} />
          </Grid.Col>
        </Grid>
      </Paper>
    </>
  );
}
