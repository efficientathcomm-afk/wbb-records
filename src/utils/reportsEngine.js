import {
  formatOpponentLabel,
  formatPct,
  formatRecordPct,
  getDayOfWeek,
  getMonthName,
} from './formatters.js';

// ---------------------------------------------------------------------------
// Shared Helpers
// ---------------------------------------------------------------------------

function sortGamesChrono(games, desc = false) {
  return [...games].sort((a, b) => {
    const cmp = (a.isoDate || '').localeCompare(b.isoDate || '');
    return desc ? -cmp : cmp;
  });
}

function scoreAfterQuarter(g, qIdx) {
  const gc = (g.targetLinescore?.quarters || []).slice(0, qIdx + 1).reduce((s, n) => s + (n || 0), 0);
  const op = (g.oppLinescore?.quarters || []).slice(0, qIdx + 1).reduce((s, n) => s + (n || 0), 0);
  return { gc, op, diff: gc - op };
}

function halfScore(g, half) {
  const qs = g.targetLinescore?.quarters || [];
  const oqs = g.oppLinescore?.quarters || [];
  if (half === 1) {
    return { gc: (qs[0] || 0) + (qs[1] || 0), op: (oqs[0] || 0) + (oqs[1] || 0) };
  }
  return {
    gc: (qs[2] || 0) + (qs[3] || 0),
    op: (oqs[2] || 0) + (oqs[3] || 0),
  };
}

function teamFgPct(totals) {
  if (!totals || !totals.fga) return null;
  return totals.fgm / totals.fga;
}

function teamFtPct(totals) {
  if (!totals || !totals.fta) return null;
  return totals.ftm / totals.fta;
}

function tallyGames(list, pred) {
  let w = 0;
  let l = 0;
  for (const g of list) {
    if (!pred(g)) continue;
    if (g.result === 'W') w += 1;
    else if (g.result === 'L') l += 1;
  }
  return { w, l, pct: formatRecordPct(w, l), text: `${w}-${l} (${formatRecordPct(w, l)})` };
}

function formatGameSnippet(g) {
  return `(${g.displayDate}, ${formatOpponentLabel(g.opponent, g.locationType)}) ${g.result}, ${g.targetScore}-${g.oppScore}`;
}

function formatLastTimeGame(g) {
  return `(${g.displayDate}, ${formatOpponentLabel(g.opponent, g.locationType)})`;
}


/**
 * Builds a Map<playerKey, mergedBio> where jersey number (`no`) and bio fields
 * always come from the player's MOST RECENT season (comparing roster entries
 * and chronological player game logs).
 */
export function buildLatestRosterMap(roster = [], playerGames = []) {
  const seasonScore = (s) => {
    const m = String(s || '').match(/^(\d{4})/);
    return m ? parseInt(m[1], 10) : 0;
  };
  const maxPlayerSeason = (p) => {
    let best = seasonScore(p.season);
    if (Array.isArray(p.seasons)) {
      for (const s of p.seasons) best = Math.max(best, seasonScore(s));
    }
    return best;
  };

  // Sort roster oldest -> newest so latest season overwrites earlier seasons
  const sortedRoster = [...roster].sort((a, b) => maxPlayerSeason(a) - maxPlayerSeason(b));
  const map = new Map();
  for (const p of sortedRoster) {
    if (!p?.playerKey) continue;
    const prev = map.get(p.playerKey) || {};
    const prevScore = prev._seasonScore ?? -1;
    const curScore = maxPlayerSeason(p);
    const keepLatestNo = curScore >= prevScore && p.no ? p.no : prev.no || p.no || '';
    map.set(p.playerKey, {
      ...prev,
      ...p,
      no: keepLatestNo,
      _seasonScore: Math.max(prevScore, curScore),
    });
  }

  // Track latest chronological game log jersey number per player
  const latestGameUni = new Map();
  const chronoLogs = [...playerGames]
    .filter((pg) => !pg.isTeam && pg.isTargetTeam !== false && (pg.gp || 0) > 0 && pg.playerKey)
    .sort((a, b) => (a.isoDate || '').localeCompare(b.isoDate || ''));

  for (const pg of chronoLogs) {
    latestGameUni.set(pg.playerKey, {
      uni: pg.uni || '',
      score: seasonScore(pg.season),
    });
  }

  for (const [pk, latest] of latestGameUni.entries()) {
    const existing = map.get(pk);
    if (existing) {
      // If game log is from a strictly newer season than roster bio (or bio lacks jersey), use latest game uni
      if (!existing.no || latest.score > (existing._seasonScore ?? 0)) {
        map.set(pk, { ...existing, no: latest.uni || existing.no });
      }
    }
  }

  return map;
}

// ---------------------------------------------------------------------------
// 1. RECORD WHEN REPORT (Season vs All-Loaded / Era)
// ---------------------------------------------------------------------------

export function computeRecordWhen(games, currentSeason) {
  const seasonGames = games.filter((g) => g.season === currentSeason);
  const eraGames = games;

  const startTimes = Array.from(
    new Set(games.map((g) => (g.startTime || '').trim()).filter(Boolean))
  ).sort();

  const rules = [
    ['Overall', () => true],
    ['Home', (g) => g.locationType === 'H'],
    ['Away', (g) => g.locationType === 'A'],
    ['Neutral', (g) => g.locationType === 'N'],
    ['In Overtime', (g) => (g.otCount || 0) > 0],
    ['In CC Play', (g) => Boolean(g.isConference)],
    ['CC Play at Home', (g) => g.isConference && g.locationType === 'H'],
    ['CC Play on the Road', (g) => g.isConference && g.locationType === 'A'],
    ['CC Play at Neutral Sites', (g) => g.isConference && g.locationType === 'N'],
    ['Against Ranked Teams', (g) => Boolean(g.opponentRank)],
    ['As a Ranked Team', (g) => Boolean(g.targetRank)],
    ['Scoring First', (g) => g.firstPoints === 'GC'],
    ['Opponent Scores First', (g) => g.firstPoints === 'Opp'],
    ['Games Decided by 1-5 Points', (g) => Math.abs(g.targetScore - g.oppScore) >= 1 && Math.abs(g.targetScore - g.oppScore) <= 5],
    ['Games Decided by 6-10 Points', (g) => Math.abs(g.targetScore - g.oppScore) >= 6 && Math.abs(g.targetScore - g.oppScore) <= 10],
    ['Games Decided by 11-19 Points', (g) => Math.abs(g.targetScore - g.oppScore) >= 11 && Math.abs(g.targetScore - g.oppScore) <= 19],
    ['Games Decided by 20+ Points', (g) => Math.abs(g.targetScore - g.oppScore) >= 20],
    ['Leading after First Quarter', (g) => scoreAfterQuarter(g, 0).diff > 0],
    ['Trailing after First Quarter', (g) => scoreAfterQuarter(g, 0).diff < 0],
    ['Tied after First Quarter', (g) => scoreAfterQuarter(g, 0).diff === 0 && (g.targetLinescore?.quarters?.length || 0) >= 1],
    ['Leading at Halftime', (g) => scoreAfterQuarter(g, 1).diff > 0],
    ['Trailing at Halftime', (g) => scoreAfterQuarter(g, 1).diff < 0],
    ['Tied at Halftime', (g) => scoreAfterQuarter(g, 1).diff === 0 && (g.targetLinescore?.quarters?.length || 0) >= 2],
    ['Leading after Third Quarter', (g) => scoreAfterQuarter(g, 2).diff > 0],
    ['Trailing after Third Quarter', (g) => scoreAfterQuarter(g, 2).diff < 0],
    ['Tied after Third Quarter', (g) => scoreAfterQuarter(g, 2).diff === 0 && (g.targetLinescore?.quarters?.length || 0) >= 3],
    ['Scoring <50 Points', (g) => g.targetScore < 50],
    ['Scoring 50-59 Points', (g) => g.targetScore >= 50 && g.targetScore <= 59],
    ['Scoring 60-69 Points', (g) => g.targetScore >= 60 && g.targetScore <= 69],
    ['Scoring 70-79 Points', (g) => g.targetScore >= 70 && g.targetScore <= 79],
    ['Scoring 80+ Points', (g) => g.targetScore >= 80],
    ['Allowing <50 Points', (g) => g.oppScore < 50],
    ['Allowing 50-59 Points', (g) => g.oppScore >= 50 && g.oppScore <= 59],
    ['Allowing 60-69 Points', (g) => g.oppScore >= 60 && g.oppScore <= 69],
    ['Allowing 70-79 Points', (g) => g.oppScore >= 70 && g.oppScore <= 79],
    ['Allowing 80+ Points', (g) => g.oppScore >= 80],
    [
      'Shooting Better than Opponent',
      (g) => {
        const a = teamFgPct(g.targetTotals);
        const b = teamFgPct(g.oppTotals);
        return a !== null && b !== null && a > b;
      },
    ],
    [
      'Opponent Shoots Better',
      (g) => {
        const a = teamFgPct(g.targetTotals);
        const b = teamFgPct(g.oppTotals);
        return a !== null && b !== null && b > a;
      },
    ],
    ['Shooting <40 Percent', (g) => { const a = teamFgPct(g.targetTotals); return a !== null && a < 0.4; }],
    ['Shooting 40-50 Percent', (g) => { const a = teamFgPct(g.targetTotals); return a !== null && a >= 0.4 && a <= 0.5; }],
    ['Shooting >50 Percent', (g) => { const a = teamFgPct(g.targetTotals); return a !== null && a > 0.5; }],
    ['Holding Opponent <50 Pct', (g) => { const b = teamFgPct(g.oppTotals); return b !== null && b < 0.5; }],
    ['Holding Opponent <40 Pct', (g) => { const b = teamFgPct(g.oppTotals); return b !== null && b < 0.4; }],
    ['Holding Opponent <30 Pct', (g) => { const b = teamFgPct(g.oppTotals); return b !== null && b < 0.3; }],
    ['Two With 10+ Points', (g) => (g.count10Pts || 0) === 2],
    ['Three With 10+ Points', (g) => (g.count10Pts || 0) === 3],
    ['Four With 10+ Points', (g) => (g.count10Pts || 0) === 4],
    ['Five or More with 10+ Points', (g) => (g.count10Pts || 0) >= 5],
    ['Two or More With 20+ Points', (g) => (g.count20Pts || 0) >= 2],
    ['Two or More with 10+ Rebounds', (g) => (g.count10Reb || 0) >= 2],
    ['Attempted More FTs', (g) => (g.targetTotals?.fta || 0) > (g.oppTotals?.fta || 0)],
    ['Attempted Fewer FTs', (g) => (g.targetTotals?.fta || 0) < (g.oppTotals?.fta || 0)],
    ['FT Attempts are Even', (g) => (g.targetTotals?.fta || 0) === (g.oppTotals?.fta || 0)],
    ['Recording More Rebounds', (g) => (g.targetTotals?.treb || 0) > (g.oppTotals?.treb || 0)],
    ['Recording Fewer Rebounds', (g) => (g.targetTotals?.treb || 0) < (g.oppTotals?.treb || 0)],
    ['Rebounds are Even', (g) => (g.targetTotals?.treb || 0) === (g.oppTotals?.treb || 0)],
    ['Committing More Turnovers', (g) => (g.targetTotals?.to || 0) > (g.oppTotals?.to || 0)],
    ['Committing Fewer Turnovers', (g) => (g.targetTotals?.to || 0) < (g.oppTotals?.to || 0)],
    ['Turnovers are Even', (g) => (g.targetTotals?.to || 0) === (g.oppTotals?.to || 0)],
    ['In Doubleheaders With the Men', (g) => Boolean(g.isDoubleheader)],
    ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => [
      `On ${day}`,
      (g) => getDayOfWeek(g.isoDate) === day,
    ]),
    ...['November', 'December', 'January', 'February', 'March'].map((month) => [
      `In ${month}`,
      (g) => getMonthName(g.isoDate) === month,
    ]),
    ['Day Games', (g) => !g.isNight],
    ['Night Games (after 6 p.m.)', (g) => Boolean(g.isNight)],
    ...startTimes.map((t) => [t, (g) => (g.startTime || '').trim().toUpperCase() === t.toUpperCase()]),
  ];

  return rules.map(([label, pred]) => ({
    label,
    season: tallyGames(seasonGames, pred),
    era: tallyGames(eraGames, pred),
  }));
}

// ---------------------------------------------------------------------------
// 2. TEAM SUPERLATIVES REPORT (Highs & Lows)
// ---------------------------------------------------------------------------

export function computeTeamSuperlatives(games, currentSeason) {
  const list = sortGamesChrono(games.filter((g) => g.season === currentSeason), true);
  if (list.length === 0) return [];

  function extreme(label, extractor, mode = 'max', fmt = (v) => String(v)) {
    let best = null;
    for (const g of list) {
      const val = extractor(g);
      if (val === null || val === undefined || Number.isNaN(val)) continue;
      if (best === null) {
        best = { val, game: g };
      } else if (mode === 'max' && val > best.val) {
        best = { val, game: g };
      } else if (mode === 'min' && val < best.val) {
        best = { val, game: g };
      }
    }
    if (!best) return { label, value: 'N/A', detail: '' };
    return {
      label,
      value: fmt(best.val),
      detail: formatGameSnippet(best.game),
      game: best.game,
    };
  }

  const pctFmt = (v) => (v >= 1 ? '1.000' : v.toFixed(3).replace(/^0/, ''));
  const qVal = (g, side, idx) => {
    const arr = side === 'gc' ? g.targetLinescore?.quarters : g.oppLinescore?.quarters;
    return arr?.[idx] ?? null;
  };
  const anyQ = (g, side, mode) => {
    const arr = (side === 'gc' ? g.targetLinescore?.quarters : g.oppLinescore?.quarters) || [];
    if (!arr.length) return null;
    return mode === 'max' ? Math.max(...arr) : Math.min(...arr);
  };

  return [
    // Scoring & Margins
    extreme('Most Combined Points in a Game', (g) => g.targetScore + g.oppScore, 'max'),
    extreme('Most Points Scored', (g) => g.targetScore, 'max'),
    extreme('Largest Margin of Victory', (g) => g.targetScore - g.oppScore > 0 ? g.targetScore - g.oppScore : null, 'max'),
    extreme('Most First-Quarter Points Scored', (g) => qVal(g, 'gc', 0), 'max'),
    extreme('Most Second-Quarter Points Scored', (g) => qVal(g, 'gc', 1), 'max'),
    extreme('Most Third-Quarter Points Scored', (g) => qVal(g, 'gc', 2), 'max'),
    extreme('Most Fourth-Quarter Points Scored', (g) => qVal(g, 'gc', 3), 'max'),
    extreme('Most First-Half Points Scored', (g) => halfScore(g, 1).gc, 'max'),
    extreme('Most Second-Half Points Scored', (g) => halfScore(g, 2).gc, 'max'),
    extreme('Most Points Scored in Any Quarter', (g) => anyQ(g, 'gc', 'max'), 'max'),
    extreme('Fewest First-Quarter Points Scored', (g) => qVal(g, 'gc', 0), 'min'),
    extreme('Fewest Second-Quarter Points Scored', (g) => qVal(g, 'gc', 1), 'min'),
    extreme('Fewest Third-Quarter Points Scored', (g) => qVal(g, 'gc', 2), 'min'),
    extreme('Fewest Fourth-Quarter Points Scored', (g) => qVal(g, 'gc', 3), 'min'),
    extreme('Fewest First-Half Points Scored', (g) => halfScore(g, 1).gc, 'min'),
    extreme('Fewest Second-Half Points Scored', (g) => halfScore(g, 2).gc, 'min'),
    extreme('Fewest Points Scored in Any Quarter', (g) => anyQ(g, 'gc', 'min'), 'min'),
    extreme('Largest First-Quarter Lead', (g) => scoreAfterQuarter(g, 0).diff > 0 ? scoreAfterQuarter(g, 0).diff : null, 'max'),
    extreme('Largest First-Half Lead', (g) => scoreAfterQuarter(g, 1).diff > 0 ? scoreAfterQuarter(g, 1).diff : null, 'max'),
    extreme('Largest Third-Quarter Lead', (g) => scoreAfterQuarter(g, 2).diff > 0 ? scoreAfterQuarter(g, 2).diff : null, 'max'),
    // Opponent Scoring & Deficits
    extreme('Most First-Quarter Points Allowed', (g) => qVal(g, 'opp', 0), 'max'),
    extreme('Most Second-Quarter Points Allowed', (g) => qVal(g, 'opp', 1), 'max'),
    extreme('Most Third-Quarter Points Allowed', (g) => qVal(g, 'opp', 2), 'max'),
    extreme('Most Fourth-Quarter Points Allowed', (g) => qVal(g, 'opp', 3), 'max'),
    extreme('Most First-Half Points Allowed', (g) => halfScore(g, 1).op, 'max'),
    extreme('Most Second-Half Points Allowed', (g) => halfScore(g, 2).op, 'max'),
    extreme('Most Points Allowed in Any Quarter', (g) => anyQ(g, 'opp', 'max'), 'max'),
    extreme('Fewest First-Quarter Points Allowed', (g) => qVal(g, 'opp', 0), 'min'),
    extreme('Fewest Second-Quarter Points Allowed', (g) => qVal(g, 'opp', 1), 'min'),
    extreme('Fewest Third-Quarter Points Allowed', (g) => qVal(g, 'opp', 2), 'min'),
    extreme('Fewest Fourth-Quarter Points Allowed', (g) => qVal(g, 'opp', 3), 'min'),
    extreme('Fewest First-Half Points Allowed', (g) => halfScore(g, 1).op, 'min'),
    extreme('Fewest Second-Half Points Allowed', (g) => halfScore(g, 2).op, 'min'),
    extreme('Fewest Points Allowed in Any Quarter', (g) => anyQ(g, 'opp', 'min'), 'min'),
    extreme('Largest First-Quarter Deficit', (g) => scoreAfterQuarter(g, 0).diff < 0 ? Math.abs(scoreAfterQuarter(g, 0).diff) : null, 'max'),
    extreme('Largest First-Half Deficit', (g) => scoreAfterQuarter(g, 1).diff < 0 ? Math.abs(scoreAfterQuarter(g, 1).diff) : null, 'max'),
    extreme('Largest Third-Quarter Deficit', (g) => scoreAfterQuarter(g, 2).diff < 0 ? Math.abs(scoreAfterQuarter(g, 2).diff) : null, 'max'),
    // Team Stats
    extreme('Most Field Goals in a Game', (g) => g.targetTotals?.fgm, 'max'),
    extreme('Fewest Field Goals in a Game', (g) => g.targetTotals?.fgm, 'min'),
    extreme('Highest Field Goal Pct in a Game', (g) => teamFgPct(g.targetTotals), 'max', pctFmt),
    extreme('Most 3-Pointers in a Game', (g) => g.targetTotals?.fgm3, 'max'),
    extreme('Fewest 3-Pointers in a Game', (g) => g.targetTotals?.fgm3, 'min'),
    extreme('Most Free Throws Made in a Game', (g) => g.targetTotals?.ftm, 'max'),
    extreme('Fewest Free Throws Made in a Game', (g) => g.targetTotals?.ftm, 'min'),
    extreme('Most Free Throws Attempted in a Game', (g) => g.targetTotals?.fta, 'max'),
    extreme('Fewest Free Throws Attempted in a Game', (g) => g.targetTotals?.fta, 'min'),
    extreme('Most Assists in a Game', (g) => g.targetTotals?.ast, 'max'),
    extreme('Fewest Assists in a Game', (g) => g.targetTotals?.ast, 'min'),
    extreme('Most Turnovers in a Game', (g) => g.targetTotals?.to, 'max'),
    extreme('Fewest Turnovers in a Game', (g) => g.targetTotals?.to, 'min'),
    extreme('Most Steals in a Game', (g) => g.targetTotals?.stl, 'max'),
    extreme('Most Blocks in a Game', (g) => g.targetTotals?.blk, 'max'),
    // Opponent Stats
    extreme('Most Field Goals Allowed in a Game', (g) => g.oppTotals?.fgm, 'max'),
    extreme('Fewest Field Goals Allowed in a Game', (g) => g.oppTotals?.fgm, 'min'),
    extreme('Highest Field Goal Pct Against in a Game', (g) => teamFgPct(g.oppTotals), 'max', pctFmt),
    extreme('Lowest Field Goal Pct Against in a Game', (g) => teamFgPct(g.oppTotals), 'min', pctFmt),
    extreme('Most 3-Pointers Allowed in a Game', (g) => g.oppTotals?.fgm3, 'max'),
    extreme('Fewest 3-Pointers Allowed in a Game', (g) => g.oppTotals?.fgm3, 'min'),
    extreme('Most Free Throws Made Against in a Game', (g) => g.oppTotals?.ftm, 'max'),
    extreme('Most Free Throws Attempted Against in a Game', (g) => g.oppTotals?.fta, 'max'),
    extreme('Fewest Free Throws Attempted Against in a Game', (g) => g.oppTotals?.fta, 'min'),
    extreme('Most Turnovers Forced in a Game', (g) => g.oppTotals?.to, 'max'),
    extreme('Fewest Turnovers Forced in a Game', (g) => g.oppTotals?.to, 'min'),
    extreme('Most Steals Allowed in a Game', (g) => g.oppTotals?.stl, 'max'),
    extreme('Most Blocks Against in a Game', (g) => g.oppTotals?.blk, 'max'),
  ];
}

// ---------------------------------------------------------------------------
// 3. TEAM LAST TIME REPORT
// ---------------------------------------------------------------------------

export function computeTeamLastTime(games) {
  const list = sortGamesChrono(games, true);

  const checks = [
    ['Won in overtime', (g) => g.otCount > 0 && g.result === 'W', (g) => `${g.targetScore}-${g.oppScore}`],
    ['Lost in overtime', (g) => g.otCount > 0 && g.result === 'L', (g) => `${g.targetScore}-${g.oppScore}`],
    ['Was ranked in D3hoops.com Top 25', (g) => Boolean(g.targetRank), (g) => `#${g.targetRank}`],
    ['Defeated a Top 25 Team', (g) => Boolean(g.opponentRank) && g.result === 'W', (g) => `#${g.opponentRank}`],
    ['Scored 100+ Points', (g) => g.targetScore >= 100, (g) => String(g.targetScore)],
    ['Scored 90+ Points', (g) => g.targetScore >= 90, (g) => String(g.targetScore)],
    ['Scored <50 Points', (g) => g.targetScore < 50, (g) => String(g.targetScore)],
    ['Scored <40 Points', (g) => g.targetScore < 40, (g) => String(g.targetScore)],
    ['Allowed 100+ Points', (g) => g.oppScore >= 100, (g) => String(g.oppScore)],
    ['Allowed 90+ Points', (g) => g.oppScore >= 90, (g) => String(g.oppScore)],
    ['Allowed <50 Points', (g) => g.oppScore < 50, (g) => String(g.oppScore)],
    ['Allowed <40 Points', (g) => g.oppScore < 40, (g) => String(g.oppScore)],
    ['Made 40+ Field Goals', (g) => g.targetTotals?.fgm >= 40, (g) => String(g.targetTotals.fgm)],
    ['Made 30+ Field Goals', (g) => g.targetTotals?.fgm >= 30, (g) => String(g.targetTotals.fgm)],
    ['Made 10+ 3-Pointers', (g) => g.targetTotals?.fgm3 >= 10, (g) => String(g.targetTotals.fgm3)],
    ['Made 7+ 3-Pointers', (g) => g.targetTotals?.fgm3 >= 7, (g) => String(g.targetTotals.fgm3)],
    ['Made 30+ Free Throws', (g) => g.targetTotals?.ftm >= 30, (g) => `${g.targetTotals.ftm}-${g.targetTotals.fta}`],
    ['Made 20+ Free Throws', (g) => g.targetTotals?.ftm >= 20, (g) => `${g.targetTotals.ftm}-${g.targetTotals.fta}`],
    ['Attempted 30+ Free Throws', (g) => g.targetTotals?.fta >= 30, (g) => `${g.targetTotals.ftm}-${g.targetTotals.fta}`],
    ['Recorded 50+ Rebounds', (g) => g.targetTotals?.treb >= 50, (g) => String(g.targetTotals.treb)],
    ['Recorded 40+ Rebounds', (g) => g.targetTotals?.treb >= 40, (g) => String(g.targetTotals.treb)],
    ['Had 30+ Assists', (g) => g.targetTotals?.ast >= 30, (g) => String(g.targetTotals.ast)],
    ['Had 20+ Assists', (g) => g.targetTotals?.ast >= 20, (g) => String(g.targetTotals.ast)],
    ['Had 20+ Steals', (g) => g.targetTotals?.stl >= 20, (g) => String(g.targetTotals.stl)],
    ['Blocked 10+ Shots', (g) => g.targetTotals?.blk >= 10, (g) => String(g.targetTotals.blk)],
    ['Had five players with 10+ points', (g) => (g.count10Pts || 0) >= 5, (g) => String(g.count10Pts)],
    ['Had two players with 20+ points', (g) => (g.count20Pts || 0) >= 2, (g) => String(g.count20Pts)],
    ['Had two players with 10+ rebounds', (g) => (g.count10Reb || 0) >= 2, (g) => String(g.count10Reb)],
    ['Did not hit a 3-pointer', (g) => g.targetTotals?.fgm3 === 0, () => ''],
    ['Did not have a steal', (g) => g.targetTotals?.stl === 0, () => ''],
    ['Did not block a shot', (g) => g.targetTotals?.blk === 0, () => ''],
    ['Shot <20 Percent from the floor', (g) => { const p = teamFgPct(g.targetTotals); return p !== null && p < 0.2; }, (g) => formatPct(g.targetTotals.fgm, g.targetTotals.fga)],
    ['Shot >50 Percent from the floor', (g) => { const p = teamFgPct(g.targetTotals); return p !== null && p > 0.5; }, (g) => formatPct(g.targetTotals.fgm, g.targetTotals.fga)],
    ['Shot >60 Percent from the floor', (g) => { const p = teamFgPct(g.targetTotals); return p !== null && p > 0.6; }, (g) => formatPct(g.targetTotals.fgm, g.targetTotals.fga)],
    ['Shot >90 Percent from the FT line', (g) => { const p = teamFtPct(g.targetTotals); return p !== null && p > 0.9; }, (g) => formatPct(g.targetTotals.ftm, g.targetTotals.fta)],
    ['Shot >95 Percent from the FT line', (g) => { const p = teamFtPct(g.targetTotals); return p !== null && p > 0.95; }, (g) => formatPct(g.targetTotals.ftm, g.targetTotals.fta)],
    ['Shot 100 Percent from the FT line', (g) => g.targetTotals?.fta > 0 && g.targetTotals.ftm === g.targetTotals.fta, (g) => `${g.targetTotals.ftm}-${g.targetTotals.fta}`],
    ['Opponent made 30+ Field Goals', (g) => g.oppTotals?.fgm >= 30, (g) => String(g.oppTotals.fgm)],
    ['Opponent made 7+ 3-Pointers', (g) => g.oppTotals?.fgm3 >= 7, (g) => String(g.oppTotals.fgm3)],
    ['Opponent made 20+ Free Throws', (g) => g.oppTotals?.ftm >= 20, (g) => `${g.oppTotals.ftm}-${g.oppTotals.fta}`],
    ['Opponent attempted 30+ Free Throws', (g) => g.oppTotals?.fta >= 30, (g) => `${g.oppTotals.ftm}-${g.oppTotals.fta}`],
    ['Opponent did not hit a 3-pointer', (g) => g.oppTotals?.fgm3 === 0, () => ''],
    ['Opponent did not have a steal', (g) => g.oppTotals?.stl === 0, () => ''],
    ['Opponent did not block a shot', (g) => g.oppTotals?.blk === 0, () => ''],
    ['Opponent committed 25+ turnovers', (g) => g.oppTotals?.to >= 25, (g) => String(g.oppTotals.to)],
    ['Opponent shot <20 Percent from the floor', (g) => { const p = teamFgPct(g.oppTotals); return p !== null && p < 0.2; }, (g) => formatPct(g.oppTotals.fgm, g.oppTotals.fga)],
    ['Opponent shot >50 Percent from the floor', (g) => { const p = teamFgPct(g.oppTotals); return p !== null && p > 0.5; }, (g) => formatPct(g.oppTotals.fgm, g.oppTotals.fga)],
    ['Opponent shot >60 Percent from the floor', (g) => { const p = teamFgPct(g.oppTotals); return p !== null && p > 0.6; }, (g) => formatPct(g.oppTotals.fgm, g.oppTotals.fga)],
    ['Opponent shot >90 Percent from the FT line', (g) => { const p = teamFtPct(g.oppTotals); return p !== null && p > 0.9; }, (g) => formatPct(g.oppTotals.ftm, g.oppTotals.fta)],
    ['Opponent shot >95 Percent from the FT line', (g) => { const p = teamFtPct(g.oppTotals); return p !== null && p > 0.95; }, (g) => formatPct(g.oppTotals.ftm, g.oppTotals.fta)],
    ['Opponent shot 100 Percent from the FT line', (g) => g.oppTotals?.fta > 0 && g.oppTotals.ftm === g.oppTotals.fta, (g) => `${g.oppTotals.ftm}-${g.oppTotals.fta}`],
    ['Teams combined for 90+ Rebounds', (g) => (g.targetTotals?.treb || 0) + (g.oppTotals?.treb || 0) >= 90, (g) => String((g.targetTotals?.treb || 0) + (g.oppTotals?.treb || 0))],
    ['Teams combined for 100+ Rebounds', (g) => (g.targetTotals?.treb || 0) + (g.oppTotals?.treb || 0) >= 100, (g) => String((g.targetTotals?.treb || 0) + (g.oppTotals?.treb || 0))],
    ['Teams combined for 50+ Turnovers', (g) => (g.targetTotals?.to || 0) + (g.oppTotals?.to || 0) >= 50, (g) => String((g.targetTotals?.to || 0) + (g.oppTotals?.to || 0))],
    ['Teams combined for 60+ Turnovers', (g) => (g.targetTotals?.to || 0) + (g.oppTotals?.to || 0) >= 60, (g) => String((g.targetTotals?.to || 0) + (g.oppTotals?.to || 0))],
  ];

  return checks.map(([label, pred, valFn]) => {
    const hit = list.find(pred);
    if (!hit) return { label, value: 'N/A', detail: '' };
    return { label, value: valFn(hit), detail: formatLastTimeGame(hit) };
  });
}

// ---------------------------------------------------------------------------
// 4. INDIVIDUAL STAT CATEGORIES (Totals, Highs, Milestones, Streaks)
// ---------------------------------------------------------------------------

export const TOTAL_CATEGORIES = [
  { header: 'Points', key: 'pts' },
  { header: 'Field Goals', key: 'fgm' },
  { header: '3-Point Field Goals', key: 'fgm3' },
  { header: 'Free Throws', key: 'ftm' },
  { header: 'Free Throws Attempted', key: 'fta' },
  { header: 'Rebounds', key: 'treb' },
  { header: 'Assists', key: 'ast' },
  { header: 'Steals', key: 'stl' },
  { header: 'Blocks', key: 'blk' },
];

export const HIGH_CATEGORIES = [
  { header: 'Points', key: 'pts' },
  { header: 'Field Goals', key: 'fgm' },
  { header: '3-Point Field Goals', key: 'fgm3' },
  { header: 'Free Throws', key: 'ftm' },
  { header: 'Free Throws Attempted', key: 'fta' },
  { header: 'Rebounds', key: 'treb' },
  { header: 'Assists', key: 'ast' },
  { header: 'Steals', key: 'stl' },
  { header: 'Blocks', key: 'blk' },
];

export const MILESTONE_CATEGORIES = [
  { header: '10 Points', pred: (g) => g.pts >= 10, fmt: (g) => `${g.pts}Pts` },
  { header: '20 Points', pred: (g) => g.pts >= 20, fmt: (g) => `${g.pts}Pts` },
  { header: '10 Rebounds', pred: (g) => g.treb >= 10, fmt: (g) => `${g.treb}Reb` },
  { header: '20 Rebounds', pred: (g) => g.treb >= 20, fmt: (g) => `${g.treb}Reb` },
  { header: '10 Points/10 Rebounds', pred: (g) => g.pts >= 10 && g.treb >= 10, fmt: (g) => `${g.pts}Pts/${g.treb}Reb` },
  { header: '20 Points/10 Rebounds', pred: (g) => g.pts >= 20 && g.treb >= 10, fmt: (g) => `${g.pts}Pts/${g.treb}Reb` },
  { header: '10 Field Goals', pred: (g) => g.fgm >= 10, fmt: (g) => `${g.fgm}FG` },
  { header: '5 3-Pointers', pred: (g) => g.fgm3 >= 5, fmt: (g) => `${g.fgm3}3FG` },
  { header: '8 Free Throws', pred: (g) => g.ftm >= 8, fmt: (g) => `${g.ftm}FT` },
  { header: '10 Free Throws', pred: (g) => g.ftm >= 10, fmt: (g) => `${g.ftm}FT` },
  { header: '10 Free Throws Attempted', pred: (g) => g.fta >= 10, fmt: (g) => `${g.fta}FTA` },
  { header: '5 Assists', pred: (g) => g.ast >= 5, fmt: (g) => `${g.ast}Ast` },
  { header: '5 Steals', pred: (g) => g.stl >= 5, fmt: (g) => `${g.stl}Stl` },
  { header: '5 Blocks', pred: (g) => g.blk >= 5, fmt: (g) => `${g.blk}Blk` },
];

export const STREAK_CATEGORIES = [
  { header: 'Games with Scoring', pred: (g) => g.pts >= 1 },
  { header: 'Games with 10+ Points', pred: (g) => g.pts >= 10 },
  { header: 'Games with a Rebound', pred: (g) => g.treb >= 1 },
  { header: 'Games with 10+ Rebounds', pred: (g) => g.treb >= 10 },
  { header: 'Games with a 3-Pointer', pred: (g) => g.fgm3 >= 1 },
  { header: 'Games with an Assist', pred: (g) => g.ast >= 1 },
  { header: 'Games with a Steal', pred: (g) => g.stl >= 1 },
  { header: 'Games with a Block', pred: (g) => g.blk >= 1 },
];

export function computeIndTotals(roster, playerGames, currentSeason, scope = 'season') {
  const rosterByKey = buildLatestRosterMap(roster, playerGames);
  const relevant = playerGames.filter((pg) => {
    if (pg.isTeam || !pg.isTargetTeam || (pg.gp || 0) <= 0) return false;
    return scope === 'season' ? pg.season === currentSeason : rosterByKey.has(pg.playerKey);
  });

  const totalsByPlayer = new Map();
  for (const pg of relevant) {
    if (!totalsByPlayer.has(pg.playerKey)) {
      const bio = rosterByKey.get(pg.playerKey) || {};
      totalsByPlayer.set(pg.playerKey, {
        playerKey: pg.playerKey,
        uni: bio.no || pg.uni,
        name: bio.name || pg.name,
        pts: 0, fgm: 0, fgm3: 0, ftm: 0, fta: 0, treb: 0, ast: 0, stl: 0, blk: 0,
      });
    }
    const acc = totalsByPlayer.get(pg.playerKey);
    for (const c of TOTAL_CATEGORIES) acc[c.key] += pg[c.key] || 0;
  }

  return TOTAL_CATEGORIES.map((c) => ({
    header: c.header,
    rows: Array.from(totalsByPlayer.values())
      .filter((r) => r[c.key] > 0)
      .sort((a, b) => b[c.key] - a[c.key] || a.name.localeCompare(b.name))
      .map((r) => ({ label: `${r.uni} • ${r.name}`, value: r[c.key] })),
  }));
}

function formatHighCell(logs, key) {
  if (!logs.length) return { value: 0, count: 0, text: '0' };
  const maxVal = Math.max(...logs.map((g) => g[key] || 0));
  if (maxVal <= 0) return { value: 0, count: 0, text: '0' };
  const hits = logs
    .filter((g) => (g[key] || 0) === maxVal)
    .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));
  const latest = hits[0];
  const opp = formatOpponentLabel(latest.opponent, latest.locationType);
  const countStr = hits.length > 1 ? `, ${hits.length}x` : '';
  return {
    value: maxVal,
    count: hits.length,
    text: `${maxVal}${countStr} (${latest.displayDate}, ${opp})`,
  };
}

export function computeIndHighs(roster, playerGames, currentSeason) {
  const latestMap = buildLatestRosterMap(roster, playerGames);
  const sortedRoster = Array.from(latestMap.values()).sort((a, b) => (parseInt(a.no, 10) || 999) - (parseInt(b.no, 10) || 999));

  return sortedRoster.map((p) => {
    const careerLogs = playerGames.filter(
      (pg) => pg.playerKey === p.playerKey && !pg.isTeam && (pg.gp || 0) > 0
    );
    const seasonLogs = careerLogs.filter((pg) => pg.season === currentSeason);

    const rows = HIGH_CATEGORIES.map((c) => {
      const sHigh = formatHighCell(seasonLogs, c.key);
      const cHigh = formatHighCell(careerLogs, c.key);
      const isSame = sHigh.value > 0 && sHigh.value === cHigh.value && sHigh.count === cHigh.count;
      return {
        category: c.header,
        season: sHigh.text,
        career: isSame ? 'Same' : cHigh.text,
      };
    });

    return {
      player: p,
      header: `${p.no} • ${p.name}`,
      metaLine: [p.year, p.position, p.height].filter(Boolean).join(' | '),
      homeLine: [p.hometown, p.highSchool].filter(Boolean).join('/'),
      rows,
    };
  });
}

export function computeIndSuperlatives(roster, playerGames, currentSeason) {
  const rosterByKey = buildLatestRosterMap(roster, playerGames);
  return MILESTONE_CATEGORIES.map((m) => {
    const counts = new Map();
    for (const pg of playerGames) {
      if (pg.isTeam || !pg.isTargetTeam || (pg.gp || 0) <= 0) continue;
      if (!rosterByKey.has(pg.playerKey)) continue;
      if (!m.pred(pg)) continue;
      if (!counts.has(pg.playerKey)) {
        const bio = rosterByKey.get(pg.playerKey);
        counts.set(pg.playerKey, { label: `${bio.no} • ${bio.name}`, season: 0, career: 0 });
      }
      const entry = counts.get(pg.playerKey);
      entry.career += 1;
      if (pg.season === currentSeason) entry.season += 1;
    }
    const rows = Array.from(counts.values()).sort(
      (a, b) => b.season - a.season || b.career - a.career || a.label.localeCompare(b.label)
    );
    return { header: m.header, rows };
  });
}

export function computeIndLastTime(roster, playerGames) {
  const rosterByKey = buildLatestRosterMap(roster, playerGames);
  const descLogs = playerGames
    .filter((pg) => !pg.isTeam && pg.isTargetTeam && (pg.gp || 0) > 0 && rosterByKey.has(pg.playerKey))
    .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));

  return MILESTONE_CATEGORIES.map((m) => {
    const seen = new Set();
    const rows = [];
    for (const pg of descLogs) {
      if (seen.has(pg.playerKey)) continue;
      if (!m.pred(pg)) continue;
      seen.add(pg.playerKey);
      const bio = rosterByKey.get(pg.playerKey);
      rows.push({
        label: `${bio.no} • ${bio.name}`,
        isoDate: pg.isoDate,
        text: `${pg.displayDate} ${formatOpponentLabel(pg.opponent, pg.locationType)} (${m.fmt(pg)})`,
      });
    }
    rows.sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));
    return { header: m.header, rows };
  });
}

export function computeOverallLastTime(roster, playerGames) {
  const rosterByKey = buildLatestRosterMap(roster, playerGames);
  const descLogs = playerGames
    .filter((pg) => !pg.isTeam && pg.isTargetTeam && (pg.gp || 0) > 0)
    .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));

  return MILESTONE_CATEGORIES.map((m) => {
    const hit = descLogs.find(m.pred);
    if (!hit) return { header: m.header, player: '', value: '', detail: 'N/A' };
    const bio = rosterByKey.get(hit.playerKey);
    return {
      header: m.header,
      player: bio ? bio.name : hit.name,
      value: m.fmt(hit),
      detail: `${hit.displayDate} ${formatOpponentLabel(hit.opponent, hit.locationType)}`,
    };
  });
}

export function computeStreaks(roster, playerGames, mode = 'current') {
  const rosterByKey = buildLatestRosterMap(roster, playerGames);
  const logsByPlayer = new Map();

  for (const pg of playerGames) {
    if (pg.isTeam || !pg.isTargetTeam || (pg.gp || 0) <= 0) continue;
    if (!rosterByKey.has(pg.playerKey)) continue;
    if (!logsByPlayer.has(pg.playerKey)) logsByPlayer.set(pg.playerKey, []);
    logsByPlayer.get(pg.playerKey).push(pg);
  }
  for (const arr of logsByPlayer.values()) {
    arr.sort((a, b) => (a.isoDate || '').localeCompare(b.isoDate || ''));
  }

  return STREAK_CATEGORIES.map((sc) => {
    const rows = [];
    for (const [playerKey, logs] of logsByPlayer.entries()) {
      const bio = rosterByKey.get(playerKey);
      if (mode === 'current') {
        let count = 0;
        let startDate = '';
        for (let i = logs.length - 1; i >= 0; i--) {
          if (sc.pred(logs[i])) {
            count += 1;
            startDate = logs[i].displayDate;
          } else {
            break;
          }
        }
        if (count > 0) {
          rows.push({
            label: `${bio.no} • ${bio.name}`,
            count,
            range: `(${startDate}-)`,
          });
        }
      } else {
        let best = 0;
        let bestStart = '';
        let bestEnd = '';
        let cur = 0;
        let curStart = '';
        for (const g of logs) {
          if (sc.pred(g)) {
            if (cur === 0) curStart = g.displayDate;
            cur += 1;
            if (cur > best) {
              best = cur;
              bestStart = curStart;
              bestEnd = g.displayDate;
            }
          } else {
            cur = 0;
          }
        }
        if (best > 0) {
          rows.push({
            label: `${bio.no} • ${bio.name}`,
            count: best,
            range: `(${bestStart}-${bestEnd})`,
          });
        }
      }
    }
    rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { header: sc.header, rows };
  });
}

// ---------------------------------------------------------------------------
// 5. TOP-25 SEASON & CAREER RECORD BOOK (with "11T" Tie Formatting)
// ---------------------------------------------------------------------------

const RECORD_CATEGORIES = [
  { header: 'Total Points', key: 'pts' },
  { header: 'Total Field Goals', key: 'fgm' },
  { header: 'Total 3-Point Field Goals', key: 'fgm3' },
  { header: 'Total Free Throws', key: 'ftm' },
  { header: 'Total Rebounds', key: 'treb' },
  { header: 'Total Assists', key: 'ast' },
  { header: 'Total Steals', key: 'stl' },
  { header: 'Total Blocks', key: 'blk' },
];

export function computeTopRecords(playerGames, roster, scope = 'season', limit = 25) {
  const rosterByKey = buildLatestRosterMap(roster, playerGames);
  const map = new Map();

  for (const pg of playerGames) {
    if (pg.isTeam || !pg.isTargetTeam || (pg.gp || 0) <= 0) continue;
    const year = parseInt((pg.season || '').slice(0, 4), 10) || 0;
    const groupKey = scope === 'season' ? `${pg.playerKey}__${pg.season}` : pg.playerKey;
    if (!map.has(groupKey)) {
      const bio = rosterByKey.get(pg.playerKey) || {};
      map.set(groupKey, {
        name: bio.name || pg.name,
        years: new Set(),
        pts: 0, fgm: 0, fgm3: 0, ftm: 0, treb: 0, ast: 0, stl: 0, blk: 0,
      });
    }
    const acc = map.get(groupKey);
    if (year) acc.years.add(year);
    for (const c of RECORD_CATEGORIES) acc[c.key] += pg[c.key] || 0;
  }

  return RECORD_CATEGORIES.map((c) => {
    const sorted = Array.from(map.values())
      .filter((r) => r[c.key] > 0)
      .sort((a, b) => b[c.key] - a[c.key] || a.name.localeCompare(b.name));

    const rows = [];
    let i = 0;
    while (i < sorted.length && rows.length < limit) {
      const val = sorted[i][c.key];
      const tied = [];
      let j = i;
      while (j < sorted.length && sorted[j][c.key] === val) {
        tied.push(sorted[j]);
        j += 1;
      }
      const rankLabel = tied.length > 1 ? `${i + 1}T` : `${i + 1}`;
      for (const item of tied) {
        const yrs = Array.from(item.years).sort((a, b) => a - b);
        const span =
          scope === 'season'
            ? String(yrs[0] || '')
            : yrs.length > 1
              ? `${yrs[0]}-${yrs[yrs.length - 1]}`
              : String(yrs[0] || '');
        rows.push({ rank: rankLabel, value: val, name: item.name, span });
      }
      i = j;
    }
    return { header: c.header, rows };
  });
}
