import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Flag,
  GitMerge,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

const CLASS_YEARS = ['Fr.', 'So.', 'Jr.', 'Sr.', 'Gr.'];
const POSITIONS = ['G', 'F', 'C', 'G/F', 'F/C'];

function nextClassYear(yr) {
  const idx = CLASS_YEARS.indexOf(String(yr || '').trim());
  if (idx === -1 || idx >= CLASS_YEARS.length - 1) return yr || 'Fr.';
  return CLASS_YEARS[idx + 1];
}

function makePlayerKey(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return '';
  if (cleaned.includes(',')) {
    return cleaned
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .join(',');
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].toUpperCase();
  const last = parts[parts.length - 1].toUpperCase();
  const first = parts.slice(0, -1).join(' ').toUpperCase();
  return `${last},${first}`;
}

function slugifyId(prefix, text) {
  return `${prefix}_${String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')}`;
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function normalizeDateInput(rawDate, season) {
  const s = String(rawDate || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    const mm = m[1].padStart(2, '0');
    const dd = m[2].padStart(2, '0');
    let yy = m[3];
    if (yy.length === 2) yy = `20${yy}`;
    return `${yy}-${mm}-${dd}`;
  }
  const md = s.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (md) {
    const month = Number(md[1]);
    const yearStart = Number(String(season || '2026').slice(0, 4)) || 2026;
    const yr = month >= 8 ? yearStart : yearStart + 1;
    return `${yr}-${md[1].padStart(2, '0')}-${md[2].padStart(2, '0')}`;
  }
  return s;
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return 'TBD';
  const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${Number(m[2])}/${Number(m[3])}/${m[1]}`;
}

function getGameResultBadge(g) {
  const hasScore =
    g.targetScore !== undefined &&
    g.targetScore !== null &&
    g.targetScore !== '' &&
    g.oppScore !== undefined &&
    g.oppScore !== null &&
    g.oppScore !== '';

  if (!hasScore && !g.result) return null;

  const tScore = Number(g.targetScore ?? 0);
  const oScore = Number(g.oppScore ?? 0);
  const res =
    String(g.result || '').toUpperCase() ||
    (tScore > oScore ? 'W' : tScore < oScore ? 'L' : 'T');

  const isWin = res === 'W';
  const isLoss = res === 'L';
  const otSuffix =
    g.otCount && g.otCount > 0
      ? g.otCount === 1
        ? ' OT'
        : ` ${g.otCount}OT`
      : '';

  return {
    text: hasScore ? `${res} ${tScore}-${oScore}${otSuffix}` : res,
    className: isWin
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : isLoss
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

function normOppKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/^#\d+\s+/, '')
    .replace(/[^a-z0-9]/g, '');
}

function isValidCoachName(name) {
  const c = String(name || '').trim();
  if (!c) return false;
  const low = c.toLowerCase();
  return low !== '#n/a' && low !== 'n/a' && low !== 'no coach' && low !== '-';
}

function isQuartersSeason(seasonId) {
  const m = String(seasonId || '').match(/^(\d{4})/);
  if (!m) return true;
  return Number(m[1]) >= 2015;
}

const POST_ROUND_MAP = {
  '1': '1st Rd',
  '2': '2nd Rd',
  '3': 'Sweet 16',
  'QF': 'QF',
  'SF': 'SF',
  'F': 'Final',
  'RR': 'RR',
  'TB': 'TB',
};

function parsePostseasonBadge(code) {
  const raw = String(code || '').trim().toUpperCase();
  if (!raw) return null;
  const [tourney, round] = raw.split('-');
  const roundLabel = POST_ROUND_MAP[round] || round || '';
  const label = roundLabel ? `${tourney} • ${roundLabel}` : tourney;
  let className = 'bg-rose-100 text-rose-900 border border-rose-200';
  if (tourney === 'NCAA') {
    className = 'bg-indigo-100 text-indigo-900 border border-indigo-200';
  } else if (tourney === 'CCC') {
    className = 'bg-amber-100 text-amber-900 border border-amber-200';
  } else if (tourney === 'MACC') {
    className = 'bg-purple-100 text-purple-900 border border-purple-200';
  }
  return { label, className, raw };
}

function getGameStatsCoverage(game, pgCountByGameId) {
  if (!game || game.isAllTimeOnly || (!game.targetTotals && !game.oppTotals)) {
    return {
      key: 'none',
      label: 'No Stats',
      tooltip: 'Historical result only — XML box score not imported yet',
      className: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const missing = [];
  if (!game.targetLinescore || !(game.targetLinescore.quarters?.length || game.targetLinescore.halves?.length)) {
    missing.push('linescore');
  }
  if (!game.firstPoints) {
    missing.push('first points');
  }
  const pgCount = pgCountByGameId[game.gameId] || 0;
  if (pgCount === 0) {
    missing.push('player rows');
  }
  if (missing.length > 0) {
    return {
      key: 'partial',
      label: 'Partial',
      tooltip: `XML loaded, missing: ${missing.join(', ')}`,
      className: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  return {
    key: 'xml',
    label: 'XML',
    tooltip: `Full XML box score (${pgCount} player rows)`,
    className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  };
}

export default function PillarRoster({
  roster = [],
  games = [],
  allTimeGames = [],
  playerGames = [],
  seasons = ['2026-27'],
  seasonRules = [],
  currentSeason = '2026-27',
  onSelectSeason,
  onSavePlayer,
  onDeletePlayer,
  onBulkAddPlayers,
  onMergePlayers,
  onSaveGame,
  onDeleteGame,
  onBulkAddGames,
  onSaveSeasonRule,
  onSelectPlayer,
  onNotify,
}) {
  const [masterSection, setMasterSection] = useState('roster');

  // Roster form state
  const [editingPlayerId, setEditingPlayerId] = useState('');
  const [no, setNo] = useState('');
  const [name, setName] = useState('');
  const [year, setYear] = useState('Fr.');
  const [position, setPosition] = useState('G');
  const [height, setHeight] = useState('');
  const [hometown, setHometown] = useState('');
  const [highSchool, setHighSchool] = useState('');
  const [major, setMajor] = useState('');
  const [pronunciation, setPronunciation] = useState('');

  const [bulkRosterLines, setBulkRosterLines] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');

  // Carry-Over & Merge Player modals
  const [showCarryOverModal, setShowCarryOverModal] = useState(false);
  const [carryOverSourceSeason, setCarryOverSourceSeason] = useState('');
  const [carryOverSelectedIds, setCarryOverSelectedIds] = useState([]);
  const [carryOverBumpClass, setCarryOverBumpClass] = useState(true);

  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [mergeDuplicateId, setMergeDuplicateId] = useState('');

  // Schedule form state
  const [editingGameId, setEditingGameId] = useState('');
  const [gameDate, setGameDate] = useState('');
  const [opponent, setOpponent] = useState('');
  const [locationType, setLocationType] = useState('Home');
  const [location, setLocation] = useState('');
  const [isConference, setIsConference] = useState(false);
  const [isPostseason, setIsPostseason] = useState(false);
  const [isTournament, setIsTournament] = useState(false);
  const [tournamentName, setTournamentName] = useState('');
  const [bulkScheduleLines, setBulkScheduleLines] = useState('');
  const [statsFilter, setStatsFilter] = useState('all'); // 'all' | 'xml' | 'partial' | 'none'

  // Season ruleset form state
  const [newSeasonId, setNewSeasonId] = useState('');
  const [gameFormat, setGameFormat] = useState('quarters');
  const [seasonCoach, setSeasonCoach] = useState('Nate Davis');

  const seasonOptions = useMemo(() => {
    const clean = seasons.filter((s) => s && s !== 'ALL');
    if (!clean.includes(currentSeason)) clean.unshift(currentSeason);
    return Array.from(new Set(clean)).sort((a, b) => b.localeCompare(a));
  }, [seasons, currentSeason]);

  const seasonRoster = useMemo(() => {
    return roster.filter((p) => {
      if (Array.isArray(p.seasons) && p.seasons.length > 0) {
        return p.seasons.includes(currentSeason);
      }
      return !p.season || p.season === currentSeason;
    });
  }, [roster, currentSeason]);

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    const list = q
      ? seasonRoster.filter(
          (p) =>
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.no || '').toLowerCase().includes(q) ||
            String(p.position || '').toLowerCase().includes(q) ||
            String(p.hometown || '').toLowerCase().includes(q) ||
            String(p.highSchool || '').toLowerCase().includes(q) ||
            String(p.major || '').toLowerCase().includes(q)
        )
      : seasonRoster;

    return [...list].sort((a, b) => {
      const na = parseInt(a.no, 10);
      const nb = parseInt(b.no, 10);
      if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }, [seasonRoster, rosterSearch]);

  const pgCountByGameId = useMemo(() => {
    const map = {};
    for (const pg of playerGames) {
      if (pg.gameId) map[pg.gameId] = (map[pg.gameId] || 0) + 1;
    }
    return map;
  }, [playerGames]);

  const seasonGames = useMemo(() => {
    const xmlSeason = games.filter((g) => !g.season || g.season === currentSeason);
    const histSeason = (allTimeGames || []).filter((ag) => ag.season === currentSeason);

    if (histSeason.length === 0) {
      return [...xmlSeason].sort((a, b) => (a.isoDate || '').localeCompare(b.isoDate || ''));
    }

    const byDateOpp = new Map();
    const byDateScore = new Map();
    for (const xg of xmlSeason) {
      const d = String(xg.isoDate || '').slice(0, 10);
      if (!d) continue;
      byDateOpp.set(`${d}|${normOppKey(xg.opponent)}`, xg);
      if (xg.targetScore != null && xg.oppScore != null) {
        byDateScore.set(`${d}|${xg.targetScore}-${xg.oppScore}`, xg);
      }
    }

    const matchedIds = new Set();
    const merged = histSeason.map((ag) => {
      const d = String(ag.isoDate || '').slice(0, 10);
      const xg =
        byDateOpp.get(`${d}|${normOppKey(ag.opponent)}`) ||
        (ag.targetScore != null && ag.oppScore != null
          ? byDateScore.get(`${d}|${ag.targetScore}-${ag.oppScore}`)
          : null);
      if (xg) {
        matchedIds.add(xg.gameId);
        return {
          ...xg,
          postseason: xg.postseason || ag.postseason || '',
          isPostseason: Boolean(xg.isPostseason || ag.postseason),
          coach: ag.coach || xg.coach || '',
          targetRank: ag.targetRank ?? xg.targetRank ?? null,
          opponentRank: ag.opponentRank ?? xg.opponentRank ?? null,
          isAllTimeOnly: false,
        };
      }
      return {
        ...ag,
        gameId: ag.id,
        locationType:
          ag.locationType === 'H'
            ? 'Home'
            : ag.locationType === 'A'
            ? 'Away'
            : ag.locationType === 'N'
            ? 'Neutral'
            : ag.locationType || '',
        isPostseason: Boolean(ag.postseason),
        isAllTimeOnly: true,
      };
    });

    for (const xg of xmlSeason) {
      if (!matchedIds.has(xg.gameId)) {
        merged.push({ ...xg, isAllTimeOnly: false });
      }
    }

    return merged.sort((a, b) => (a.isoDate || '').localeCompare(b.isoDate || ''));
  }, [games, allTimeGames, currentSeason]);

  const seasonCoverage = useMemo(() => {
    const counts = { xml: 0, partial: 0, none: 0 };
    for (const g of seasonGames) {
      const st = getGameStatsCoverage(g, pgCountByGameId);
      counts[st.key] = (counts[st.key] || 0) + 1;
    }
    return counts;
  }, [seasonGames, pgCountByGameId]);

  const visibleSeasonGames = useMemo(() => {
    if (statsFilter === 'all') return seasonGames;
    return seasonGames.filter((g) => getGameStatsCoverage(g, pgCountByGameId).key === statsFilter);
  }, [seasonGames, pgCountByGameId, statsFilter]);

  const mergedSeasonRules = useMemo(() => {
    const ruleMap = new Map(seasonRules.map((r) => [r.seasonId, r]));
    const histStatsBySeason = new Map();

    for (const ag of allTimeGames || []) {
      const sid = String(ag.season || '').trim();
      if (!sid) continue;
      if (!histStatsBySeason.has(sid)) {
        histStatsBySeason.set(sid, { total: 0, coaches: new Map(), xmlCount: 0 });
      }
      const bucket = histStatsBySeason.get(sid);
      bucket.total += 1;
      if (isValidCoachName(ag.coach)) {
        const c = String(ag.coach).trim();
        bucket.coaches.set(c, (bucket.coaches.get(c) || 0) + 1);
      }
    }

    for (const xg of games) {
      const sid = String(xg.season || '').trim();
      if (!sid) continue;
      if (!histStatsBySeason.has(sid)) {
        histStatsBySeason.set(sid, { total: 0, coaches: new Map(), xmlCount: 0 });
      }
      histStatsBySeason.get(sid).xmlCount += 1;
    }

    const allIds = new Set([...ruleMap.keys(), ...histStatsBySeason.keys()]);
    return Array.from(allIds)
      .sort((a, b) => b.localeCompare(a))
      .map((sid) => {
        const existing = ruleMap.get(sid);
        const bucket = histStatsBySeason.get(sid);
        let topCoach = existing?.coach || '';
        if (!topCoach && bucket?.coaches?.size > 0) {
          topCoach = Array.from(bucket.coaches.entries()).sort((a, b) => b[1] - a[1])[0][0];
        }
        const qFmt = isQuartersSeason(sid) ? 'quarters' : 'halves';
        const format = existing?.format || qFmt;
        return {
          seasonId: sid,
          label: existing?.label || sid,
          format,
          periodsLabel:
            existing?.periodsLabel ||
            (format === 'halves' ? '2 x 20 min Halves' : '4 x 10 min Quarters'),
          coach: topCoach,
          xmlCount: bucket?.xmlCount || 0,
          totalGames: Math.max(bucket?.total || 0, bucket?.xmlCount || 0),
          isAuto: !existing,
        };
      });
  }, [seasonRules, allTimeGames, games]);

  const gpByPlayerKey = useMemo(() => {
    const map = {};
    for (const pg of playerGames) {
      if (pg.season && pg.season !== currentSeason) continue;
      if ((pg.gp || 0) > 0) {
        map[pg.playerKey] = (map[pg.playerKey] || 0) + 1;
      }
    }
    return map;
  }, [playerGames, currentSeason]);

  const availableCarryOverPlayers = useMemo(() => {
    const src =
      carryOverSourceSeason ||
      seasonOptions.find((s) => s !== currentSeason) ||
      '';
    if (!src) return [];
    return roster.filter((p) => {
      const pSeasons = Array.isArray(p.seasons) && p.seasons.length ? p.seasons : [p.season];
      return pSeasons.includes(src) && !pSeasons.includes(currentSeason);
    });
  }, [roster, seasonOptions, currentSeason, carryOverSourceSeason]);

  function openCarryOverDialog() {
    const defaultSrc = seasonOptions.find((s) => s !== currentSeason) || '';
    setCarryOverSourceSeason(defaultSrc);
    const eligible = roster
      .filter((p) => {
        const pSeasons = Array.isArray(p.seasons) && p.seasons.length ? p.seasons : [p.season];
        return pSeasons.includes(defaultSrc) && !pSeasons.includes(currentSeason);
      })
      .map((p) => p.id);
    setCarryOverSelectedIds(eligible);
    setShowCarryOverModal(true);
  }

  function resetPlayerForm() {
    setEditingPlayerId('');
    setNo('');
    setName('');
    setYear('Fr.');
    setPosition('G');
    setHeight('');
    setHometown('');
    setHighSchool('');
    setMajor('');
    setPronunciation('');
  }

  function loadPlayerIntoForm(p) {
    setEditingPlayerId(p.id || '');
    setNo(p.no || '');
    setName(p.name || '');
    setYear(p.year || 'Fr.');
    setPosition(p.position || 'G');
    setHeight(p.height || '');
    setHometown(p.hometown || '');
    setHighSchool(p.highSchool || '');
    setMajor(p.major || '');
    setPronunciation(p.pronunciation || '');
  }

  async function handlePlayerSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const existing = editingPlayerId
      ? roster.find((p) => p.id === editingPlayerId)
      : null;
    const parts = name.trim().split(/\s+/);
    const firstName = parts[0] || '';
    const lastName = parts.slice(1).join(' ') || '';
    const existingSeasons =
      Array.isArray(existing?.seasons) && existing.seasons.length
        ? existing.seasons
        : existing?.season
          ? [existing.season]
          : [];
    const mergedSeasons = Array.from(new Set([...existingSeasons, currentSeason]));

    await onSavePlayer({
      ...(existing || {}),
      id: existing?.id || `${currentSeason}_${slugifyId('p', name)}`,
      playerKey: existing?.playerKey || makePlayerKey(name),
      season: existing?.season || currentSeason,
      seasons: mergedSeasons,
      no: String(no).trim(),
      firstName,
      lastName,
      name: name.trim(),
      year,
      position,
      height: height.trim(),
      hometown: hometown.trim(),
      highSchool: highSchool.trim(),
      major: major.trim(),
      pronunciation: pronunciation.trim(),
    });
    resetPlayerForm();
  }

  async function handleBulkRosterImport() {
    const lines = String(bulkRosterLines || '')
      .replace(/\r/g, '')
      .split('\n')
      .filter((l) => l.trim().length > 0);
    if (!lines.length) return;

    const batch = [];
    lines.forEach((line, idx) => {
      const cols = line.includes('\t')
        ? line.split('\t')
        : line.includes('|')
          ? line.split('|')
          : line.split(',');

      const col0 = (cols[0] || '').trim();
      const col1 = (cols[1] || '').trim();
      if (!col0 && !col1) return;

      if (idx === 0 && /^(no|#|num|name|player)/i.test(col0)) {
        return;
      }

      // Support either: No | Name | Class | Pos | Ht | Hometown | High School | Major | Pron
      // or: Name | Class | Pos | Ht | Hometown | High School | Major | Pron
      const startsWithNo = /^\d{1,2}$/.test(col0);
      const pNo = startsWithNo ? col0 : '';
      const pName = startsWithNo ? col1 : col0;
      if (!pName) return;

      const offset = startsWithNo ? 2 : 1;
      const parts = pName.split(/\s+/);
      const key = makePlayerKey(pName);
      const existing = roster.find(
        (r) => r.playerKey === key || r.name?.toLowerCase() === pName.toLowerCase()
      );
      const existingSeasons =
        Array.isArray(existing?.seasons) && existing.seasons.length
          ? existing.seasons
          : existing?.season
            ? [existing.season]
            : [];

      batch.push({
        ...(existing || {}),
        id: existing?.id || `${currentSeason}_${slugifyId('p', pName)}`,
        playerKey: existing?.playerKey || key,
        season: existing?.season || currentSeason,
        seasons: Array.from(new Set([...existingSeasons, currentSeason])),
        no: pNo || existing?.no || '',
        firstName: parts[0] || existing?.firstName || '',
        lastName: parts.slice(1).join(' ') || existing?.lastName || '',
        name: pName,
        year: (cols[offset] || '').trim() || existing?.year || 'Fr.',
        position: (cols[offset + 1] || '').trim() || existing?.position || 'G',
        height: (cols[offset + 2] || '').trim() || existing?.height || '',
        hometown: (cols[offset + 3] || '').trim() || existing?.hometown || '',
        highSchool: (cols[offset + 4] || '').trim() || existing?.highSchool || '',
        major: (cols[offset + 5] || '').trim() || existing?.major || '',
        pronunciation: (cols[offset + 6] || '').trim() || existing?.pronunciation || '',
      });
    });

    if (batch.length > 0) {
      await onBulkAddPlayers(batch);
      setBulkRosterLines('');
    }
  }

  function handleExportRoster(format) {
    if (!filteredRoster.length) return;
    const headers = [
      'No',
      'Name',
      'Class',
      'Pos',
      'Height',
      'Hometown',
      'High School',
      'Major',
      'Pronunciation',
    ];
    const sep = format === 'csv' ? ',' : '\t';
    const enc = (v) =>
      format === 'csv' ? `"${String(v ?? '').replace(/"/g, '""')}"` : String(v ?? '');
    const rows = [
      headers.map(enc).join(sep),
      ...filteredRoster.map((p) =>
        [
          p.no || '',
          p.name || '',
          p.year || '',
          p.position || '',
          p.height || '',
          p.hometown || '',
          p.highSchool || '',
          p.major || '',
          p.pronunciation || '',
        ]
          .map(enc)
          .join(sep)
      ),
    ].join('\n');
    downloadTextFile(
      `gettysburg_wbb_roster_${currentSeason}.${format}`,
      rows,
      format === 'csv' ? 'text/csv;charset=utf-8;' : 'text/plain;charset=utf-8;'
    );
    onNotify?.(`Exported ${filteredRoster.length} players (${format.toUpperCase()}).`);
  }

  function resetGameForm() {
    setEditingGameId('');
    setGameDate('');
    setOpponent('');
    setLocationType('Home');
    setLocation('');
    setIsConference(false);
    setIsPostseason(false);
    setIsTournament(false);
    setTournamentName('');
  }

  function loadGameIntoForm(g) {
    setEditingGameId(g.gameId || '');
    setGameDate(g.isoDate || '');
    setOpponent(g.opponent || '');
    setLocationType(g.locationType || (g.isNeutral ? 'Neutral' : 'Home'));
    setLocation(g.location || '');
    setIsConference(Boolean(g.isConference));
    setIsPostseason(Boolean(g.isPostseason));
    const hasTourney =
      Boolean(g.isTournament) ||
      /tournament|classic|invitational|tip-off|holiday/i.test(g.schedNote || '');
    setIsTournament(hasTourney);
    setTournamentName(g.tournamentName || g.schedNote || '');
  }

  async function handleGameSubmit(e) {
    e.preventDefault();
    if (!opponent.trim()) return;
    const existing = editingGameId ? games.find((g) => g.gameId === editingGameId) : null;
    const isoDate = gameDate || existing?.isoDate || '';
    const noteText = isTournament ? tournamentName.trim() || 'In-Season Tournament' : '';

    await onSaveGame({
      ...(existing || {}),
      gameId:
        existing?.gameId ||
        `sched_${currentSeason}_${isoDate || 'tbd'}_${slugifyId('opp', opponent)}`,
      season: existing?.season || currentSeason,
      isoDate,
      displayDate: formatDisplayDate(isoDate),
      opponent: opponent.trim(),
      locationType,
      isNeutral: locationType === 'Neutral',
      location: location.trim(),
      isConference,
      isPostseason,
      isTournament,
      tournamentName: noteText,
      schedNote: noteText,
    });
    resetGameForm();
  }

  async function handleBulkScheduleImport() {
    const lines = String(bulkScheduleLines || '')
      .replace(/\r/g, '')
      .split('\n')
      .filter((l) => l.trim().length > 0);
    if (!lines.length) return;

    const batch = [];
    lines.forEach((line, idx) => {
      const cols = line.includes('\t')
        ? line.split('\t')
        : line.includes('|')
          ? line.split('|')
          : line.split(',');
      const rawDate = (cols[0] || '').trim();
      const rawOpp = (cols[1] || '').trim();
      if (!rawOpp) return;
      if (idx === 0 && /^date$/i.test(rawDate) && /^(opp|event|team)/i.test(rawOpp)) return;

      const rawSite = (cols[2] || '').trim().toLowerCase();
      const venue = (cols[3] || '').trim();
      const ccFlag = (cols[4] || '').trim().toLowerCase();
      const postFlag = (cols[5] || '').trim().toLowerCase();
      const tourneyCol = (cols[6] || '').trim();

      const isoDate = normalizeDateInput(rawDate, currentSeason);
      const site = rawSite.startsWith('a')
        ? 'Away'
        : rawSite.startsWith('n')
          ? 'Neutral'
          : 'Home';
      const isConf = ['y', 'yes', 'true', '1', 'cc', 'conf'].includes(ccFlag);
      const isPost = ['y', 'yes', 'true', '1', 'post'].includes(postFlag);
      const isTourney = Boolean(tourneyCol) && !['n', 'no', 'false', '0'].includes(tourneyCol.toLowerCase());

      batch.push({
        gameId: `sched_${currentSeason}_${isoDate || idx}_${slugifyId('opp', rawOpp)}`,
        season: currentSeason,
        isoDate,
        displayDate: formatDisplayDate(isoDate),
        opponent: rawOpp.replace(/^(vs\.?|at)\s+/i, '').trim(),
        locationType: site,
        isNeutral: site === 'Neutral',
        location: venue,
        isConference: isConf,
        isPostseason: isPost,
        isTournament: isTourney,
        tournamentName: isTourney ? tourneyCol : '',
        schedNote: isTourney ? tourneyCol : '',
      });
    });

    if (batch.length > 0) {
      await onBulkAddGames(batch);
      setBulkScheduleLines('');
    }
  }

  async function handleSeasonRuleSubmit(e) {
    e.preventDefault();
    if (!newSeasonId.trim()) return;
    await onSaveSeasonRule({
      seasonId: newSeasonId.trim(),
      label: newSeasonId.trim(),
      format: gameFormat,
      coach: seasonCoach.trim() || 'Nate Davis',
    });
    setNewSeasonId('');
  }

  return (
    <div className="space-y-5">
      {/* PILLAR TOOLBAR WITH SEASON SELECTOR + SUB-TABS */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'roster', label: `Season Roster (${seasonRoster.length})`, icon: Users },
            { id: 'schedule', label: `Schedule & Games (${seasonGames.length})`, icon: Calendar },
            { id: 'seasons', label: `Seasons & Rulesets (${mergedSeasonRules.length})`, icon: Flag },
          ].map((sub) => {
            const Icon = sub.icon;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setMasterSection(sub.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
                  masterSection === sub.id
                    ? 'bg-[#083344] text-white border-[#083344]'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {sub.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase text-slate-500">Season:</span>
          <select
            value={currentSeason}
            onChange={(e) => onSelectSeason?.(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs sm:text-sm font-bold text-[#083344]"
          >
            {seasonOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 1. ROSTER SUB-SECTION                                             */}
      {/* ================================================================= */}
      {masterSection === 'roster' && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900">Cross-Season Identity Linking:</strong> Players
              keep a permanent career key across seasons so career totals, highs, and streaks stay
              unified.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openCarryOverDialog}
                className="inline-flex items-center gap-1.5 bg-cyan-50 hover:bg-cyan-100 text-[#083344] border border-cyan-300 text-xs font-bold px-3 py-1.5 rounded-md transition cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-cyan-700" />
                Carry Over Returners
              </button>
              <button
                type="button"
                onClick={() => {
                  setMergePrimaryId(roster[0]?.id || '');
                  setMergeDuplicateId(roster[1]?.id || '');
                  setShowMergeModal(true);
                }}
                disabled={roster.length < 2}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 border border-slate-300 text-xs font-bold px-3 py-1.5 rounded-md transition cursor-pointer"
              >
                <GitMerge className="h-3.5 w-3.5" />
                Merge Duplicate Player
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              {/* Bulk TSV Paste */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344]">
                    Paste Roster from Excel / Sheets
                  </h2>
                  <span className="text-[10px] font-bold bg-cyan-100 text-[#083344] px-2 py-0.5 rounded">
                    TSV / TAB
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Paste rows from Excel/Sheets (leading jersey # optional):
                </p>
                <div className="bg-slate-900 text-[#22d3ee] rounded-md px-2.5 py-2 text-[11px] font-mono overflow-x-auto whitespace-nowrap">
                  # &rarr; Name &rarr; Class &rarr; Pos &rarr; Ht &rarr; Hometown &rarr; HS &rarr;
                  Major &rarr; Pron
                </div>
                <textarea
                  rows={4}
                  value={bulkRosterLines}
                  onChange={(e) => setBulkRosterLines(e.target.value)}
                  placeholder={'1\tOlivia Jones\tSo.\tG\t5-3\tAlexandria, Va.\tWest Potomac\tBusiness'}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
                />
                <button
                  type="button"
                  onClick={handleBulkRosterImport}
                  className="w-full bg-[#083344] hover:bg-[#0e4f68] text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  Import &amp; Link Rows to {currentSeason}
                </button>
              </div>

              {/* Single Player Form */}
              <form
                onSubmit={handlePlayerSubmit}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {editingPlayerId
                      ? `Edit Player (${currentSeason})`
                      : `Add Single Player (${currentSeason})`}
                  </h3>
                  {editingPlayerId && (
                    <button
                      type="button"
                      onClick={resetPlayerForm}
                      className="text-[11px] font-bold text-slate-500 hover:text-[#083344] underline cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">#</label>
                    <input
                      type="text"
                      value={no}
                      onChange={(e) => setNo(e.target.value)}
                      placeholder="1"
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Olivia Jones"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Class</label>
                    <select
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    >
                      {CLASS_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Pos</label>
                    <select
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    >
                      {POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Height</label>
                    <input
                      type="text"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                      placeholder="5-7"
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Hometown</label>
                    <input
                      type="text"
                      value={hometown}
                      onChange={(e) => setHometown(e.target.value)}
                      placeholder="Alexandria, Va."
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      High School
                    </label>
                    <input
                      type="text"
                      value={highSchool}
                      onChange={(e) => setHighSchool(e.target.value)}
                      placeholder="West Potomac"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Major</label>
                    <input
                      type="text"
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      placeholder="Economics"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Pronunciation
                    </label>
                    <input
                      type="text"
                      value={pronunciation}
                      onChange={(e) => setPronunciation(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  {editingPlayerId ? 'Update Player' : 'Save Player'}
                </button>
              </form>
            </div>

            {/* Roster Table + TXT/TSV/CSV Export Bar */}
            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344]">
                    {currentSeason} Roster ({filteredRoster.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any row to edit &bull; Career Players in DB: {roster.length}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-44">
                    <input
                      type="text"
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      placeholder="Filter roster..."
                      className="w-full rounded-md border border-slate-300 pl-7 pr-2.5 py-1.5 text-xs"
                    />
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2 top-2" />
                  </div>

                  {['txt', 'tsv', 'csv'].map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleExportRoster(fmt)}
                      className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md uppercase cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 uppercase text-slate-500">
                      <th className="py-2 px-1.5 text-center">#</th>
                      <th className="py-2 px-2 text-left">Name</th>
                      <th className="py-2 px-1.5 text-center">Class</th>
                      <th className="py-2 px-1.5 text-center">Pos</th>
                      <th className="py-2 px-1.5 text-center">Ht</th>
                      <th className="py-2 px-2 text-left">Hometown</th>
                      <th className="py-2 px-2 text-left">High School</th>
                      <th className="py-2 px-1.5 text-center">GP</th>
                      <th className="py-2 px-1.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRoster.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-6 text-center text-slate-500">
                          No players added for {currentSeason} yet.
                        </td>
                      </tr>
                    ) : (
                      filteredRoster.map((p) => {
                        const gp = gpByPlayerKey[p.playerKey] || 0;
                        const sCount = Array.isArray(p.seasons) ? p.seasons.length : 1;
                        return (
                          <tr
                            key={p.id}
                            onClick={() => loadPlayerIntoForm(p)}
                            className={
                              editingPlayerId === p.id
                                ? 'bg-cyan-50/80 cursor-pointer'
                                : 'hover:bg-cyan-50/40 cursor-pointer'
                            }
                          >
                            <td className="py-2.5 px-1.5 text-center font-extrabold text-[#083344] tabular-nums">
                              {p.no || '—'}
                            </td>
                            <td className="py-2.5 px-2 font-bold text-slate-900 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectPlayer?.(p.playerKey);
                                }}
                                className="hover:underline text-left cursor-pointer"
                                title="View player stats"
                              >
                                {p.name}
                              </button>
                              {sCount > 1 && (
                                <span className="ml-1.5 text-[10px] font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">
                                  {sCount}Y
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-1.5 text-center text-slate-600">
                              {p.year || '—'}
                            </td>
                            <td className="py-2.5 px-1.5 text-center font-semibold text-slate-700">
                              {p.position || '—'}
                            </td>
                            <td className="py-2.5 px-1.5 text-center text-slate-600 whitespace-nowrap">
                              {p.height || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-slate-700">{p.hometown || '—'}</td>
                            <td className="py-2.5 px-2 text-slate-600">{p.highSchool || '—'}</td>
                            <td className="py-2.5 px-1.5 text-center tabular-nums text-slate-600">
                              {gp || '—'}
                            </td>
                            <td
                              className="py-2.5 px-1.5 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingPlayerId === p.id) resetPlayerForm();
                                  onDeletePlayer(p.id);
                                }}
                                className="inline-flex items-center text-rose-700 hover:text-rose-900 px-1.5 py-1 rounded hover:bg-rose-50 cursor-pointer"
                                title="Delete player"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* 2. SCHEDULE & GAMES SUB-SECTION                                   */}
      {/* ================================================================= */}
      {masterSection === 'schedule' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-4">
            {/* Mass Schedule Importer */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344]">
                  Mass Schedule Importer
                </h2>
                <span className="text-[10px] font-bold bg-cyan-100 text-[#083344] px-2 py-0.5 rounded">
                  TSV / TAB
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Paste rows from Excel/Sheets (optional tournament name flags an in-season tourney):
              </p>
              <div className="bg-slate-900 text-[#22d3ee] rounded-md px-2.5 py-2 text-[11px] font-mono overflow-x-auto whitespace-nowrap">
                Date &rarr; Opponent &rarr; Site &rarr; Venue &rarr; CC &rarr; Post &rarr; Tournament
              </div>
              <textarea
                rows={4}
                value={bulkScheduleLines}
                onChange={(e) => setBulkScheduleLines(e.target.value)}
                placeholder={
                  '11/9/2026\tPenn State Harrisburg\tHome\tBream Gym\tNo\tNo\t\n11/21/2026\tMessiah\tNeutral\tReading, Pa.\tNo\tNo\tTip-Off Tournament'
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
              />
              <button
                type="button"
                onClick={handleBulkScheduleImport}
                className="w-full bg-[#083344] hover:bg-[#0e4f68] text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
              >
                Import Schedule to {currentSeason}
              </button>
            </div>

            {/* Single Game Add / Edit Form */}
            <form
              onSubmit={handleGameSubmit}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {editingGameId
                    ? `Edit Game Metadata (${currentSeason})`
                    : `Add Single Game (${currentSeason})`}
                </h3>
                {editingGameId && (
                  <button
                    type="button"
                    onClick={resetGameForm}
                    className="text-[11px] font-bold text-slate-500 hover:text-[#083344] underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Opponent *</label>
                <input
                  type="text"
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                  placeholder="e.g., Johns Hopkins"
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={gameDate}
                    onChange={(e) => setGameDate(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Site</label>
                  <select
                    value={locationType}
                    onChange={(e) => setLocationType(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    <option value="Home">Home</option>
                    <option value="Away">Away</option>
                    <option value="Neutral">Neutral</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Venue</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Bream Gym / Gettysburg, Pa."
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isConference}
                    onChange={(e) => setIsConference(e.target.checked)}
                  />
                  Centennial Conf.
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPostseason}
                    onChange={(e) => setIsPostseason(e.target.checked)}
                  />
                  Postseason
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTournament}
                    onChange={(e) => setIsTournament(e.target.checked)}
                  />
                  In-Season Tourney
                </label>
              </div>

              {isTournament && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tournament / Event Label
                  </label>
                  <input
                    type="text"
                    value={tournamentName}
                    onChange={(e) => setTournamentName(e.target.value)}
                    placeholder="e.g., Gettysburg Tip-Off Tournament"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
              >
                {editingGameId ? 'Update Game' : `Add Game to ${currentSeason}`}
              </button>
            </form>
          </div>

          {/* Schedule & Results Table */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344]">
                  {currentSeason} Schedule &amp; Results ({seasonGames.length} Games)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  <span className="font-semibold text-emerald-700">{seasonCoverage.xml} XML</span>
                  {' • '}
                  <span className="font-semibold text-amber-700">{seasonCoverage.partial} Partial</span>
                  {' • '}
                  <span className="font-semibold text-slate-600">{seasonCoverage.none} No Stats</span>
                </p>
              </div>
              <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                {[
                  { id: 'all', label: `All (${seasonGames.length})` },
                  { id: 'xml', label: `XML (${seasonCoverage.xml})` },
                  { id: 'partial', label: `Partial (${seasonCoverage.partial})` },
                  { id: 'none', label: `No Stats (${seasonCoverage.none})` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatsFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                      statsFilter === opt.id
                        ? 'bg-[#083344] text-[#22d3ee] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 px-2 text-left">Date</th>
                    <th className="py-2 px-3 text-left">Opponent / Event</th>
                    <th className="py-2 px-2 text-center">Site</th>
                    <th className="py-2 px-2 text-center">Result</th>
                    <th className="py-2 px-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleSeasonGames.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        No games match this filter for {currentSeason}.
                      </td>
                    </tr>
                  ) : (
                    visibleSeasonGames.map((g) => {
                      const badge = getGameResultBadge(g);
                      const coverage = getGameStatsCoverage(g, pgCountByGameId);
                      const postBadge = parsePostseasonBadge(g.postseason);
                      const isTourney =
                        Boolean(g.isTournament) ||
                        /tournament|classic|invitational|tip-off|holiday/i.test(
                          g.tournamentName || g.schedNote || ''
                        );
                      const tourneyLabel = g.tournamentName || g.schedNote || '';

                      return (
                        <tr
                          key={g.gameId}
                          onClick={() => loadGameIntoForm(g)}
                          className={
                            editingGameId === g.gameId
                              ? 'bg-cyan-50/80 cursor-pointer'
                              : 'hover:bg-cyan-50/40 cursor-pointer'
                          }
                        >
                          <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap tabular-nums">
                            {g.displayDate || formatDisplayDate(g.isoDate)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900">
                                {g.locationType === 'Away' ? 'at ' : 'vs. '}
                                {g.opponent}
                              </span>
                              {g.isConference && (
                                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                                  CC
                                </span>
                              )}
                              {postBadge ? (
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${postBadge.className}`}>
                                  {postBadge.label}
                                </span>
                              ) : g.isPostseason ? (
                                <span className="text-[10px] font-bold bg-rose-100 text-rose-900 px-1.5 py-0.5 rounded">
                                  POST
                                </span>
                              ) : null}
                              <span
                                title={coverage.tooltip}
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${coverage.className}`}
                              >
                                {coverage.label}
                              </span>
                              {isTourney && (
                                <span className="text-[10px] font-bold bg-cyan-100 text-[#083344] px-1.5 py-0.5 rounded">
                                  TOURNEY
                                </span>
                              )}
                            </div>
                            {(tourneyLabel || g.location) && (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {[tourneyLabel, g.location].filter(Boolean).join(' • ')}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center uppercase text-slate-600">
                            {g.locationType || (g.isNeutral ? 'Neutral' : 'Home')}
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            {badge ? (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${badge.className}`}
                              >
                                {badge.text}
                              </span>
                            ) : (
                              <span className="text-slate-400">Upcoming</span>
                            )}
                          </td>
                          <td
                            className="py-2.5 px-2 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {!g.isAllTimeOnly ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingGameId === g.gameId) resetGameForm();
                                  onDeleteGame(g.gameId);
                                }}
                                className="inline-flex items-center text-rose-700 hover:text-rose-900 px-2 py-1 rounded hover:bg-rose-50 cursor-pointer"
                                title="Delete XML game"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 px-1" title="Stored in shared alltime_results">
                                All-Time
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. SEASONS & RULESETS SUB-SECTION                                 */}
      {/* ================================================================= */}
      {masterSection === 'seasons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSeasonRuleSubmit}
            className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344]">
              Add Season / Era Ruleset
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Season ID (e.g., 2014-15) *
              </label>
              <input
                type="text"
                value={newSeasonId}
                onChange={(e) => setNewSeasonId(e.target.value)}
                placeholder="2014-15"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Game Format</label>
              <select
                value={gameFormat}
                onChange={(e) => setGameFormat(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="quarters">Quarters — 4 x 10 min (2015-16+)</option>
                <option value="halves">Halves — 2 x 20 min (Pre-2015-16)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Head Coach</label>
              <input
                type="text"
                value={seasonCoach}
                onChange={(e) => setSeasonCoach(e.target.value)}
                placeholder="Nate Davis"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#083344] hover:bg-[#0e4f68] text-white font-bold text-sm py-2.5 rounded-md transition cursor-pointer"
            >
              Save Season Ruleset
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344] mb-4">
              Configured Seasons
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 px-3 text-left">Season</th>
                  <th className="py-2 px-3 text-center">Format</th>
                  <th className="py-2 px-3 text-left">Periods</th>
                  <th className="py-2 px-3 text-left">Head Coach</th>
                  <th className="py-2 px-3 text-right">XML Stats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mergedSeasonRules.map((s) => (
                  <tr
                    key={s.seasonId}
                    onClick={() => {
                      setNewSeasonId(s.seasonId);
                      setGameFormat(s.format);
                      setSeasonCoach(s.coach || 'Nate Davis');
                    }}
                    className="hover:bg-cyan-50/40 cursor-pointer"
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-900">{s.label}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
                          s.format === 'halves'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-cyan-100 text-[#083344]'
                        }`}
                      >
                        {s.format === 'halves' ? 'Halves' : 'Quarters'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{s.periodsLabel}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-700">
                      {s.coach || '—'}
                      {s.isAuto && (
                        <span className="ml-1.5 text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                          Auto
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs font-semibold tabular-nums">
                      <span className={s.xmlCount > 0 ? 'text-emerald-700' : 'text-slate-400'}>
                        {s.xmlCount}/{s.totalGames} XML
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* CARRY-OVER RETURNERS MODAL                                        */}
      {/* ================================================================= */}
      {showCarryOverModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-5 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-[#083344]">
                Carry Over Returning Players to {currentSeason}
              </h3>
              <button
                type="button"
                onClick={() => setShowCarryOverModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">From Season:</span>
                <select
                  value={carryOverSourceSeason}
                  onChange={(e) => {
                    const nextSrc = e.target.value;
                    setCarryOverSourceSeason(nextSrc);
                    const nextIds = roster
                      .filter((p) => {
                        const pSeasons =
                          Array.isArray(p.seasons) && p.seasons.length ? p.seasons : [p.season];
                        return pSeasons.includes(nextSrc) && !pSeasons.includes(currentSeason);
                      })
                      .map((p) => p.id);
                    setCarryOverSelectedIds(nextIds);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1 font-bold"
                >
                  {seasonOptions
                    .filter((s) => s !== currentSeason)
                    .map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={carryOverBumpClass}
                  onChange={(e) => setCarryOverBumpClass(e.target.checked)}
                />
                Advance Class Year (Fr. &rarr; So., etc.)
              </label>
            </div>

            <div className="overflow-y-auto flex-1 border border-slate-200 rounded-lg divide-y divide-slate-100">
              {availableCarryOverPlayers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No additional players available from {carryOverSourceSeason || 'prior seasons'}.
                </div>
              ) : (
                availableCarryOverPlayers.map((p) => {
                  const checked = carryOverSelectedIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCarryOverSelectedIds((prev) => [...prev, p.id]);
                            } else {
                              setCarryOverSelectedIds((prev) =>
                                prev.filter((id) => id !== p.id)
                              );
                            }
                          }}
                        />
                        <strong className="text-slate-900">
                          {p.no ? `#${p.no} ` : ''}
                          {p.name}
                        </strong>
                      </span>
                      <span className="text-slate-500">
                        {p.position || '—'} &bull; {p.year || '—'}
                        {carryOverBumpClass && p.year ? ` → ${nextClassYear(p.year)}` : ''}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCarryOverModal(false)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!carryOverSelectedIds.length}
                onClick={async () => {
                  const updates = roster
                    .filter((p) => carryOverSelectedIds.includes(p.id))
                    .map((p) => {
                      const prevSeasons =
                        Array.isArray(p.seasons) && p.seasons.length ? p.seasons : [p.season];
                      return {
                        ...p,
                        seasons: Array.from(new Set([...prevSeasons, currentSeason])),
                        year: carryOverBumpClass ? nextClassYear(p.year) : p.year,
                      };
                    });
                  await onBulkAddPlayers(updates);
                  setShowCarryOverModal(false);
                }}
                className="px-4 py-2 rounded-md text-xs font-bold bg-[#083344] hover:bg-[#0e4f68] disabled:opacity-40 text-white cursor-pointer"
              >
                Carry Over {carryOverSelectedIds.length} Players
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MERGE DUPLICATE PLAYER MODAL                                      */}
      {/* ================================================================= */}
      {showMergeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-[#083344]">Merge Duplicate Player</h3>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Keep Primary Profile</label>
                <select
                  value={mergePrimaryId}
                  onChange={(e) => setMergePrimaryId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2"
                >
                  {roster.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.no ? `#${p.no} ` : ''}
                      {p.name} ({p.season || currentSeason})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Merge &amp; Remove Duplicate
                </label>
                <select
                  value={mergeDuplicateId}
                  onChange={(e) => setMergeDuplicateId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2"
                >
                  {roster.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.no ? `#${p.no} ` : ''}
                      {p.name} ({p.season || currentSeason})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !mergePrimaryId || !mergeDuplicateId || mergePrimaryId === mergeDuplicateId
                }
                onClick={async () => {
                  await onMergePlayers(mergePrimaryId, mergeDuplicateId);
                  setShowMergeModal(false);
                }}
                className="px-4 py-2 rounded-md text-xs font-bold bg-[#083344] hover:bg-[#0e4f68] disabled:opacity-40 text-white cursor-pointer"
              >
                Merge Profiles
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
