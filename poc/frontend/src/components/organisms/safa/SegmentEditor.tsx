import { Anchor, Button, Group, Paper, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconCheck, IconPlayerPlayFilled } from '@tabler/icons-react';
import { useState } from 'react';
import { formatTime, roles, type Role, type Segment } from '../../../data/mock';

type Props = {
  segment: Segment;
  role?: Role;
  original: { start: number; role?: Role };
  update: (patch: Partial<Segment>) => void;
  onReplay: () => void;
  onVerify: () => void;
  orderError?: string; // onset is out of order with a neighbouring line
};

// only accepts mm:ss, anything else snaps back to the old value
const toSeconds = (v: string) => {
  const m = v.trim().match(/^(\d{1,2}):([0-5]\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : undefined;
};

// every field is editable (supervisor feedback)
export function SegmentEditor({ segment: s, role, original, update, onReplay, onVerify, orderError }: Props) {
  const [onset, setOnset] = useState(formatTime(s.start));
  const changed = s.text !== s.original;

  return (
    <Paper withBorder p="md" style={{ borderColor: 'var(--mantine-color-cyan-3)' }}>
      <Stack gap="sm">
        <TextInput value={s.text} onChange={(e) => update({ text: e.currentTarget.value })} size="md" data-autofocus />
        <Group align="flex-end" gap="sm">
          <TextInput
            label="Onset"
            size="xs"
            w={80}
            value={onset}
            error={!!orderError}
            onChange={(e) => {
              const v = e.currentTarget.value;
              setOnset(v);
              // apply as soon as it's a valid time so the order check and verify update live
              const sec = toSeconds(v);
              if (sec !== undefined) update({ start: sec });
            }}
            onBlur={() => {
              const sec = toSeconds(onset);
              if (sec !== undefined) update({ start: sec });
              else setOnset(formatTime(s.start));
            }}
          />
          <Select
            label="Speaker"
            size="xs"
            w={170}
            data={roles}
            value={role ?? null}
            placeholder={s.speaker}
            onChange={(v) => v && update({ role: v as Role })}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
          <Select
            label="Language"
            size="xs"
            w={120}
            data={['English', 'Mandarin']}
            value={s.language}
            onChange={(v) => v && update({ language: v })}
            allowDeselect={false}
          />
          <Group gap="xs" ml="auto">
            <Anchor
              size="xs"
              onClick={() => {
                // no role of its own, so it follows the speaker's role again
                update({ text: s.original, start: original.start, role: undefined });
                setOnset(formatTime(original.start));
              }}
            >
              Revert to original
            </Anchor>
            <Button size="xs" variant="default" leftSection={<IconPlayerPlayFilled size={12} />} onClick={onReplay}>
              Replay
            </Button>
            {/* can't verify a line with a bad timestamp */}
            <Button size="xs" leftSection={<IconCheck size={14} />} onClick={onVerify} disabled={!!orderError}>
              Verify
            </Button>
          </Group>
        </Group>
        {orderError && (
          <Text size="xs" c="red.7">
            Onset is out of order. {orderError}.
          </Text>
        )}
        {/* only when this sentence has its own speaker */}
        {s.role && (
          <Anchor size="xs" w="fit-content" onClick={() => update({ role: undefined })}>
            Reset to speaker's role{original.role ? ` (${original.role})` : ''}
          </Anchor>
        )}
        <Text size="xs" c="dimmed">
          Original (AI, read-only): “{s.original}” · {formatTime(original.start)} · {s.speaker} · {s.language}
          {changed && <Text span size="xs" fw={600} c="dark"> · Edited</Text>}
        </Text>
      </Stack>
    </Paper>
  );
}
