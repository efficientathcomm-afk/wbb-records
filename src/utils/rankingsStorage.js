import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase.js';
import { COLLECTIONS } from './storage.js';

const LOCAL_KEY = 'wbb_hub_ncaa_rankings_v1';
const SETTINGS_DOC_ID = 'ncaa_rankings';

export const EMPTY_RANKINGS_PAYLOAD = {
  seasonId: '2026-27',
  asOfDate: '',
  updatedAt: null,
  sourceUrl: 'https://stats.ncaa.org/rankings/ranking_summary',
  team: [],
  individual: [],
};

function readLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocal(map) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('localStorage rankings write failed:', err);
  }
}

function normalizeSeasonKey(seasonId) {
  return String(seasonId || '2026-27').trim() || '2026-27';
}

function isHeaderOrNoiseLine(parts) {
  if (!parts.length) return true;
  const joined = parts.join(' ').toLowerCase();
  if (
    joined.startsWith('statistic') ||
    joined.startsWith('stat ') ||
    joined.includes('national rank') ||
    joined.includes("nat'l rk") ||
    joined.includes('conference rank') ||
    joined.includes('through games') ||
    joined.includes('ranking summary')
  ) {
    return true;
  }
  return false;
}

function cleanRankToken(token) {
  const s = String(token || '').trim();
  if (!s || s === '-' || s === '—') return s || '-';
  return s;
}

function looksLikeRank(token) {
  const s = String(token || '').trim();
  if (!s) return false;
  if (s === '-' || s === '—' || s.toUpperCase() === 'NR') return true;
  return /^T?-?\d+T?$/i.test(s);
}

/**
 * Parses tab-delimited (or multi-space-separated) rows copied from
 * https://stats.ncaa.org/rankings/ranking_summary
 *
 * Supported formats:
 * - Team (4+ cols): Statistic | Nat'l Rk | Conf Rk | Value [| Nat Leader | Val | Conf Leader | Val]
 * - Individual (5+ cols): Statistic | Player | Nat'l Rk | Conf Rk | Value [...]
 * - Individual (4 cols): Statistic | Nat'l Rk | Conf Rk | Value
 */
export function parseNcaaRankingText(rawText, mode = 'team') {
  const text = String(rawText || '').trim();
  if (!text) return { rows: [], skipped: 0 };

  const lines = text.split(/\r?\n/);
  const rows = [];
  let skipped = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Prefer tab split (direct browser table copy), fall back to 2+ spaces
    const parts = (trimmed.includes('\t')
      ? trimmed.split('\t')
      : trimmed.split(/\s{2,}/)
    )
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (parts.length < 4 || isHeaderOrNoiseLine(parts)) {
      skipped += 1;
      continue;
    }

    if (mode === 'individual') {
      // Check whether col 1 is a Player name (5+ cols, col 2 & 3 look like ranks)
      if (parts.length >= 5 && !looksLikeRank(parts[1]) && looksLikeRank(parts[2])) {
        rows.push({
          id: `ind_${rows.length}_${Date.now()}`,
          stat: parts[0],
          player: parts[1],
          nationalRank: cleanRankToken(parts[2]),
          conferenceRank: cleanRankToken(parts[3]),
          value: parts[4],
        });
      } else if (looksLikeRank(parts[1]) && looksLikeRank(parts[2])) {
        rows.push({
          id: `ind_${rows.length}_${Date.now()}`,
          stat: parts[0],
          player: '',
          nationalRank: cleanRankToken(parts[1]),
          conferenceRank: cleanRankToken(parts[2]),
          value: parts[3],
        });
      } else {
        skipped += 1;
      }
    } else {
      // Team mode: Statistic | Nat'l Rk | Conf Rk | Value
      if (looksLikeRank(parts[1]) && looksLikeRank(parts[2])) {
        rows.push({
          id: `tm_${rows.length}_${Date.now()}`,
          stat: parts[0],
          player: '',
          nationalRank: cleanRankToken(parts[1]),
          conferenceRank: cleanRankToken(parts[2]),
          value: parts[3],
        });
      } else {
        skipped += 1;
      }
    }
  }

  return { rows, skipped };
}

/**
 * Loads NCAA rankings for a given season from Firestore (wbb_settings/ncaa_rankings)
 * with localStorage fallback.
 */
export async function loadNcaaRankings(seasonId = '2026-27') {
  const key = normalizeSeasonKey(seasonId);
  const localMap = readLocal();
  let payload = localMap[key] || { ...EMPTY_RANKINGS_PAYLOAD, seasonId: key };
  let source = 'localStorage';
  let error = null;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.settings, SETTINGS_DOC_ID));
      if (snap.exists()) {
        const data = snap.data() || {};
        const seasonsMap = data.seasons || {};
        if (seasonsMap[key]) {
          payload = {
            ...EMPTY_RANKINGS_PAYLOAD,
            ...seasonsMap[key],
            seasonId: key,
          };
          localMap[key] = payload;
          writeLocal(localMap);
        }
        source = 'firebase';
      }
    } catch (err) {
      error = err?.message || 'Firestore rankings read failed';
      console.warn('Firestore rankings read failed; using localStorage cache.', err);
    }
  }

  return { data: payload, source, error };
}

/**
 * Saves NCAA rankings for a given season to localStorage AND Firestore
 * inside wbb_settings/ncaa_rankings (no extra Firestore security rule needed).
 */
export async function saveNcaaRankings(seasonId, payload) {
  const key = normalizeSeasonKey(seasonId);
  const normalized = {
    seasonId: key,
    asOfDate: String(payload.asOfDate || '').trim(),
    updatedAt: new Date().toISOString(),
    sourceUrl: payload.sourceUrl || 'https://stats.ncaa.org/rankings/ranking_summary',
    team: Array.isArray(payload.team) ? payload.team : [],
    individual: Array.isArray(payload.individual) ? payload.individual : [],
  };

  const localMap = readLocal();
  localMap[key] = normalized;
  writeLocal(localMap);

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(
        doc(db, COLLECTIONS.settings, SETTINGS_DOC_ID),
        {
          seasons: {
            [key]: normalized,
          },
          lastUpdatedSeason: key,
          updatedAt: normalized.updatedAt,
        },
        { merge: true }
      );
      return { ok: true, source: 'firebase', data: normalized };
    } catch (err) {
      console.warn('Firestore rankings save failed; cached locally.', err);
      return {
        ok: false,
        source: 'localStorage',
        data: normalized,
        error: err?.message || 'Firestore save failed',
      };
    }
  }

  return { ok: true, source: 'localStorage', data: normalized };
}

/**
 * Exports either team or individual rankings as InDesign-ready tab-delimited text.
 */
export function rankingsToTsv(rows, mode = 'team') {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  if (mode === 'individual') {
    const header = ['Statistic', 'Player', "Nat'l Rk", 'Conf Rk', 'Value'].join('\t');
    const body = rows.map((r) =>
      [r.stat, r.player || '', r.nationalRank, r.conferenceRank, r.value].join('\t')
    );
    return [header, ...body].join('\n');
  }
  const header = ['Statistic', "Nat'l Rk", 'Conf Rk', 'Value'].join('\t');
  const body = rows.map((r) =>
    [r.stat, r.nationalRank, r.conferenceRank, r.value].join('\t')
  );
  return [header, ...body].join('\n');
}
