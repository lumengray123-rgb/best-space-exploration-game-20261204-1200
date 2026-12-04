// The mission log: timestamped entries, newest first, capped at the rows
// the left panel shows. Every scan, pickup, docking and warning is written
// here so the log is the survey's own record.

export const LOG_MAX_ROWS = 6;

export function createLog() {
  return { entries: [] };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function addLog(log, missionSeconds, text) {
  log.entries.unshift({ time: formatClock(missionSeconds), text });
  if (log.entries.length > 24) log.entries.length = 24;
}

export function visibleLog(log) {
  return log.entries.slice(0, LOG_MAX_ROWS);
}
