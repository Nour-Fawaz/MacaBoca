import { ActionIcon, Center, Combobox, Group, Menu, Paper, Select, Text, Tooltip } from '@mantine/core';
import { IconArrowBackUp, IconArrowMerge, IconPlayerPlayFilled } from '@tabler/icons-react';
import { roles as allRoles, type Role, type Segment } from '../../../data/mock';

const NONE = 'none'; // dropdown value for "no role"

type Props = {
  segments: Segment[];
  roles: Record<string, Role | undefined>; // speaker id -> role
  setRole: (speaker: string, role: Role | undefined) => void;
  onPlay: (s: Segment) => void;
  onMerge: (from: string, into: string) => void;
  changed: boolean; // a merge or role change since the Speakers step
  onReset: () => void;
};

// one pill per detected speaker, the role applies to all of their sentences
export function SpeakerPanel({ segments, roles, setRole, onPlay, onMerge, changed, onReset }: Props) {
  const ids = [...new Set(segments.map((s) => s.speaker))].sort();
  const rows = ids.map((id) => {
    const mine = segments.filter((s) => s.speaker === id);
    return {
      id,
      count: mine.length,
      sample: mine.reduce((a, b) => (b.text.length > a.text.length ? b : a)), // longest sentence
    };
  });

  return (
    <Paper withBorder style={{ overflow: 'hidden' }}>
      {/* grey header bar, same as the chunk headers below */}
      <Group
        justify="space-between"
        wrap="nowrap"
        px="md"
        py="sm"
        bg="gray.0"
        style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}
      >
        <Text size="sm" fw={600}>
          Speakers{' '}
          <Text span size="xs" c="dimmed" fw={400}>
            · A role applies to all of that speaker's sentences. To change just one segment, click it in the transcript below.
          </Text>
        </Text>
        <Tooltip label="Reset all speakers" disabled={!changed}>
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            onClick={() => changed && onReset()}
            data-disabled={!changed || undefined}
            aria-label="reset speakers"
          >
            <IconArrowBackUp size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>

      {/* one small pill per speaker */}
      <Group gap="xs" p="md">
        {rows.map((r) => (
          // one bordered card: grey play tab on the left, name + role on top, segment count underneath
          <Group
            key={r.id}
            gap={0}
            wrap="nowrap"
            align="stretch"
            style={{ border: '1px solid var(--mantine-color-gray-3)', borderRadius: 'var(--mantine-radius-md)', overflow: 'hidden' }}
          >
            {/* grey side tab, same look as the chunk headers */}
            <Center px={8} bg="gray.0" style={{ borderRight: '1px solid var(--mantine-color-gray-2)' }}>
              <Tooltip label={`Play: “${r.sample.text}”`} multiline maw={300}>
                <ActionIcon size="sm" radius="xl" variant="filled" color="dark" onClick={() => onPlay(r.sample)} aria-label="play sample">
                  <IconPlayerPlayFilled size={10} />
                </ActionIcon>
              </Tooltip>
            </Center>
            {/* name with its segment count underneath, role centred to the right */}
            <Group gap="md" wrap="nowrap" pl={10} pr={4} py={10}>
              <div style={{ whiteSpace: 'nowrap' }}>
                <Text size="xs" fw={600}>
                  {r.id}
                </Text>
                <Text size="xs" c="dimmed" lh={1}>
                  {r.count} {r.count === 1 ? 'segment' : 'segments'}
                </Text>
              </div>
              <Select
                size="xs"
                w={150}
                variant="filled"
                radius="xl"
                // "Role" is the first option and means no role picked yet
                data={[{ value: NONE, label: 'Role' }, ...allRoles]}
                value={roles[r.id] ?? NONE}
                onChange={(v) => setRole(r.id, v && v !== NONE ? (v as Role) : undefined)}
                allowDeselect={false}
                // grey text when no role is picked yet
                styles={{ input: { color: roles[r.id] ? undefined : 'var(--mantine-color-dimmed)' } }}
                rightSectionWidth={48}
                rightSectionPointerEvents="none" // clicks still open the dropdown, except on the merge icon
                rightSection={
                  <Group gap={2} wrap="nowrap">
                    <Combobox.Chevron size="xs" />
                    {/* when the system split one person into two speakers */}
                    <Menu position="bottom-end">
                      <Menu.Target>
                        <Tooltip label="Merge into another speaker">
                          <ActionIcon
                            size="xs"
                            variant="subtle"
                            color="gray"
                            disabled={rows.length < 2}
                            aria-label="merge speaker"
                            style={{ pointerEvents: 'auto' }}
                          >
                            <IconArrowMerge size={14} />
                          </ActionIcon>
                        </Tooltip>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Label>Merge {r.id} into</Menu.Label>
                        {rows
                          .filter((x) => x.id !== r.id)
                          .map((x) => (
                            <Menu.Item key={x.id} onClick={() => onMerge(r.id, x.id)}>
                              {x.id}
                              {roles[x.id] && ` (${roles[x.id]})`}
                            </Menu.Item>
                          ))}
                      </Menu.Dropdown>
                    </Menu>
                  </Group>
                }
              />
            </Group>
          </Group>
        ))}
      </Group>
    </Paper>
  );
}
