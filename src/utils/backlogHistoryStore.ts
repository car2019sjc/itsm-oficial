// Local storage store for daily backlog snapshots at a fixed cutoff (e.g., 08:00)

export type BacklogSnapshot = {
  date: string; // YYYY-MM-DD (local tz)
  value: number; // total backlog_08h (mantido para retrocompatibilidade)
  active?: number; // backlog sem On Hold
  onHold?: number; // somente On Hold
  cutoff: string; // e.g., "08:00"
  tz: string; // e.g., "America/Sao_Paulo"
  updatedAt: string; // ISO
};

const STORAGE_KEY = 'itsm.backlogHistory.v1';

type HistoryMap = Record<string, BacklogSnapshot>; // key: YYYY-MM-DD

function safeParse(json: string | null): HistoryMap {
  if (!json) return {};
  try {
    const obj = JSON.parse(json);
    if (obj && typeof obj === 'object') return obj as HistoryMap;
    return {};
  } catch {
    return {};
  }
}

function save(map: HistoryMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota or serialization errors
  }
}

export function loadHistory(): HistoryMap {
  return safeParse(localStorage.getItem(STORAGE_KEY));
}

export function getSnapshot(date: string): BacklogSnapshot | undefined {
  const map = loadHistory();
  return map[date];
}

export function upsertSnapshot(
  date: string,
  value: number,
  cutoff: string,
  tz: string,
  active?: number,
  onHold?: number
) {
  const map = loadHistory();
  const prior = map[date];
  // Only write if changed or missing
  if (!prior || prior.value !== value || prior.cutoff !== cutoff || prior.active !== active || prior.onHold !== onHold) {
    map[date] = { date, value, active, onHold, cutoff, tz, updatedAt: new Date().toISOString() };
    save(map);
  }
}

export function getAllSnapshots(): BacklogSnapshot[] {
  const map = loadHistory();
  return Object.values(map).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function pruneOlderThan(days: number) {
  const map = loadHistory();
  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
  let changed = false;
  for (const k of Object.keys(map)) {
    const d = new Date(map[k].date + 'T00:00:00');
    if (d.getTime() < cutoffMs) {
      delete map[k];
      changed = true;
    }
  }
  if (changed) save(map);
}


