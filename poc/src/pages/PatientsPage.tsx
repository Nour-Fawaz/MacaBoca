import { Button, Group, Pagination, Paper, SegmentedControl, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { PageHeader } from '@molecules';
import { AddPatientModal, PatientList } from '@organisms';
import { useStore } from '../data/store';

const PAGE = 10;

// workflow a: many patients, so search, filter and page through them
export function PatientsPage() {
  const { patients: list, addPatient } = useStore();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);

  const needsReview = (p: (typeof list)[number]) => p.assessments.some((a) => !a.reviewed);
  const reviewCount = list.filter(needsReview).length;

  const q = search.toLowerCase();
  const shown = list.filter(
    (p) => (p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) && (filter === 'all' || needsReview(p)),
  );
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages);
  const from = (current - 1) * PAGE;

  return (
    <>
      <PageHeader title="Patients" subtitle={`${list.length} patients · ${reviewCount} with assessments to review`} />
      <Paper withBorder p="md">
        <Group justify="space-between" mb="sm">
          <Group gap="sm">
            <TextInput
              placeholder="Search by name or ID"
              value={search}
              onChange={(e) => {
                setSearch(e.currentTarget.value);
                setPage(1);
              }}
              w={280}
            />
            <SegmentedControl
              value={filter}
              onChange={(v) => {
                setFilter(v);
                setPage(1);
              }}
              data={[
                { value: 'all', label: 'All' },
                { value: 'review', label: `Needs review (${reviewCount})` },
              ]}
            />
          </Group>
          <Button onClick={() => setAdding(true)}>Add patient</Button>
        </Group>

        <PatientList patients={shown.slice(from, from + PAGE)} />

        {shown.length > 0 && (
          <Group justify="space-between" mt="md">
            <Text size="xs" c="dimmed">
              Showing {from + 1}–{Math.min(from + PAGE, shown.length)} of {shown.length}
            </Text>
            <Pagination size="sm" total={pages} value={current} onChange={setPage} />
          </Group>
        )}
      </Paper>

      <AddPatientModal
        opened={adding}
        nextId={`P-${String(124 + list.length).padStart(4, '0')}`}
        onClose={() => setAdding(false)}
        onAdd={(p) => {
          addPatient(p);
          setAdding(false);
        }}
      />
    </>
  );
}
