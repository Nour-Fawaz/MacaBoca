import { Badge, Box, Button, Group, Paper, Progress, ScrollArea, SegmentedControl, Select, Stack, Table, Text, Tooltip } from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconPencil } from '@tabler/icons-react';
import { Fragment, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref, type Dispatch, type SetStateAction } from 'react';
import { formatTime, outOfOrder, type Assessment, type Chunk, type Role, type Segment } from '../../../data/mock';
import { RecordingPlayer, type PlayerHandle } from '../RecordingPlayer';
import { SegmentEditor } from './SegmentEditor';

type Props = {
  assessment: Assessment;
  chunks: Chunk[];
  segments: Segment[];
  setSegments: Dispatch<SetStateAction<Segment[]>>;
  speakerRoles: Record<string, Role | undefined>;
  originals: Record<string, Segment>;
  ref?: Ref<{ nextUnverified: () => void }>; // lets the complete dialog jump here
};

type Filter = 'review' | 'edited' | 'verified' | 'all';

export function SafaReview({ assessment: a, chunks, segments, setSegments, speakerRoles, originals, ref }: Props) {
  const [time, setTime] = useState(chunks[0]?.start ?? 0);
  const [filter, setFilter] = useState<Filter>('all');
  const [speaker, setSpeaker] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const player = useRef<PlayerHandle>(null);
  const list = useRef<HTMLDivElement>(null); // the transcript's scroll box

  const roleOf = (s: Segment) => s.role ?? speakerRoles[s.speaker];
  const badOrder = outOfOrder(segments);
  const edited = (s: Segment) => s.text !== s.original;
  const update = (id: string, patch: Partial<Segment>) =>
    setSegments((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const counts = {
    review: segments.filter((s) => !s.verified).length,
    edited: segments.filter(edited).length,
    verified: segments.filter((s) => s.verified).length,
    all: segments.length,
  };

  const shown = segments.filter(
    (s) =>
      (filter === 'all' ||
        (filter === 'review' && !s.verified) ||
        (filter === 'edited' && edited(s)) ||
        (filter === 'verified' && s.verified)) &&
      (speaker === 'all' || roleOf(s) === speaker),
  );

  // segment under the playhead
  const playing = useMemo(
    () => [...segments].sort((x, y) => x.start - y.start).filter((s) => s.start <= time).at(-1)?.id,
    [segments, time],
  );

  const nextUnverified = () => {
    const s = segments.find((x) => !x.verified);
    if (!s) return;
    setFilter('all');
    setOpen(s.id);
    setTime(s.start);
    setTimeout(() => document.getElementById(`seg-${s.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  };

  useImperativeHandle(ref, () => ({ nextUnverified }));

  // keep the sentence being spoken in the middle of the transcript while playing
  useEffect(() => {
    const row = playing && document.getElementById(`seg-${playing}`);
    const box = list.current;
    if (!isPlaying || !row || !box) return;
    const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTo({ top: box.scrollTop + offset - box.clientHeight / 2, behavior: 'smooth' });
  }, [playing, isPlaying]);

  const taskOf = (s: Segment) => a.questions.find((q) => `${q.num}` === s.id.split('-')[0]);

  return (
    <Stack>
      {/* big video on top, transcript below */}
      <Box maw={760} w="100%" mx="auto">
        <Stack>
          <RecordingPlayer
            ref={player}
            media={a.media}
            duration={a.duration}
            time={time}
            setTime={setTime}
            markers={chunks.map((c) => c.start)}
            label={`Chunk ${chunks.find((c) => time >= c.start && time < c.end)?.id ?? 1}`}
            speed
            onPlayingChange={setIsPlaying}
          />
          <div>
            <Group justify="space-between" mb={4}>
              <Text size="xs" c="dimmed">
                Review progress
              </Text>
              <Text size="xs" fw={600}>
                {counts.verified} / {counts.all} verified
              </Text>
            </Group>
            <Progress value={(counts.verified / Math.max(1, counts.all)) * 100} size="sm" />
          </div>
        </Stack>
      </Box>

      <div>
        <Group justify="space-between" mb="md">
          <SegmentedControl
            size="xs"
            styles={{ label: { padding: '4px 12px' } }} // a bit more room around each label
            value={filter}
            onChange={(v) => setFilter(v as Filter)}
            data={[
              { value: 'all', label: `All ${counts.all}` },
              { value: 'review', label: `To review ${counts.review}` },
              { value: 'edited', label: `Edited ${counts.edited}` },
              { value: 'verified', label: `Verified ${counts.verified}` },
            ]}
          />
          <Group gap="xs">
            <Select
              size="xs"
              w={150}
              value={speaker}
              onChange={(v) => setSpeaker(v ?? 'all')}
              allowDeselect={false}
              data={[
                { value: 'all', label: 'Speaker: All' },
                ...['Experimenter', 'Child', 'Parent'].map((r) => ({ value: r, label: `Speaker: ${r}` })),
              ]}
            />
            <Button size="xs" variant="subtle" onClick={nextUnverified} disabled={counts.review === 0}>
              Next unverified
            </Button>
          </Group>
        </Group>

        <ScrollArea h={480} offsetScrollbars type="auto" viewportRef={list}>
          <Stack>
          {chunks.map((c) => {
            const inChunk = segments.filter((s) => s.chunk === c.id);
            const rows = shown.filter((s) => s.chunk === c.id);
            let lastTask = '';
            return (
              <Paper key={c.id} withBorder style={{ overflow: 'hidden' }}>
                <Group justify="space-between" px="md" py="sm" bg="gray.0" style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
                  <Group gap="xs">
                    <Text fw={600} size="sm">
                      Chunk {c.id} · {formatTime(c.start)} – {formatTime(c.end)}
                    </Text>
                    <Badge size="sm" variant="light" tt="none">
                      {c.language}
                    </Badge>
                  </Group>
                  <Text size="xs" c="dimmed">
                    {inChunk.filter((s) => s.verified).length} / {inChunk.length} verified
                  </Text>
                </Group>

                {rows.length === 0 ? (
                  <Text size="sm" c="dimmed" p="md">
                    Nothing matches this filter.
                  </Text>
                ) : (
                  <Table verticalSpacing={10} horizontalSpacing="md" withRowBorders={false} highlightOnHover>
                    <Table.Tbody>
                      {rows.map((s) => {
                        // label each new task inside the chunk
                        const q = taskOf(s);
                        const header = q && q.task !== lastTask ? q : undefined;
                        const firstHeader = lastTask === '';
                        if (q) lastTask = q.task;
                        const isOpen = open === s.id;
                        return (
                          <Fragment key={s.id}>
                            {header && (
                              <Table.Tr>
                                <Table.Td
                                  colSpan={4}
                                  pt="md"
                                  pb={4}
                                  style={firstHeader ? undefined : { borderTop: '1px solid var(--mantine-color-gray-2)' }}
                                >
                                  <Text size="xs" fw={600} c="dimmed">
                                    {header.task} · {formatTime(header.start)}
                                  </Text>
                                </Table.Td>
                              </Table.Tr>
                            )}
                            {isOpen ? (
                              <Table.Tr id={`seg-${s.id}`}>
                                <Table.Td
                                  colSpan={4}
                                  p="xs"
                                  style={{ cursor: 'pointer' }}
                                  onClick={(e) => {
                                    if (!(e.target as HTMLElement).closest('input, textarea, button, a, label')) setOpen(null);
                                  }}
                                >
                                  <SegmentEditor
                                    segment={s}
                                    role={roleOf(s)}
                                    original={{ start: originals[s.id].start, role: speakerRoles[s.speaker] }}
                                    update={(patch) => update(s.id, patch)}
                                    onReplay={() => player.current?.playRange(s.start, s.end)}
                                    orderError={badOrder.get(s.id)}
                                    onVerify={() => {
                                      update(s.id, { verified: true });
                                      setOpen(null);
                                    }}
                                  />
                                </Table.Td>
                              </Table.Tr>
                            ) : (
                              <Table.Tr
                                id={`seg-${s.id}`}
                                onClick={() => {
                                  setOpen(s.id);
                                  setTime(s.start);
                                }}
                                // only highlight what's being spoken while the video plays
                                bg={badOrder.has(s.id) ? 'red.0' : isPlaying && playing === s.id ? 'cyan.0' : undefined}
                                // red outline when the timestamp is out of order
                                style={{
                                  cursor: 'pointer',
                                  outline: badOrder.has(s.id) ? '1px solid var(--mantine-color-red-4)' : undefined,
                                  outlineOffset: -1,
                                }}
                              >
                                <Table.Td w={60}>
                                  <Text size="xs" c={badOrder.has(s.id) ? 'red.7' : 'dimmed'} fw={badOrder.has(s.id) ? 600 : undefined}>
                                    {formatTime(s.start)}
                                  </Text>
                                </Table.Td>
                                <Table.Td w={110}>
                                  <Text size="sm" c="dimmed">
                                    {roleOf(s) ?? s.speaker}
                                  </Text>
                                </Table.Td>
                                <Table.Td>
                                  <Text size="sm">{s.text}</Text>
                                </Table.Td>
                                <Table.Td w={150} ta="right">
                                  {badOrder.has(s.id) ? (
                                    <Tooltip label={badOrder.get(s.id)}>
                                      <Badge size="sm" variant="light" color="red" tt="none" fw={500} leftSection={<IconAlertTriangle size={12} />}>
                                        Out of order
                                      </Badge>
                                    </Tooltip>
                                  ) : (
                                    <SegmentStatus segment={s} edited={edited(s)} />
                                  )}
                                </Table.Td>
                              </Table.Tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </Table.Tbody>
                  </Table>
                )}
              </Paper>
            );
          })}
          </Stack>
        </ScrollArea>
      </div>
    </Stack>
  );
}

function SegmentStatus({ segment: s, edited }: { segment: Segment; edited: boolean }) {
  return (
    <Group gap={6} justify="flex-end" wrap="nowrap">
      {edited && (
        <Tooltip label="Edited">
          <IconPencil size={14} color="var(--mantine-color-gray-6)" />
        </Tooltip>
      )}
      {s.verified ? (
        <Tooltip label="Verified">
          <IconCheck size={16} color="var(--mantine-color-cyan-7)" />
        </Tooltip>
      ) : (
        <Badge size="sm" variant="light" color="yellow" tt="none" fw={500}>
          {s.lowConfidence ? 'Low confidence' : 'Unverified'}
        </Badge>
      )}
    </Group>
  );
}
