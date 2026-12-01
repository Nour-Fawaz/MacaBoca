import { Anchor, Group, Progress, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconFileText } from '@tabler/icons-react';
import { Link } from 'react-router';
import { SectionCard } from '@molecules';
import type { Assessment, Patient } from '../../data/mock';
import { downloadTxt, transcriptText } from '../../data/transcript';

type Props = { patient: Patient; assessment: Assessment };

export function TranscriptCard({ patient, assessment: a }: Props) {
  const segs = a.segments ?? [];
  const verified = segs.filter((s) => s.verified).length;
  const chunks = new Set(segs.map((s) => s.chunk)).size;

  return (
    <SectionCard title="Transcript">
      <Stack gap="xs">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" color={a.transcribed ? 'cyan' : 'gray'}>
            <IconFileText size={16} />
          </ThemeIcon>
          <div style={{ flex: 1 }}>
            <Group justify="space-between">
              <Text size="sm" fw={600}>
                {a.transcribed ? 'Annotated transcript' : 'No transcript yet.'}
              </Text>
              {segs.length > 0 && (
                <Text size="xs" c="dimmed">
                  {verified} / {segs.length} segments verified · {chunks} {chunks === 1 ? 'chunk' : 'chunks'}
                </Text>
              )}
            </Group>
            <Group gap="md">
              <Anchor component={Link} to={`/assessments/${a.id}/safa`} size="xs">
                {segs.length > 0 ? 'Review transcript' : a.transcribed ? 'Review in SAFA' : 'Open in SAFA'}
              </Anchor>
              {segs.length > 0 && (
                <Anchor size="xs" onClick={() => downloadTxt(patient, a, transcriptText(patient, a, segs, a.speakerRoles ?? {}))}>
                  Download .txt
                </Anchor>
              )}
            </Group>
          </div>
        </Group>
        {segs.length > 0 && <Progress value={(verified / segs.length) * 100} size="sm" />}
      </Stack>
    </SectionCard>
  );
}
