import { ActionIcon, AspectRatio, Center, Group, Paper, Select, Slider, Stack, Text } from '@mantine/core';
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react';
import { useEffect, useImperativeHandle, useRef, useState, type Dispatch, type Ref, type SetStateAction } from 'react';
import { formatTime } from '../../data/mock';

// lets the transcript play one sentence from start to end
export type PlayerHandle = { playRange: (start: number, end: number) => void };

type Props = {
  duration: number;
  time: number;
  setTime: Dispatch<SetStateAction<number>>;
  media?: string; // video url; without one the fake player is shown
  markers?: number[]; // question starts
  label?: string;
  speed?: boolean; // show playback speed
  onPlayingChange?: (playing: boolean) => void;
  ref?: Ref<PlayerHandle>;
};

// real video when the assessment has media, otherwise a placeholder with fake playback
export function RecordingPlayer({ duration, time, setTime, media, markers = [], label, speed, onPlayingChange, ref }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState('1');
  const [videoLength, setVideoLength] = useState<number>();
  const [stopAt, setStopAt] = useState<number>(); // end of the sentence being replayed
  const total = (media && videoLength) || duration;

  const setPlayingState = (p: boolean) => {
    setPlaying(p);
    onPlayingChange?.(p);
    if (!p) setStopAt(undefined);
  };
  // the video reports play/pause through its own events
  const play = () => (video.current ? void video.current.play() : setPlayingState(true));
  const pause = () => (video.current ? video.current.pause() : setPlayingState(false));
  const toggle = () => (playing ? pause() : play());

  useImperativeHandle(ref, () => ({
    playRange: (start, end) => {
      if (video.current) video.current.currentTime = start;
      setTime(start);
      setStopAt(end);
      play();
    },
  }));

  // fake player: tick once a second
  useEffect(() => {
    if (media || !playing) return;
    const id = setInterval(() => setTime((t) => Math.min(duration, t + Number(rate))), 1000);
    return () => clearInterval(id);
  }, [media, playing, rate, duration, setTime]);

  useEffect(() => {
    if (video.current) video.current.playbackRate = Number(rate);
  }, [rate]);

  // time was changed from outside (slider, clicked sentence): move the video there.
  // small differences are just the video's own updates, so leave those alone
  useEffect(() => {
    const v = video.current;
    if (v && Math.abs(v.currentTime - time) > 0.25) v.currentTime = time;
  }, [time]);

  // replay reached the end of the sentence
  useEffect(() => {
    if (stopAt !== undefined && time >= stopAt) pause();
  });

  const Play = playing ? IconPlayerPauseFilled : IconPlayerPlayFilled;

  return (
    <Stack gap="sm">
      <Paper withBorder bg={media ? 'black' : 'gray.2'} style={{ overflow: 'hidden' }}>
        <AspectRatio ratio={16 / 9}>
          {media ? (
            <video
              ref={video}
              src={media}
              style={{ objectFit: 'contain', cursor: 'pointer' }}
              onClick={toggle}
              onLoadedMetadata={(e) => {
                setVideoLength(e.currentTarget.duration);
                e.currentTarget.currentTime = time;
              }}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onPlay={() => setPlayingState(true)}
              onPause={() => setPlayingState(false)}
            />
          ) : (
            <Center pos="relative">
              {label && (
                <Text size="xs" c="dimmed" pos="absolute" top={10} left={12}>
                  {label}
                </Text>
              )}
              <ActionIcon size={56} radius="xl" variant="white" color="gray" onClick={toggle} aria-label="play">
                <Play size={24} />
              </ActionIcon>
            </Center>
          )}
        </AspectRatio>
      </Paper>

      <Paper withBorder p="sm">
        <Group gap="sm" wrap="nowrap">
          <ActionIcon variant="subtle" color="gray" onClick={toggle} aria-label="play">
            <Play size={16} />
          </ActionIcon>
          {speed && (
            <Select
              size="xs"
              w={70}
              value={rate}
              onChange={(v) => setRate(v ?? '1')}
              data={['0.5', '1', '1.5', '2'].map((v) => ({ value: v, label: `${v}x` }))}
              allowDeselect={false}
            />
          )}
          <Slider
            style={{ flex: 1 }}
            min={0}
            max={total}
            step={0.1}
            value={Math.min(time, total)}
            onChange={(t) => {
              setStopAt(undefined);
              setTime(t);
            }}
            label={formatTime}
            marks={markers.filter((m) => m <= total).map((m) => ({ value: m }))}
            size="sm"
          />
          <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
            {formatTime(time)} / {formatTime(total)}
          </Text>
        </Group>
      </Paper>
    </Stack>
  );
}
