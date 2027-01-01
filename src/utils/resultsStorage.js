import {
  collection,
  getDocs,
  query,
  where,
  doc,
  writeBatch,
} from 'firebase/firestore';
import {
  resultsDb,
  isResultsFirebaseConfigured,
  resultsFirebaseDiagnostics,
} from '../firebase.js';

export const RESULTS_COLLECTIONS = {
  results: 'alltime_results',
  coaches: 'alltime_coaches',
  opponents: 'alltime_opponents',
  sports: 'alltime_sports',
};

const LOCAL_KEYS = {
  results: 'gc_alltime_results_v1',
  coaches: 'gc_alltime_coaches_v1',
  opponents: 'gc_alltime_opponents_v1',
  sports: 'gc_alltime_sports_v1',
};

function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `${label} timed out after ${Math.round(ms / 1000)}s. Verify the Firestore database "(default)" exists, rules are published, and VITE_RESULTS_FIREBASE_* env vars match your project.`
        )
      );
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function readLocal(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage all-time write failed:', err);
  }
}

function slugify(str) {
  return (
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'item'
  );
}

function toNumOrNull(val) {
  const s = String(val ?? '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function toIsoDate(rawDate) {
  const s = String(rawDate || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    const yr =
      m[3].length === 2 ? (Number(m[3]) >= 50 ? `19${m[3]}` : `20${m[3]}`) : m[3];
    return `${yr}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  }
  return s;
}

function inferSeasonFromDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [yStr, mStr] = isoDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (m >= 8) return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
  return `${y - 1}-${String(y % 100).padStart(2, '0')}`;
}

function splitRow(line) {
  return line.includes('\t')
    ? line.split('\t').map((c) => c.trim())
    : line.split(',').map((c) => c.trim());
}

/**
 * Parses ResultsData TSV/CSV matching Master All-Time Results columns:
 * Sport, Date, Time, ##, C, Loc, Tm Rk, Opp Rk, Opponent, Tm, Opp,
 * OT, Post, Location, Notes, RPI, Conf, Coach, Season
 */
export function parseResultsDataTsv(rawText, { sportFilter = 'ALL' } = {}) {
  const text = String(rawText || '').trim();
  if (!text) return { rows: [], skipped: 0, sportCounts: {} };

  const lines = text.split(/\r?\n/);
  const rows = [];
  const sportCounts = {};
  let skipped = 0;
  const filterUpper = String(sportFilter || 'ALL').trim().toUpperCase();

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const cols = splitRow(rawLine);

    const sportRaw = (cols[0] || '').trim().toUpperCase();
    if (!sportRaw || sportRaw === 'SPORT') {
      skipped += 1;
      continue;
    }

    const isoDate = toIsoDate(cols[1]);
    const opponent = (cols[8] || '').trim();
    if (!isoDate || !opponent) {
      skipped += 1;
      continue;
    }

    if (filterUpper !== 'ALL' && sportRaw !== filterUpper) {
      continue;
    }

    const gameNum = toNumOrNull(cols[3]) ?? 1;
    const confFlag = (cols[4] || '').trim().toUpperCase();
    const locRaw = (cols[5] || '').trim().toUpperCase();
    const locationType = locRaw === 'H' || locRaw === 'A' || locRaw === 'N' ? locRaw : '';

    const tmRank = toNumOrNull(cols[6]);
    const oppRank = toNumOrNull(cols[7]);
    const targetScore = toNumOrNull(cols[9]);
    const oppScore = toNumOrNull(cols[10]);

    let result = '';
    if (targetScore !== null && oppScore !== null) {
      if (targetScore > oppScore) result = 'W';
      else if (targetScore < oppScore) result = 'L';
      else result = 'T';
    }

    const season = (cols[18] || '').trim() || inferSeasonFromDate(isoDate);
    const id = `${sportRaw}_${isoDate}_${gameNum}_${slugify(opponent)}`;
    const isConference = Boolean(
      confFlag === 'C' ||
        confFlag === 'Y' ||
        confFlag === 'YES' ||
        confFlag === '*' ||
        (cols[16] || '').trim()
    );

    sportCounts[sportRaw] = (sportCounts[sportRaw] || 0) + 1;

    rows.push({
      id,
      sport: sportRaw,
      isoDate,
      displayDate: isoDate,
      startTime: (cols[2] || '').trim(),
      gameNum,
      isConference,
      confCode: (cols[16] || '').trim() || confFlag,
      locationType,
      targetRank: tmRank,
      opponentRank: oppRank,
      opponent,
      targetScore,
      oppScore,
      result,
      ot: (cols[11] || '').trim(),
      otCount: (cols[11] || '').trim() ? parseInt(cols[11], 10) || 1 : 0,
      postseason: (cols[12] || '').trim(),
      location: (cols[13] || '').trim(),
      notes: (cols[14] || '').trim(),
      rpi: (cols[15] || '').trim(),
      coach: (cols[17] || '').trim(),
      season,
      source: 'alltime_results_import',
    });
  }

  return { rows, skipped, sportCounts };
}

export function parseSportsListTsv(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { rows: [], skipped: 0 };
  const rows = [];
  let skipped = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cols = splitRow(rawLine);
    const sportName = (cols[0] || '').trim();
    const abbr = (cols[1] || '').trim().toUpperCase();
    if (!sportName || !abbr || abbr === 'ABBR' || sportName.toLowerCase() === 'sport') {
      skipped += 1;
      continue;
    }
    rows.push({
      id: abbr,
      name: sportName,
      abbr,
      ncaaCode: (cols[2] || '').trim().toUpperCase(),
    });
  }

  return { rows, skipped };
}

export function parseCoachesListTsv(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { rows: [], skipped: 0 };
  const rows = [];
  let skipped = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cols = splitRow(rawLine);
    const sport = (cols[0] || '').trim().toUpperCase();
    const startDate = toIsoDate(cols[1]);
    const endDate = toIsoDate(cols[2]);
    const coachName = (cols[3] || '').trim();

    if (
      !sport ||
      !coachName ||
      sport === 'SPORT ABBR' ||
      coachName.toLowerCase() === 'coach name'
    ) {
      skipped += 1;
      continue;
    }

    rows.push({
      id: `${sport}_${startDate || 'start'}_${slugify(coachName)}`,
      sport,
      startDate,
      endDate,
      coachName,
    });
  }

  return { rows, skipped };
}

export function parseOpponentsListTsv(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { rows: [], skipped: 0 };
  const rows = [];
  let skipped = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cols = splitRow(rawLine);
    const team = (cols[0] || '').trim();
    const abbr = (cols[1] || '').trim().toUpperCase();
    if (!team || team.toLowerCase() === 'team') {
      skipped += 1;
      continue;
    }
    const ncaaId = toNumOrNull(cols[4]);
    rows.push({
      id: ncaaId ? `ncaa_${ncaaId}` : slugify(team),
      team,
      abbr,
      city: (cols[2] || '').trim(),
      state: (cols[3] || '').trim().toUpperCase(),
      ncaaId,
    });
  }

  return { rows, skipped };
}

async function commitDocsInChunks(targetDb, colName, rows, onProgress, chunkSize = 200) {
  const total = rows.length;
  let done = 0;

  for (let i = 0; i < total; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const batch = writeBatch(targetDb);
    for (const row of slice) {
      batch.set(doc(targetDb, colName, String(row.id)), row, { merge: true });
    }
    await withTimeout(
      batch.commit(),
      15000,
      `Firestore batch commit (${colName}, ${done + 1}-${done + slice.length} of ${total})`
    );
    done += slice.length;
    if (typeof onProgress === 'function') onProgress(done, total);
  }
}

export async function saveAllTimeBatch(type, rows, { onProgress } = {}) {
  const colName = RESULTS_COLLECTIONS[type];
  const localKey = LOCAL_KEYS[type];
  if (!colName || !localKey) {
    return { ok: false, source: 'none', error: `Unknown collection type: ${type}` };
  }

  // Merge into local cache keyed by id (skip silently if localStorage quota is full)
  const existing = readLocal(localKey, []);
  const map = new Map(existing.map((item) => [item.id, item]));
  for (const r of rows) map.set(r.id, r);
  writeLocal(localKey, Array.from(map.values()));

  if (!isResultsFirebaseConfigured || !resultsDb) {
    return {
      ok: true,
      source: 'localStorage',
      count: rows.length,
      error: 'Shared Results Firebase env vars (VITE_RESULTS_FIREBASE_*) are not configured yet.',
    };
  }

  try {
    await commitDocsInChunks(resultsDb, colName, rows, onProgress, 200);
    return { ok: true, source: 'resultsDb', count: rows.length };
  } catch (err) {
    console.warn(`Shared resultsDb batch write failed for ${colName}:`, err);
    return {
      ok: false,
      source: 'localStorage',
      count: rows.length,
      error: err?.message || `Failed to write ${colName} to resultsDb.`,
    };
  }
}

export async function loadSportAllTimeResults(sportAbbr = 'WBB') {
  const sport = String(sportAbbr || 'WBB').trim().toUpperCase();
  const localCached = readLocal(LOCAL_KEYS.results, []).filter((r) => r.sport === sport);

  if (!isResultsFirebaseConfigured || !resultsDb) {
    return {
      games: localCached,
      source: 'localStorage',
      error: null,
    };
  }

  try {
    const q = query(
      collection(resultsDb, RESULTS_COLLECTIONS.results),
      where('sport', '==', sport)
    );
    const snap = await withTimeout(getDocs(q), 8000, `Reading ${sport} from resultsDb`);
    const games = snap.docs
      .map((d) => d.data())
      .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));
    return { games, source: 'resultsDb', error: null };
  } catch (err) {
    console.warn(`Failed loading ${sport} from resultsDb; using local cache.`, err);
    return {
      games: localCached,
      source: 'localStorage',
      error: err?.message || 'resultsDb read failed',
    };
  }
}

export function getResultsConnectionStatus() {
  return {
    configured: isResultsFirebaseConfigured && Boolean(resultsDb),
    projectId: resultsFirebaseDiagnostics?.projectId || null,
    missingKeys: resultsFirebaseDiagnostics?.missingKeys || [],
  };
}

/**
 * Converts parsed XML game objects into shared `alltime_results` rows and merges
 * them into `resultsDb` (using `{ merge: true }` so curated historical fields like
 * `postseason`, `coach`, or rankings are preserved when re-importing past XMLs).
 */
export async function saveGameResultsToSharedDb(
  xmlGames = [],
  { sportAbbr = 'WBB', defaultCoach = '' } = {}
) {
  if (!Array.isArray(xmlGames) || xmlGames.length === 0) {
    return { ok: true, source: 'none', count: 0 };
  }

  const sport = String(sportAbbr || 'WBB').trim().toUpperCase();
  const rows = xmlGames
    .filter((g) => g && g.isoDate && g.opponent)
    .map((g) => {
      const isoDate = toIsoDate(g.isoDate);
      const gameNum = toNumOrNull(g.gameNum) ?? 1;
      const targetScore = toNumOrNull(g.targetScore);
      const oppScore = toNumOrNull(g.oppScore);
      let result = g.result || '';
      if (!result && targetScore !== null && oppScore !== null) {
        if (targetScore > oppScore) result = 'W';
        else if (targetScore < oppScore) result = 'L';
        else result = 'T';
      }

      const row = {
        id: `${sport}_${isoDate}_${gameNum}_${slugify(g.opponent)}`,
        sport,
        isoDate,
        displayDate: isoDate,
        gameNum,
        opponent: String(g.opponent).trim(),
        targetScore,
        oppScore,
        result,
        locationType: g.locationType || '',
        isConference: Boolean(g.isConference),
        season: String(g.season || '').trim() || inferSeasonFromDate(isoDate),
        otCount: Number(g.otCount || 0),
        source: 'xml_auto_sync',
      };

      // Only write optional fields when populated so merge:true never wipes curated values
      if (g.startTime) row.startTime = String(g.startTime).trim();
      if (g.targetRank != null) row.targetRank = toNumOrNull(g.targetRank);
      if (g.opponentRank != null) row.opponentRank = toNumOrNull(g.opponentRank);
      if (g.otCount > 0) row.ot = g.otCount === 1 ? 'OT' : `${g.otCount}OT`;
      if (g.coach || defaultCoach) row.coach = String(g.coach || defaultCoach).trim();

      return row;
    });

  if (rows.length === 0) {
    return { ok: true, source: 'none', count: 0 };
  }

  return saveAllTimeBatch('results', rows);
}

