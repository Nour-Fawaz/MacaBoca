import { Box, Group, Paper, Title } from '@mantine/core';
import type { ReactNode } from 'react';

type Props = { title: string; right?: ReactNode; children: ReactNode };

// white card with a title row; body fills the card height
export function SectionCard({ title, right, children }: Props) {
  return (
    <Paper withBorder p="md" h="100%" style={{ display: 'flex', flexDirection: 'column' }}>
      <Group justify="space-between" mb="sm">
        <Title order={5}>{title}</Title>
        {right}
      </Group>
      <Box style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{children}</Box>
    </Paper>
  );
}
