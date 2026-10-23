export interface Attendee {
  id: string; name: string; surname: string; firstName: string; middleName: string;
  suffix: string; phone: string; email: string; address: string;
  attendeesStatus: '1st Time Guest' | 'Regular Attender'; birthdate: string;
  dateOfBaptism?: string; dateOfSubmission: string; infoRequested: string[];
  prayerRequest: string; submittedAt?: string; department?: string;
}

export const snapshotKey = 'upc-admin-attendees-v1';
export const snapshotLifetime = 5 * 60 * 1000;

export function clearSnapshot() {
  try { localStorage.removeItem(snapshotKey); } catch { /* Storage can be disabled. */ }
}

export function readSnapshot(): { records: Attendee[]; savedAt: number } | null {
  try {
    const value = JSON.parse(localStorage.getItem(snapshotKey) || 'null');
    if (value && Date.now() - value.savedAt >= 0 && Date.now() - value.savedAt < snapshotLifetime
      && Array.isArray(value.records) && value.records.every((row: Attendee) =>
        row && ['id', 'name', 'surname', 'firstName', 'phone', 'email', 'address', 'attendeesStatus', 'dateOfSubmission']
          .every(key => typeof row[key as keyof Attendee] === 'string') && Array.isArray(row.infoRequested))) return value;
  } catch { /* Discard invalid or inaccessible snapshots. */ }
  clearSnapshot();
  return null;
}

export function saveSnapshot(records: Attendee[], savedAt: number): boolean {
  try {
    localStorage.setItem(snapshotKey, JSON.stringify({ records, savedAt }));
    return true;
  } catch {
    // shortcut: browser storage has a quota; keep large snapshots in memory instead.
    clearSnapshot();
    return false;
  }
}

export async function loadSnapshot(fetchPage: (page: number) => Promise<{
  status: string; message?: string; data?: Attendee[];
  pagination?: { total: number; pages: number };
}>): Promise<Attendee[]> {
  const records: Attendee[] = [];
  let total = -1;
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const response = await fetchPage(page);
    if (response.status !== 'success' || !Array.isArray(response.data) || !response.pagination)
      throw new Error(response.message || 'Unable to load all records. Please refresh.');
    if (total !== -1 && total !== response.pagination.total)
      throw new Error('Records changed during loading. Please refresh.');
    total = response.pagination.total;
    pages = Math.max(1, response.pagination.pages);
    records.push(...response.data);
  }
  if (records.length !== total || new Set(records.map(row => row.id)).size !== total)
    throw new Error('Incomplete record copy. Please refresh.');
  return records;
}

const normalized = (value?: string) => (value || '').trim().toLowerCase();
export const attendeeStatus = (value: string) => ({
  'first-time': '1st Time Guest', '1st time guest': '1st Time Guest',
  regular: 'Regular Attender', 'regular attender': 'Regular Attender',
}[normalized(value)] || value);
const day = (value: string) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[1]}-${match[2]}` : value.slice(0, 10);
};

export function selectAttendees(records: Attendee[], filters: {
  search: string; status: string; department: string; from: string; to: string;
  info: string[]; sort: 'newest' | 'oldest' | 'a-z' | 'z-a';
}) {
  const terms = normalized(filters.search).split(/\s+/).filter(Boolean);
  const digits = filters.search.replace(/\D/g, '');
  const phoneSearch = /^[+\d\s().-]+$/.test(filters.search) && digits.length > 0;
  return records.filter(row => {
    const date = day(row.dateOfSubmission || row.submittedAt || '');
    const haystack = normalized([row.name, row.surname, row.firstName, row.middleName, row.suffix, row.email, row.phone, row.address].join(' '));
    const department = normalized(row.department);
    return (terms.every(term => haystack.includes(term)) || (phoneSearch && row.phone.replace(/\D/g, '').includes(digits)))
      && (filters.status === 'All' || attendeeStatus(row.attendeesStatus) === filters.status)
      && (filters.department === 'all' || department === normalized(filters.department) || department.endsWith(`(${normalized(filters.department)})`))
      && (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to)
      && (!filters.info.length || filters.info.some(value => row.infoRequested.includes(value)));
  }).sort((a, b) => {
    const comparison = filters.sort === 'a-z' || filters.sort === 'z-a'
      ? normalized(a.surname || a.name).localeCompare(normalized(b.surname || b.name)) || normalized(a.firstName).localeCompare(normalized(b.firstName))
      : day(a.dateOfSubmission || a.submittedAt || '').localeCompare(day(b.dateOfSubmission || b.submittedAt || '')) || (a.submittedAt || '').localeCompare(b.submittedAt || '');
    return (comparison || a.id.localeCompare(b.id)) * (filters.sort === 'newest' || filters.sort === 'z-a' ? -1 : 1);
  });
}
