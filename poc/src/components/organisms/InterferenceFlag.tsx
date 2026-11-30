import { Button, Group, Popover, Select, Stack, Text } from '@mantine/core';
import { IconFlag, IconFlagFilled } from '@tabler/icons-react';
import { useState } from 'react';

const reasons = ['potential parent prompting', 'potential background interference', 'other interference'];

type Props = { flag?: string; onChange: (flag?: string) => void };

// the flag chip itself opens what you can do about it
export function InterferenceFlag({ flag, onChange }: Props) {
  const [opened, setOpened] = useState(false);
  const [reason, setReason] = useState<string | null>(flag ?? reasons[0]);

  const save = (next?: string) => {
    onChange(next);
    setOpened(false);
  };

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-end" width={320} shadow="md" withArrow>
      <Popover.Target>
        {flag ? (
          // short label, thin darker orange border; the reason is in the pop-up
          <Button
            size="xs"
            variant="light"
            color="orange"
            leftSection={<IconFlagFilled size={12} />}
            onClick={() => setOpened((o) => !o)}
            style={{ border: '1px solid var(--mantine-color-orange-4)' }}
          >
            Flagged
          </Button>
        ) : (
          <Button size="xs" variant="default" leftSection={<IconFlag size={12} />} onClick={() => setOpened((o) => !o)}>
            Flag interference
          </Button>
        )}
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          <div>
            <Text fw={600} size="sm">
              {flag ? 'Interference flagged' : 'Flag interference'}
            </Text>
            <Text size="xs" c="dimmed">
              {flag
                ? 'Something may have affected this answer. Keep the flag if it did, or remove it if the answer is fine.'
                : 'Flag this question if something affected the answer, like a parent helping or background noise.'}
            </Text>
          </div>
          <Select
            size="xs"
            label="Reason"
            data={reasons}
            value={reason}
            onChange={setReason}
            allowDeselect={false}
            comboboxProps={{ withinPortal: false }}
          />
          <Group justify="flex-end" gap="xs">
            {flag && (
              <Button size="xs" variant="subtle" color="red" onClick={() => save(undefined)}>
                Remove flag
              </Button>
            )}
            <Button size="xs" onClick={() => save(reason ?? reasons[0])}>
              {flag ? 'Keep flag' : 'Flag'}
            </Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
