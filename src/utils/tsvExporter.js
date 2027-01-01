import {
  computeIndHighs,
  computeIndLastTime,
  computeIndSuperlatives,
  computeIndTotals,
  computeOverallLastTime,
  computeRecordWhen,
  computeStreaks,
  computeTeamLastTime,
  computeTeamSuperlatives,
  computeTopRecords,
} from './reportsEngine.js';

const EMPTY_RECORD = { w: 0, l: 0, pct: '.---', text: '0-0 (.---)' };

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/^#\d+\s+/, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Merges historical resultsDb rows (`allTimeGames`) with rich XML game rows (`games`)
 * so game-level records (W-L, coach, ranks, OT) stay authoritative while XML box-score
 * fields (firstPoints, linescore, shooting, rebounds, turnovers, etc.) populate all splits.
 */
function mergeAllTimeWithXml(xmlGames = [], allTimeGames = null) {
  if (!Array.isArray(allTimeGames) || allTimeGames.length === 0) {
    return Array.isArray(xmlGames) ? xmlGames : [];
  }

  const byDateOpp = new Map();
  const byDateScore = new Map();

  for (const xg of xmlGames || []) {
    const d = String(xg.isoDate || '').slice(0, 10);
    if (!d) continue;
    byDateOpp.set(`${d}|${normName(xg.opponent)}`, xg);
    if (xg.targetScore != null && xg.oppScore != null) {
      byDateScore.set(`${d}|${xg.targetScore}-${xg.oppScore}`, xg);
    }
  }

  const matchedXmlIds = new Set();

  const merged = allTimeGames.map((ag) => {
    const d = String(ag.isoDate || '').slice(0, 10);
    const xg =
      byDateOpp.get(`${d}|${normName(ag.opponent)}`) ||
      (ag.targetScore != null && ag.oppScore != null
        ? byDateScore.get(`${d}|${ag.targetScore}-${ag.oppScore}`)
        : null);

    if (!xg) return ag;
    matchedXmlIds.add(xg.gameId);

    return {
      ...xg,
      // Keep authoritative historical metadata from alltime_results
      coach: ag.coach || xg.coach || '',
      season: ag.season || xg.season || '',
      isConference: ag.isConference ?? xg.isConference,
      locationType: ag.locationType || xg.locationType || '',
      targetRank: ag.targetRank ?? xg.targetRank ?? null,
      opponentRank: ag.opponentRank ?? xg.opponentRank ?? null,
      otCount: ag.otCount || xg.otCount || 0,
      targetScore: ag.targetScore ?? xg.targetScore,
      oppScore: ag.oppScore ?? xg.oppScore,
      result: ag.result || xg.result,
      // Preserve rich XML fields explicitly
      firstPoints: xg.firstPoints || ag.firstPoints || '',
      targetLinescore: xg.targetLinescore || ag.targetLinescore,
      oppLinescore: xg.oppLinescore || ag.oppLinescore,
      targetTotals: xg.targetTotals || ag.targetTotals,
      oppTotals: xg.oppTotals || ag.oppTotals,
      count10Pts: xg.count10Pts ?? ag.count10Pts ?? 0,
      count20Pts: xg.count20Pts ?? ag.count20Pts ?? 0,
      count10Reb: xg.count10Reb ?? ag.count10Reb ?? 0,
      isDoubleheader: xg.isDoubleheader ?? ag.isDoubleheader ?? false,
      isNight: xg.isNight ?? ag.isNight ?? false,
      startTime: ag.startTime || xg.startTime || '',
    };
  });

  // Include any brand-new XML games not yet imported into alltime_results
  for (const xg of xmlGames || []) {
    if (!matchedXmlIds.has(xg.gameId)) {
      merged.push(xg);
    }
  }

  return merged;
}

/**
 * Helper to build a 3-column Record When Matrix (Season | Coach | All-Time)
 * without duplicating situational rules from reportsEngine.js.
 */
export function buildRecordWhenThreeCol(
  games = [],
  currentSeason = '2026-27',
  selectedCoach = 'Nate Davis',
  allTimeGames = null
) {
  const allSource = mergeAllTimeWithXml(games, allTimeGames);

  const hasCoachTags = allSource.some((g) => String(g.coach || '').trim().length > 0);
  const coachSource = hasCoachTags
    ? allSource.filter(
        (g) =>
          String(g.coach || '').trim().toLowerCase() ===
          String(selectedCoach || '').trim().toLowerCase()
      )
    : allSource;

  const baseRows = computeRecordWhen(allSource, currentSeason);
  const coachRows = computeRecordWhen(coachSource, currentSeason);
  const coachMap = new Map(coachRows.map((r) => [r.label, r.era]));

  return baseRows.map((r) => ({
    label: r.label,
    season: r.season || EMPTY_RECORD,
    coach: coachMap.get(r.label) || EMPTY_RECORD,
    allTime: r.era || EMPTY_RECORD,
  }));
}

export function buildRecordWhenTsv(
  games,
  currentSeason,
  selectedCoach = 'Nate Davis',
  allTimeGames = null
) {
  const header = ['Situation', currentSeason, `Under ${selectedCoach}`, 'All-Time'].join('\t');
  const rows = buildRecordWhenThreeCol(games, currentSeason, selectedCoach, allTimeGames).map(
    (r) => `${r.label}\t${r.season.text}\t${r.coach.text}\t${r.allTime.text}`
  );
  return [header, ...rows].join('\n');
}

export function buildTeamSuperlativesTsv(games, currentSeason) {
  return computeTeamSuperlatives(games, currentSeason)
    .map((r) => `${r.label}\t${r.value}${r.detail ? `\t${r.detail}` : ''}`)
    .join('\n');
}

export function buildTeamLastTimeTsv(games) {
  return computeTeamLastTime(games)
    .map((r) => `${r.label}\t${r.value}${r.detail ? ` ${r.detail}` : ''}`)
    .join('\n');
}

export function buildIndHighsTsv(roster, playerGames, currentSeason) {
  const blocks = computeIndHighs(roster, playerGames, currentSeason);
  const lines = [];
  for (const b of blocks) {
    lines.push(b.header);
    lines.push(b.player.pronunciation || '');
    lines.push(b.metaLine);
    lines.push(b.homeLine);
    lines.push(b.player.major || '');
    lines.push(`\t${currentSeason}\tCareer`);
    for (const r of b.rows) {
      lines.push(`${r.category}\t${r.season}\t${r.career}`);
    }
  }
  return lines.join('\n');
}

export function buildIndTotalsTsv(roster, playerGames, currentSeason, scope = 'season') {
  const sections = computeIndTotals(roster, playerGames, currentSeason, scope);
  const lines = [];
  for (const s of sections) {
    lines.push(s.header);
    for (const r of s.rows) {
      lines.push(`${r.label}\t${r.value}`);
    }
  }
  return lines.join('\n');
}

export function buildIndSuperlativesTsv(roster, playerGames, currentSeason) {
  const sections = computeIndSuperlatives(roster, playerGames, currentSeason);
  const lines = [];
  for (const s of sections) {
    lines.push(`${s.header}\t${currentSeason}\tCareer`);
    for (const r of s.rows) {
      lines.push(`${r.label}\t${r.season}\t${r.career}`);
    }
  }
  return lines.join('\n');
}

export function buildIndLastTimeTsv(roster, playerGames) {
  const sections = computeIndLastTime(roster, playerGames);
  const lines = [];
  for (const s of sections) {
    lines.push(s.header);
    for (const r of s.rows) {
      lines.push(`${r.label}\t${r.text}`);
    }
  }
  return lines.join('\n');
}

export function buildOverallLastTimeTsv(roster, playerGames) {
  return computeOverallLastTime(roster, playerGames)
    .map((r) => `${r.header}\t${r.player}\t${r.value}\t${r.detail}`)
    .join('\n');
}

export function buildStreaksTsv(roster, playerGames, mode = 'current') {
  const sections = computeStreaks(roster, playerGames, mode);
  const lines = [];
  for (const s of sections) {
    lines.push(s.header);
    for (const r of s.rows) {
      lines.push(`${r.label}\t${r.count} ${r.range}`);
    }
  }
  return lines.join('\n');
}

export function buildTopRecordsTsv(playerGames, roster, scope = 'season') {
  const sections = computeTopRecords(playerGames, roster, scope, 25);
  const lines = [];
  for (const s of sections) {
    lines.push(s.header);
    for (const r of s.rows) {
      lines.push(`${r.rank}\t${r.value}\t${r.name}\t${r.span}`);
    }
  }
  return lines.join('\n');
}

export const ALL_13_REPORTS = [
  { id: 'record_when', filename: 'Record When Report.tsv', label: 'Record When Report', category: 'Team' },
  { id: 'team_superlative', filename: 'Superlative Report.tsv', label: 'Team Superlatives Report', category: 'Team' },
  { id: 'team_last_time', filename: 'Last Time Report.tsv', label: 'Team Last Time Report', category: 'Team' },
  { id: 'ind_highs', filename: 'Career and Season Highs Report.tsv', label: 'Career and Season Highs', category: 'Individual' },
  { id: 'season_totals', filename: 'Season Totals Report.tsv', label: 'Season Totals Report', category: 'Individual' },
  { id: 'career_totals', filename: 'Career Totals Report.tsv', label: 'Career Totals Report', category: 'Individual' },
  { id: 'ind_superlatives', filename: 'Superlatives Report.tsv', label: 'Individual Superlatives', category: 'Individual' },
  { id: 'ind_last_time', filename: 'Individual Last Time Report.tsv', label: 'Individual Last Time', category: 'Individual' },
  { id: 'overall_last_time', filename: 'Overall Last Time Report.tsv', label: 'Overall Last Time', category: 'Individual' },
  { id: 'current_streaks', filename: 'Current Streaks Report.tsv', label: 'Current Streaks Report', category: 'Individual' },
  { id: 'longest_streaks', filename: 'Longest Streaks Report.tsv', label: 'Longest Streaks Report', category: 'Individual' },
  { id: 'season_records', filename: 'Season Records - Totals.tsv', label: 'Season Records - Totals', category: 'Records' },
  { id: 'career_records', filename: 'Career Records - Totals.tsv', label: 'Career Records - Totals', category: 'Records' },
];

export function generateReportTsv(
  reportId,
  { games, playerGames, roster, currentSeason, currentCoach = 'Nate Davis', allTimeGames = null }
) {
  switch (reportId) {
    case 'record_when':
      return buildRecordWhenTsv(games, currentSeason, currentCoach, allTimeGames);
    case 'team_superlative':
      return buildTeamSuperlativesTsv(games, currentSeason);
    case 'team_last_time':
      return buildTeamLastTimeTsv(games);
    case 'ind_highs':
      return buildIndHighsTsv(roster, playerGames, currentSeason);
    case 'season_totals':
      return buildIndTotalsTsv(roster, playerGames, currentSeason, 'season');
    case 'career_totals':
      return buildIndTotalsTsv(roster, playerGames, currentSeason, 'career');
    case 'ind_superlatives':
      return buildIndSuperlativesTsv(roster, playerGames, currentSeason);
    case 'ind_last_time':
      return buildIndLastTimeTsv(roster, playerGames);
    case 'overall_last_time':
      return buildOverallLastTimeTsv(roster, playerGames);
    case 'current_streaks':
      return buildStreaksTsv(roster, playerGames, 'current');
    case 'longest_streaks':
      return buildStreaksTsv(roster, playerGames, 'longest');
    case 'season_records':
      return buildTopRecordsTsv(playerGames, roster, 'season');
    case 'career_records':
      return buildTopRecordsTsv(playerGames, roster, 'career');
    default:
      return '';
  }
}

export async function copyTextToClipboard(text) {
  await navigator.clipboard.writeText(text);
}

export function downloadTsvFile(filename, content) {
  const blob = new Blob([content], { type: 'text/tab-separated-values;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
