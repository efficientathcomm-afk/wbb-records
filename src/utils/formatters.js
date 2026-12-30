/**
 * Collegiate sports formatting helpers.
 * - Percentages display to 3 decimal places without a leading zero (e.g., ".667", "1.000", ".000", ".---" for 0/0).
 */

export function formatPct(made, att) {
  const m = Number(made) || 0;
  const a = Number(att) || 0;
  if (a <= 0) return '.---';
  const ratio = m / a;
  if (ratio >= 1) return '1.000';
  return ratio.toFixed(3).replace(/^0/, '');
}

export function formatRecordPct(wins, losses) {
  const w = Number(wins) || 0;
  const l = Number(losses) || 0;
  if (w + l <= 0) return '.---';
  const ratio = w / (w + l);
  if (ratio >= 1) return '1.000';
  return ratio.toFixed(3).replace(/^0/, '');
}

export function formatPerGame(total, gp, decimals = 1) {
  const t = Number(total) || 0;
  const g = Number(gp) || 0;
  if (g <= 0) return '0.0';
  return (t / g).toFixed(decimals);
}

/**
 * Formats an opponent label matching Gettysburg WBB convention:
 * - Home: UPPERCASE ("SHENANDOAH")
 * - Away: "at Opponent" ("at Bryn Mawr")
 * - Neutral: "vs Opponent" ("vs Cortland")
 */
export function formatOpponentLabel(opponent, locationType) {
  const opp = (opponent || '').trim();
  if (!opp) return '';
  if (locationType === 'H') return opp.toUpperCase();
  if (locationType === 'A') return `at ${opp}`;
  if (locationType === 'N') return `vs ${opp}`;
  return opp;
}

/**
 * Formats a date string (MM/DD/YYYY or YYYY-MM-DD) into YYYY-MM-DD for reliable sorting.
 */
export function toIsoDate(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const mm = m[1].padStart(2, '0');
    const dd = m[2].padStart(2, '0');
    return `${m[3]}-${mm}-${dd}`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return s;
}

/**
 * Formats YYYY-MM-DD to M/D/YYYY display format matching legacy reports.
 */
export function toDisplayDate(raw) {
  const iso = toIsoDate(raw);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return raw || '';
  return `${parseInt(m[2], 10)}/${parseInt(m[3], 10)}/${m[1]}`;
}

/**
 * Infers academic season (e.g., "2026-27") from a game date.
 * Aug-Dec -> YYYY-(YY+1), Jan-Jul -> (YYYY-1)-YY.
 */
export function inferSeasonFromDate(raw) {
  const iso = toIsoDate(raw);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '2026-27';
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  if (month >= 8) {
    return `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
  }
  return `${year - 1}-${String(year % 100).padStart(2, '0')}`;
}

/**
 * Normalizes a player name into a canonical key ("LAST,FIRST") for cross-format matching.
 */
export function normalizePlayerKey(name, checkname) {
  if (checkname && checkname.trim()) {
    return checkname.trim().toUpperCase().replace(/\s+/g, ' ');
  }
  const n = (name || '').trim();
  if (!n) return 'UNKNOWN';
  if (n.includes(',')) {
    const [last, first] = n.split(',').map((p) => p.trim());
    return `${last},${first}`.toUpperCase();
  }
  const parts = n.split(/\s+/);
  if (parts.length === 1) return parts[0].toUpperCase();
  const last = parts.pop();
  return `${last},${parts.join(' ')}`.toUpperCase();
}

/**
 * Parses either "Last,First" (Genius Sports) or "First Last" (PrestoSports) into { firstName, lastName, fullName }.
 */
export function parsePlayerName(rawName) {
  const n = (rawName || '').trim();
  if (!n) return { firstName: '', lastName: '', fullName: '' };
  if (n.includes(',')) {
    const [last, ...rest] = n.split(',').map((p) => p.trim());
    const first = rest.join(' ').trim();
    return {
      firstName: first,
      lastName: last,
      fullName: `${first} ${last}`.trim(),
    };
  }
  const parts = n.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '', fullName: parts[0] };
  }
  const last = parts.pop();
  const first = parts.join(' ');
  return { firstName: first, lastName: last, fullName: `${first} ${last}` };
}

/**
 * Formats a jersey number without leading zero for display ("01" -> "1").
 */
export function normalizeJersey(uni) {
  const s = String(uni ?? '').trim();
  if (!s) return '';
  if (/^\d+$/.test(s)) return String(parseInt(s, 10));
  return s;
}

/**
 * Safe numeric sort for jersey numbers.
 */
export function compareJersey(a, b) {
  const na = parseInt(a, 10);
  const nb = parseInt(b, 10);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return String(a).localeCompare(String(b));
}

export function getDayOfWeek(rawDate) {
  const iso = toIsoDate(rawDate);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  return d.toLocaleDateString('en-US', { weekday: 'long' });
}

export function getMonthName(rawDate) {
  const iso = toIsoDate(rawDate);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  return d.toLocaleDateString('en-US', { month: 'long' });
}
