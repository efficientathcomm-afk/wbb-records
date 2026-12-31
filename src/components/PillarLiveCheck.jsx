import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  History,
  Pin,
  PinOff,
  Radio,
  RefreshCw,
  Save,
  TrendingUp,
  Undo2,
  Upload,
} from 'lucide-react';
import { parseBasketballXml } from '../utils/xmlParser.js';
import { formatOpponentLabel } from '../utils/formatters.js';

const DEFAULT_SIDEARM_XML_URL = 'https://sidearmstats.com/gettysburg/wbball/1.xml';

const MILESTONE_STEPS = {
  pts: [250, 500, 750, 1000, 1250, 1500, 1750, 2000],
  treb: [100, 250, 500, 750, 1000],
  ast: [100, 200, 300, 400, 500],
  stl: [50, 100, 150, 200, 250],
  blk: [25, 50, 100, 150],
  fgm3: [50, 100, 150, 200, 250],
};

const STAT_META = [
  { key: 'pts', label: 'PTS', name: 'Points', watchWithin: 3 },
  { key: 'treb', label: 'REB', name: 'Rebounds', watchWithin: 2 },
  { key: 'ast', label: 'AST', name: 'Assists', watchWithin: 2 },
  { key: 'stl', label: 'STL', name: 'Steals', watchWithin: 1 },
  { key: 'blk', label: 'BLK', name: 'Blocks', watchWithin: 1 },
  { key: 'fgm3', label: '3PM', name: '3-Pointers', watchWithin: 1 },
];

// Team-level live check definitions
const TEAM_HIGH_CHECKS = [
  { key: 'pts', label: 'PTS', name: 'points', get: (g) => g.targetScore },
  { key: 'treb', label: 'REB', name: 'rebounds', get: (g) => g.targetTotals?.treb },
  { key: 'ast', label: 'AST', name: 'assists', get: (g) => g.targetTotals?.ast },
  { key: 'stl', label: 'STL', name: 'steals', get: (g) => g.targetTotals?.stl },
  { key: 'blk', label: 'BLK', name: 'blocks', get: (g) => g.targetTotals?.blk },
  { key: 'fgm3', label: '3PM', name: '3-pointers made', get: (g) => g.targetTotals?.fgm3 },
  { key: 'fgm', label: 'FGM', name: 'field goals made', get: (g) => g.targetTotals?.fgm },
  { key: 'ftm', label: 'FTM', name: 'free throws made', get: (g) => g.targetTotals?.ftm },
  { key: 'oreb', label: 'OREB', name: 'offensive rebounds', get: (g) => g.targetTotals?.oreb },
  { key: 'ptsBench', label: 'BENCH', name: 'bench points', get: (g) => g.targetSpecial?.ptsBench },
  { key: 'ptsPaint', label: 'PAINT', name: 'points in the paint', get: (g) => g.targetSpecial?.ptsPaint },
  { key: 'ptsTo', label: 'OFF TO', name: 'points off turnovers', get: (g) => g.targetSpecial?.ptsTo },
  { key: 'ptsFastb', label: 'FB', name: 'fast break points', get: (g) => g.targetSpecial?.ptsFastb },
  { key: 'ptsCh2', label: '2ND CH', name: 'second-chance points', get: (g) => g.targetSpecial?.ptsCh2 },
  { key: 'largeLead', label: 'LEAD', name: 'largest lead', get: (g) => g.targetSpecial?.largeLead },
];

const TEAM_LOW_COMPLETE_CHECKS = [
  { key: 'oppPts', label: 'OPP PTS', name: 'points allowed', get: (g) => g.oppScore },
  { key: 'to', label: 'TO', name: 'turnovers', get: (g) => g.targetTotals?.to },
  { key: 'oppFgPct', label: 'OPP FG%', name: 'opponent FG%', isPct: true, get: (g) => pctValue(g.oppTotals?.fgm, g.oppTotals?.fga, 20) },
];

// Best Since... metric definitions
const BEST_SINCE_METRICS = [
  { id: 'pts', label: 'Points', short: 'pts', supportsPeriods: true, supportsMargin: true },
  { id: 'treb', label: 'Rebounds (TREB)', short: 'reb', supportsPeriods: false, supportsMargin: true },
  { id: 'oreb', label: 'Off. Rebounds (OREB)', short: 'oreb', supportsPeriods: false, supportsMargin: true },
  { id: 'dreb', label: 'Def. Rebounds (DREB)', short: 'dreb', supportsPeriods: false, supportsMargin: true },
  { id: 'ast', label: 'Assists (AST)', short: 'ast', supportsPeriods: false, supportsMargin: true },
  { id: 'stl', label: 'Steals (STL)', short: 'stl', supportsPeriods: false, supportsMargin: true },
  { id: 'blk', label: 'Blocks (BLK)', short: 'blk', supportsPeriods: false, supportsMargin: true },
  { id: 'to', label: 'Turnovers (TO)', short: 'TO', supportsPeriods: false, supportsMargin: true },
  { id: 'fgm3', label: '3-Pointers Made (3PM)', short: '3PM', supportsPeriods: false, supportsMargin: true },
  { id: 'fga3', label: '3-Pointers Att. (3PA)', short: '3PA', supportsPeriods: false, supportsMargin: false },
  { id: 'fgm', label: 'Field Goals Made (FGM)', short: 'FGM', supportsPeriods: false, supportsMargin: false },
  { id: 'fga', label: 'Field Goals Att. (FGA)', short: 'FGA', supportsPeriods: false, supportsMargin: false },
  { id: 'ftm', label: 'Free Throws Made (FTM)', short: 'FTM', supportsPeriods: false, supportsMargin: false },
  { id: 'fta', label: 'Free Throws Att. (FTA)', short: 'FTA', supportsPeriods: false, supportsMargin: true },
  { id: 'fgPct', label: 'FG% (0-100 or .000)', short: 'FG%', isPct: true, supportsPeriods: false, supportsMargin: false },
  { id: 'fg3Pct', label: '3P% (0-100 or .000)', short: '3P%', isPct: true, supportsPeriods: false, supportsMargin: false },
  { id: 'ftPct', label: 'FT% (0-100 or .000)', short: 'FT%', isPct: true, supportsPeriods: false, supportsMargin: false },
  { id: 'ptsBench', label: 'Bench Points', short: 'bench pts', supportsPeriods: false, supportsMargin: false },
  { id: 'ptsPaint', label: 'Paint Points', short: 'paint pts', supportsPeriods: false, supportsMargin: false },
  { id: 'ptsTo', label: 'Points Off Turnovers', short: 'pts off TO', supportsPeriods: false, supportsMargin: false },
  { id: 'ptsFastb', label: 'Fast Break Points', short: 'fast-break pts', supportsPeriods: false, supportsMargin: false },
  { id: 'ptsCh2', label: 'Second-Chance Points', short: '2nd-ch pts', supportsPeriods: false, supportsMargin: false },
  { id: 'largeLead', label: 'Largest Lead', short: 'pt lead', supportsPeriods: false, supportsMargin: false },
];

const PERIOD_OPTIONS = [
  { id: 'GAME', label: 'Full Game' },
  { id: 'ANY_Q', label: 'Any Quarter' },
  { id: 'Q1', label: '1st Quarter (Q1)' },
  { id: 'Q2', label: '2nd Quarter (Q2)' },
  { id: 'Q3', label: '3rd Quarter (Q3)' },
  { id: 'Q4', label: '4th Quarter (Q4)' },
  { id: 'ANY_H', label: 'Any Half' },
  { id: 'H1', label: '1st Half (1H)' },
  { id: 'H2', label: '2nd Half (2H)' },
];

function fmtPct3(made, att) {
  if (!att || att <= 0) return '.---';
  const ratio = made / att;
  if (ratio >= 1) return '1.000';
  return ratio.toFixed(3).replace(/^0/, '');
}

function fmtPctFromRatio(ratio) {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return '.---';
  if (ratio >= 1) return '1.000';
  if (ratio <= 0) return '.000';
  return ratio.toFixed(3).replace(/^0/, '');
}

function pctValue(made, att, minAtt = 0) {
  if (!att || att < minAtt) return null;
  return made / att;
}

function parsePctThreshold(raw) {
  const n = Number(raw);
  if (Number.isNaN(n)) return null;
  // Allow entering either .550 / 0.55 or 55 / 55.0
  if (n > 1) return n / 100;
  return n;
}

function getGamePeriodScore(g, side, period) {
  const tQ = g.targetLinescore?.quarters || [];
  const oQ = g.oppLinescore?.quarters || [];

  const getOneQ = (idx) => {
    const tVal = tQ[idx];
    const oVal = oQ[idx];
    if (side === 'for') return tVal ?? null;
    if (side === 'against') return oVal ?? null;
    if (tVal === undefined || oVal === undefined) return null;
    return tVal - oVal;
  };

  const getOneH = (halfIdx) => {
    const i1 = halfIdx === 1 ? 0 : 2;
    const i2 = i1 + 1;
    if (tQ[i1] === undefined || tQ[i2] === undefined || oQ[i1] === undefined || oQ[i2] === undefined) {
      return null;
    }
    const tVal = (tQ[i1] || 0) + (tQ[i2] || 0);
    const oVal = (oQ[i1] || 0) + (oQ[i2] || 0);
    if (side === 'for') return tVal;
    if (side === 'against') return oVal;
    return tVal - oVal;
  };

  if (period === 'GAME') {
    if (side === 'for') return [{ label: 'Game', val: Number(g.targetScore || 0) }];
    if (side === 'against') return [{ label: 'Game', val: Number(g.oppScore || 0) }];
    return [{ label: 'Game', val: Number(g.targetScore || 0) - Number(g.oppScore || 0) }];
  }
  if (period === 'Q1') {
    const v = getOneQ(0);
    return v === null ? [] : [{ label: 'Q1', val: v }];
  }
  if (period === 'Q2') {
    const v = getOneQ(1);
    return v === null ? [] : [{ label: 'Q2', val: v }];
  }
  if (period === 'Q3') {
    const v = getOneQ(2);
    return v === null ? [] : [{ label: 'Q3', val: v }];
  }
  if (period === 'Q4') {
    const v = getOneQ(3);
    return v === null ? [] : [{ label: 'Q4', val: v }];
  }
  if (period === 'ANY_Q') {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const v = getOneQ(i);
      if (v !== null) out.push({ label: `Q${i + 1}`, val: v });
    }
    return out;
  }
  if (period === 'H1') {
    const v = getOneH(1);
    return v === null ? [] : [{ label: '1H', val: v }];
  }
  if (period === 'H2') {
    const v = getOneH(2);
    return v === null ? [] : [{ label: '2H', val: v }];
  }
  if (period === 'ANY_H') {
    const out = [];
    for (const h of [1, 2]) {
      const v = getOneH(h);
      if (v !== null) out.push({ label: `${h}H`, val: v });
    }
    return out;
  }
  return [];
}

function getGameMetricCandidates(g, metricId, side, period) {
  if (metricId === 'pts') {
    return getGamePeriodScore(g, side, period);
  }
  const totals = side === 'against' ? g.oppTotals : g.targetTotals;
  const oppTotals = g.oppTotals;
  const special = side === 'against' ? g.oppSpecial : g.targetSpecial;

  if (side === 'margin') {
    const tVal = g.targetTotals?.[metricId];
    const oVal = oppTotals?.[metricId];
    if (tVal === undefined || oVal === undefined) return [];
    return [{ label: 'Game', val: Number(tVal || 0) - Number(oVal || 0) }];
  }

  if (metricId === 'fgPct') {
    const v = pctValue(totals?.fgm, totals?.fga, 1);
    return v === null ? [] : [{ label: 'Game', val: v }];
  }
  if (metricId === 'fg3Pct') {
    const v = pctValue(totals?.fgm3, totals?.fga3, 1);
    return v === null ? [] : [{ label: 'Game', val: v }];
  }
  if (metricId === 'ftPct') {
    const v = pctValue(totals?.ftm, totals?.fta, 1);
    return v === null ? [] : [{ label: 'Game', val: v }];
  }
  if (metricId.startsWith('pts') || metricId === 'largeLead') {
    const v = special?.[metricId];
    if (v === undefined || v === null) return [];
    return [{ label: 'Game', val: Number(v || 0) }];
  }
  const v = totals?.[metricId];
  if (v === undefined || v === null) return [];
  return [{ label: 'Game', val: Number(v || 0) }];
}

function formatMetricVal(val, metricMeta, side) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (metricMeta?.isPct) return fmtPctFromRatio(val);
  if (side === 'margin' && val > 0) return `+${val}`;
  return String(val);
}

function buildAlerts(liveEntry, historicalPlayerGames, historicalGames, currentSeason) {
  if (!liveEntry?.game) return { alerts: [], boxPlayers: [], doubleDoubles: [], nearDD: [] };
  const liveGame = liveEntry.game;
  const liveGameId = liveGame.gameId;
  const liveSeason = liveGame.season || currentSeason;

  // Exclude the live game itself so re-polling after commit never double-counts
  const basePG = historicalPlayerGames.filter(
    (pg) => !pg.isTeam && pg.gameId !== liveGameId && pg.isTargetTeam !== false
  );
  const baseGames = historicalGames.filter((g) => g.gameId !== liveGameId);
  const seasonGames = baseGames.filter((g) => (g.season || currentSeason) === liveSeason);

  // Build program single-game record highs
  const recordHighs = {};
  for (const s of STAT_META) {
    let maxVal = 0;
    let holder = '';
    for (const pg of basePG) {
      const v = Number(pg[s.key] || 0);
      if (v > maxVal) {
        maxVal = v;
        holder = pg.name || pg.playerKey;
      }
    }
    recordHighs[s.key] = { value: maxVal, holder };
  }

  // Build per-player baselines (season highs, career highs, career totals)
  const baselines = new Map();
  for (const pg of basePG) {
    const pk = pg.playerKey;
    if (!pk) continue;
    if (!baselines.has(pk)) {
      baselines.set(pk, {
        seasonHigh: { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0 },
        careerHigh: { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0 },
        careerTotals: { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0, gp: 0 },
      });
    }
    const b = baselines.get(pk);
    if ((pg.gp || 0) > 0) b.careerTotals.gp += 1;
    for (const s of STAT_META) {
      const val = Number(pg[s.key] || 0);
      b.careerTotals[s.key] += val;
      if (val > b.careerHigh[s.key]) b.careerHigh[s.key] = val;
      if ((pg.season || currentSeason) === liveSeason) {
        if (val > b.seasonHigh[s.key]) b.seasonHigh[s.key] = val;
      }
    }
  }

  const alerts = [];
  const doubleDoubles = [];
  const nearDD = [];
  const boxPlayers = (liveEntry.targetPlayers || [])
    .filter((p) => !p.isTeam)
    .sort((a, b) => (b.pts || 0) - (a.pts || 0) || (b.min || 0) - (a.min || 0));

  for (const p of boxPlayers) {
    if ((p.gp || 0) === 0 && (p.min || 0) === 0 && (p.pts || 0) === 0) continue;
    const base = baselines.get(p.playerKey) || {
      seasonHigh: { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0 },
      careerHigh: { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0 },
      careerTotals: { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0, gp: 0 },
    };

    // Double-double / near double-double check
    const ddCats = [
      { label: 'PTS', val: Number(p.pts || 0) },
      { label: 'REB', val: Number(p.treb || 0) },
      { label: 'AST', val: Number(p.ast || 0) },
      { label: 'STL', val: Number(p.stl || 0) },
      { label: 'BLK', val: Number(p.blk || 0) },
    ];
    const hit10 = ddCats.filter((c) => c.val >= 10);
    if (hit10.length >= 2) {
      const label = hit10.length >= 3 ? 'TRIPLE-DOUBLE' : 'DOUBLE-DOUBLE';
      doubleDoubles.push(p.name);
      alerts.push({
        id: `dd_${p.playerKey}_${hit10.length}`,
        category: 'storyline',
        scope: 'player',
        severity: hit10.length >= 3 ? 'record' : 'high',
        player: p.name,
        uni: p.uni,
        badge: label,
        headline: `${p.name} has a ${label.toLowerCase()}`,
        detail: hit10.map((c) => `${c.val} ${c.label}`).join(' / '),
        analystNote: `Shooting ${p.fgm}-${p.fga} FG (${fmtPct3(p.fgm, p.fga)}), ${p.ftm}-${p.fta} FT (${fmtPct3(p.ftm, p.fta)}) in ${p.min} min.`,
      });
    } else if (hit10.length === 1 && ddCats.some((c) => c.val >= 7 && c.val < 10)) {
      const close = ddCats.find((c) => c.val >= 7 && c.val < 10);
      nearDD.push(p.name);
      alerts.push({
        id: `neardd_${p.playerKey}_${close.label}`,
        category: 'watch',
        scope: 'player',
        severity: 'watch',
        player: p.name,
        uni: p.uni,
        badge: 'DD WATCH',
        headline: `${p.name} close to double-double`,
        detail: `${hit10[0].val} ${hit10[0].label}, ${close.val} ${close.label} (${10 - close.val} away)`,
        analystNote: `Currently ${p.min} min played.`,
      });
    }

    // Stat-by-stat checks: Record, Career High, Season High, Milestones
    for (const s of STAT_META) {
      const val = Number(p[s.key] || 0);
      if (val <= 0) continue;

      const prevCH = base.careerHigh[s.key] || 0;
      const prevSH = base.seasonHigh[s.key] || 0;
      const rec = recordHighs[s.key];

      if (baseGames.length >= 5 && rec.value > 0 && val >= rec.value) {
        alerts.push({
          id: `rec_${p.playerKey}_${s.key}`,
          category: 'record',
          scope: 'player',
          severity: 'record',
          player: p.name,
          uni: p.uni,
          badge: val > rec.value ? 'NEW DB HIGH' : 'TIED DB HIGH',
          headline: `${p.name}: ${val} ${s.name.toLowerCase()}`,
          detail:
            val > rec.value
              ? `Breaks prior database high of ${rec.value} (${rec.holder}).`
              : `Ties database high of ${rec.value} (${rec.holder}).`,
          analystNote: `Check pre-database historical record book before calling all-time program record.`,
        });
      } else if (base.careerTotals.gp > 0 && val > prevCH) {
        alerts.push({
          id: `ch_${p.playerKey}_${s.key}`,
          category: 'high',
          scope: 'player',
          severity: 'high',
          player: p.name,
          uni: p.uni,
          badge: 'CAREER HIGH',
          headline: `${p.name}: ${val} ${s.name.toLowerCase()} (CH)`,
          detail: `Surpasses previous career high of ${prevCH}.`,
          analystNote: `${p.fgm}-${p.fga} FG (${fmtPct3(p.fgm, p.fga)}), ${p.fgm3}-${p.fga3} 3P (${fmtPct3(p.fgm3, p.fga3)}).`,
        });
      } else if (base.careerTotals.gp > 0 && prevCH >= 5 && val === prevCH) {
        alerts.push({
          id: `chtie_${p.playerKey}_${s.key}`,
          category: 'high',
          scope: 'player',
          severity: 'tie',
          player: p.name,
          uni: p.uni,
          badge: 'TIED CH',
          headline: `${p.name} ties career high (${val} ${s.label})`,
          detail: `1 ${s.label} away from a new career high.`,
          analystNote: `Previous best was ${prevCH} ${s.name.toLowerCase()}.`,
        });
      } else if (prevSH > 0 && val > prevSH && prevSH !== prevCH) {
        alerts.push({
          id: `sh_${p.playerKey}_${s.key}`,
          category: 'high',
          scope: 'player',
          severity: 'season',
          player: p.name,
          uni: p.uni,
          badge: 'SEASON HIGH',
          headline: `${p.name}: ${val} ${s.name.toLowerCase()} (SH)`,
          detail: `Passes prior season high of ${prevSH}.`,
          analystNote: `Career high is ${prevCH}.`,
        });
      } else if (prevCH >= 8 && prevCH - val > 0 && prevCH - val <= s.watchWithin) {
        alerts.push({
          id: `chwatch_${p.playerKey}_${s.key}`,
          category: 'watch',
          scope: 'player',
          severity: 'watch',
          player: p.name,
          uni: p.uni,
          badge: 'CH WATCH',
          headline: `${p.name} ${prevCH - val} from career high`,
          detail: `${val} ${s.label} tonight (CH: ${prevCH}).`,
          analystNote: `Season high is ${prevSH}.`,
        });
      }

      // Career milestones
      const preTotal = base.careerTotals[s.key] || 0;
      const liveTotal = preTotal + val;
      for (const m of MILESTONE_STEPS[s.key] || []) {
        if (preTotal < m && liveTotal >= m) {
          alerts.push({
            id: `mile_${p.playerKey}_${s.key}_${m}`,
            category: 'milestone',
            scope: 'player',
            severity: 'record',
            player: p.name,
            uni: p.uni,
            badge: `${m} ${s.label}`,
            headline: `${p.name} reached ${m} career ${s.name.toLowerCase()}!`,
            detail: `Entered game with ${preTotal}; now at ${liveTotal}.`,
            analystNote: `Passed ${m} in ${base.careerTotals.gp + 1} tracked games.`,
          });
        } else if (preTotal < m && m - liveTotal > 0 && m - liveTotal <= (s.key === 'pts' ? 10 : 5)) {
          alerts.push({
            id: `milewatch_${p.playerKey}_${s.key}_${m}`,
            category: 'watch',
            scope: 'player',
            severity: 'watch',
            player: p.name,
            uni: p.uni,
            badge: 'MILESTONE WATCH',
            headline: `${p.name} is ${m - liveTotal} from ${m} career ${s.label}`,
            detail: `Entered with ${preTotal}; live total ${liveTotal}.`,
            analystNote: `${base.careerTotals.gp + 1} tracked career games.`,
          });
        }
      }
    }
  }

  // Team storylines: double-figure scorers
  const doubleFigCount = boxPlayers.filter((p) => (p.pts || 0) >= 10).length;
  if (doubleFigCount >= 4) {
    alerts.push({
      id: `team_df_${doubleFigCount}`,
      category: 'storyline',
      scope: 'team',
      severity: 'season',
      player: liveGame.targetTeamName || 'Gettysburg',
      uni: 'GC',
      badge: `${doubleFigCount} IN DOUBLE FIGS`,
      headline: `${doubleFigCount} Bullets in double figures`,
      detail: boxPlayers
        .filter((p) => (p.pts || 0) >= 10)
        .map((p) => `${p.lastName || p.name} (${p.pts})`)
        .join(', '),
      analystNote: `Balanced attack with ${liveGame.targetSpecial?.ptsBench || 0} bench points.`,
    });
  }

  // Team checks: season & DB highs
  const findBest = (list, getter) => {
    let bestVal = null;
    let bestGame = null;
    for (const gg of list) {
      const v = getter(gg);
      if (v === null || v === undefined || Number.isNaN(v)) continue;
      if (bestVal === null || v > bestVal) {
        bestVal = v;
        bestGame = gg;
      }
    }
    return { val: bestVal, game: bestGame };
  };

  const findLow = (list, getter) => {
    let lowVal = null;
    let lowGame = null;
    for (const gg of list) {
      const v = getter(gg);
      if (v === null || v === undefined || Number.isNaN(v)) continue;
      if (lowVal === null || v < lowVal) {
        lowVal = v;
        lowGame = gg;
      }
    }
    return { val: lowVal, game: lowGame };
  };

  const formatRef = (refGame) =>
    refGame ? `${refGame.displayDate} ${formatOpponentLabel(refGame.opponent, refGame.locationType)}` : '';

  if (baseGames.length >= 2) {
    for (const chk of TEAM_HIGH_CHECKS) {
      const cur = Number(chk.get(liveGame) || 0);
      if (cur <= 0) continue;
      const dbBest = findBest(baseGames, chk.get);
      const snBest = findBest(seasonGames, chk.get);

      if (baseGames.length >= 5 && dbBest.val !== null && dbBest.val > 0 && cur > dbBest.val) {
        alerts.push({
          id: `team_dbhigh_${chk.key}`,
          category: 'team',
          scope: 'team',
          severity: 'record',
          player: 'TEAM',
          uni: 'GC',
          badge: `TEAM DB HIGH • ${chk.label}`,
          headline: `Team high in database: ${cur} ${chk.name}`,
          detail: `Breaks prior DB high of ${dbBest.val} (${formatRef(dbBest.game)}).`,
          analystNote: `Verify against pre-database program record book if calling all-time mark.`,
        });
      } else if (baseGames.length >= 5 && dbBest.val !== null && dbBest.val > 0 && cur === dbBest.val) {
        alerts.push({
          id: `team_dbtie_${chk.key}`,
          category: 'team',
          scope: 'team',
          severity: 'tie',
          player: 'TEAM',
          uni: 'GC',
          badge: `TIED TEAM DB • ${chk.label}`,
          headline: `Ties database high: ${cur} ${chk.name}`,
          detail: `Matches ${dbBest.val} (${formatRef(dbBest.game)}).`,
          analystNote: `1 more sets a new database team high.`,
        });
      } else if (seasonGames.length >= 2 && snBest.val !== null && snBest.val > 0 && cur > snBest.val) {
        alerts.push({
          id: `team_snhigh_${chk.key}`,
          category: 'team',
          scope: 'team',
          severity: 'season',
          player: 'TEAM',
          uni: 'GC',
          badge: `TEAM SH • ${chk.label}`,
          headline: `Season-high ${chk.name}: ${cur}`,
          detail: `Passes prior ${liveSeason} high of ${snBest.val} (${formatRef(snBest.game)}).`,
          analystNote: dbBest.val ? `Database high is ${dbBest.val} (${formatRef(dbBest.game)}).` : '',
        });
      } else if (seasonGames.length >= 2 && snBest.val !== null && snBest.val >= 10 && cur === snBest.val) {
        alerts.push({
          id: `team_sntie_${chk.key}`,
          category: 'team',
          scope: 'team',
          severity: 'tie',
          player: 'TEAM',
          uni: 'GC',
          badge: `TIED TEAM SH • ${chk.label}`,
          headline: `Ties season-high ${chk.name}: ${cur}`,
          detail: `Matches ${snBest.val} (${formatRef(snBest.game)}).`,
          analystNote: dbBest.val ? `Database high is ${dbBest.val}.` : '',
        });
      }
    }

    // Team scoring margin & complete-game low checks (avoid false "0 allowed" mid-game)
    if (liveGame.isComplete) {
      const curMargin = Number(liveGame.targetScore || 0) - Number(liveGame.oppScore || 0);
      const dbBestMargin = findBest(baseGames, (gg) => Number(gg.targetScore || 0) - Number(gg.oppScore || 0));
      const snBestMargin = findBest(seasonGames, (gg) => Number(gg.targetScore || 0) - Number(gg.oppScore || 0));
      if (curMargin > 0) {
        if (baseGames.length >= 5 && dbBestMargin.val !== null && curMargin > dbBestMargin.val) {
          alerts.push({
            id: 'team_dbhigh_margin',
            category: 'team',
            scope: 'team',
            severity: 'record',
            player: 'TEAM',
            uni: 'GC',
            badge: 'TEAM DB HIGH • MARGIN',
            headline: `Largest win margin in DB: +${curMargin}`,
            detail: `Breaks prior DB mark of +${dbBestMargin.val} (${formatRef(dbBestMargin.game)}).`,
            analystNote: `Final score: ${liveGame.targetScore}-${liveGame.oppScore}.`,
          });
        } else if (seasonGames.length >= 2 && snBestMargin.val !== null && curMargin > snBestMargin.val) {
          alerts.push({
            id: 'team_snhigh_margin',
            category: 'team',
            scope: 'team',
            severity: 'season',
            player: 'TEAM',
            uni: 'GC',
            badge: 'TEAM SH • MARGIN',
            headline: `Largest win margin of ${liveSeason}: +${curMargin}`,
            detail: `Passes prior season best of +${snBestMargin.val} (${formatRef(snBestMargin.game)}).`,
            analystNote: dbBestMargin.val !== null ? `Database best is +${dbBestMargin.val}.` : '',
          });
        }
      }

      for (const chk of TEAM_LOW_COMPLETE_CHECKS) {
        const cur = chk.get(liveGame);
        if (cur === null || cur === undefined || Number.isNaN(cur)) continue;
        const dbLow = findLow(baseGames, chk.get);
        const snLow = findLow(seasonGames, chk.get);
        const fmtV = (v) => (chk.isPct ? fmtPctFromRatio(v) : String(v));

        if (baseGames.length >= 5 && dbLow.val !== null && cur < dbLow.val) {
          alerts.push({
            id: `team_dblow_${chk.key}`,
            category: 'team',
            scope: 'team',
            severity: 'record',
            player: 'TEAM',
            uni: 'GC',
            badge: `TEAM DB LOW • ${chk.label}`,
            headline: `Fewest/lowest ${chk.name} in DB: ${fmtV(cur)}`,
            detail: `Betters prior DB low of ${fmtV(dbLow.val)} (${formatRef(dbLow.game)}).`,
            analystNote: `Complete game only check.`,
          });
        } else if (seasonGames.length >= 2 && snLow.val !== null && cur < snLow.val) {
          alerts.push({
            id: `team_snlow_${chk.key}`,
            category: 'team',
            scope: 'team',
            severity: 'season',
            player: 'TEAM',
            uni: 'GC',
            badge: `TEAM LOW • ${chk.label}`,
            headline: `Season-low ${chk.name}: ${fmtV(cur)}`,
            detail: `Betters prior ${liveSeason} low of ${fmtV(snLow.val)} (${formatRef(snLow.game)}).`,
            analystNote: dbLow.val !== null ? `Database low is ${fmtV(dbLow.val)}.` : '',
          });
        }
      }
    }

    // Team FG% / 3P% / FT% highs (with live attempt floors so 1-1 doesn't trigger)
    const pctChecks = [
      { key: 'fgPct', label: 'FG%', name: 'field-goal %', minAtt: 25, get: (gg) => pctValue(gg.targetTotals?.fgm, gg.targetTotals?.fga, 25) },
      { key: 'fg3Pct', label: '3P%', name: '3-point %', minAtt: 10, get: (gg) => pctValue(gg.targetTotals?.fgm3, gg.targetTotals?.fga3, 10) },
      { key: 'ftPct', label: 'FT%', name: 'free-throw %', minAtt: 10, get: (gg) => pctValue(gg.targetTotals?.ftm, gg.targetTotals?.fta, 10) },
    ];
    for (const chk of pctChecks) {
      const cur = chk.get(liveGame);
      if (cur === null) continue;
      const dbBest = findBest(baseGames, chk.get);
      const snBest = findBest(seasonGames, chk.get);
      if (baseGames.length >= 5 && dbBest.val !== null && cur > dbBest.val) {
        alerts.push({
          id: `team_dbhigh_${chk.key}`,
          category: 'team',
          scope: 'team',
          severity: 'record',
          player: 'TEAM',
          uni: 'GC',
          badge: `TEAM DB HIGH • ${chk.label}`,
          headline: `Best ${chk.name} in DB: ${fmtPctFromRatio(cur)}`,
          detail: `Breaks prior DB mark of ${fmtPctFromRatio(dbBest.val)} (${formatRef(dbBest.game)}).`,
          analystNote: `Minimum ${chk.minAtt} attempts.`,
        });
      } else if (seasonGames.length >= 2 && snBest.val !== null && cur > snBest.val) {
        alerts.push({
          id: `team_snhigh_${chk.key}`,
          category: 'team',
          scope: 'team',
          severity: 'season',
          player: 'TEAM',
          uni: 'GC',
          badge: `TEAM SH • ${chk.label}`,
          headline: `Season-high ${chk.name}: ${fmtPctFromRatio(cur)}`,
          detail: `Passes prior ${liveSeason} mark of ${fmtPctFromRatio(snBest.val)} (${formatRef(snBest.game)}).`,
          analystNote: `Minimum ${chk.minAtt} attempts.`,
        });
      }
    }
  }

  const order = { record: 0, high: 1, tie: 2, season: 3, watch: 4 };
  alerts.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));

  return { alerts, boxPlayers, doubleDoubles, nearDD };
}

const SEVERITY_STYLES = {
  record: 'bg-rose-600 text-white',
  high: 'bg-[#083344] text-[#22d3ee]',
  tie: 'bg-cyan-700 text-white',
  season: 'bg-emerald-700 text-white',
  watch: 'bg-amber-100 text-amber-900 border border-amber-300',
};

export default function PillarLiveCheck({
  games = [],
  playerGames = [],
  defaultTargetTeamId = 'GC',
  currentSeason = '2026-27',
  onCommitGame,
}) {
  const [subTab, setSubTab] = useState('live'); // 'live' | 'best-since'
  const [alertFilter, setAlertFilter] = useState('all'); // 'all' | 'team' | 'player'

  // Live feed state
  const [feedUrl, setFeedUrl] = useState(DEFAULT_SIDEARM_XML_URL);
  const [pollSeconds, setPollSeconds] = useState(0); // 0 = Off
  const [mode, setMode] = useState('pbp'); // 'pbp' | 'analyst'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [targetSide, setTargetSide] = useState('AUTO'); // 'AUTO' | 'H' | 'V'
  const [rawXml, setRawXml] = useState('');
  const [rawFileName, setRawFileName] = useState('live.xml');
  const [liveEntry, setLiveEntry] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [pinnedIds, setPinnedIds] = useState([]);
  const [retractedAlerts, setRetractedAlerts] = useState([]);
  const prevAlertMapRef = useRef(new Map());
  const fileInputRef = useRef(null);

  // Best Since... state
  const [bsSide, setBsSide] = useState('for'); // 'for' | 'against' | 'margin'
  const [bsMetric, setBsMetric] = useState('pts');
  const [bsPeriod, setBsPeriod] = useState('GAME'); // 'GAME' | 'ANY_Q' | 'Q1'..'Q4' | 'ANY_H' | 'H1' | 'H2'
  const [bsDirection, setBsDirection] = useState('most'); // 'most' | 'fewest'
  const [bsTarget, setBsTarget] = useState('');
  const [bsLocFilter, setBsLocFilter] = useState('ALL'); // 'ALL' | 'H' | 'A' | 'N'
  const [bsConfOnly, setBsConfOnly] = useState(false);
  const [bsOppFilter, setBsOppFilter] = useState('');
  const [bsExcludeLive, setBsExcludeLive] = useState(true);
  const [copiedNote, setCopiedNote] = useState(false);

  const { alerts, boxPlayers } = useMemo(
    () => buildAlerts(liveEntry, playerGames, games, currentSeason),
    [liveEntry, playerGames, games, currentSeason]
  );

  // Track alert retractions across live refreshes (stat corrections)
  useEffect(() => {
    const prev = prevAlertMapRef.current;
    const nextMap = new Map(alerts.map((a) => [a.id, a]));
    if (prev.size > 0 && alerts.length >= 0) {
      const disappeared = [];
      for (const [id, oldAlert] of prev.entries()) {
        if (!nextMap.has(id) && oldAlert.severity !== 'watch') {
          disappeared.push({ ...oldAlert, retractedAt: new Date().toLocaleTimeString() });
        }
      }
      if (disappeared.length > 0) {
        setRetractedAlerts((r) => [...disappeared, ...r].slice(0, 6));
      }
    }
    prevAlertMapRef.current = nextMap;
  }, [alerts]);

  // Tick for stale-feed warning
  useEffect(() => {
    if (!pollSeconds) return;
    const t = setInterval(() => setNowTick(Date.now()), 5000);
    return () => clearInterval(t);
  }, [pollSeconds]);

  async function fetchLiveXml(urlOverride) {
    const targetUrl = (urlOverride || feedUrl || '').trim();
    if (!targetUrl) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/live-stats?url=${encodeURIComponent(targetUrl)}`, {
        cache: 'no-store',
      });
      const payload = await res.json();
      if (!res.ok || !payload.xml) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }
      const fname = targetUrl.split('/').pop() || 'live.xml';
      setRawXml(payload.xml);
      setRawFileName(fname);
      const parsed = parseBasketballXml(payload.xml, {
        targetTeamId: defaultTargetTeamId,
        targetSide,
        fileName: fname,
      });
      setLiveEntry(parsed);
      setLastUpdated(Date.now());
    } catch (err) {
      setError(
        `${err?.message || 'Unable to load live XML.'} (If running locally without Vercel dev, use "Upload XML".)`
      );
    } finally {
      setLoading(false);
    }
  }

  // Polling timer
  useEffect(() => {
    if (!pollSeconds) return;
    const timer = setInterval(() => {
      fetchLiveXml();
    }, pollSeconds * 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollSeconds, feedUrl, targetSide]);

  function handleLocalXml(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const xmlStr = String(reader.result || '');
        setRawXml(xmlStr);
        setRawFileName(file.name);
        const parsed = parseBasketballXml(xmlStr, {
          targetTeamId: defaultTargetTeamId,
          targetSide,
          fileName: file.name,
        });
        setLiveEntry(parsed);
        setLastUpdated(Date.now());
        setError('');
      } catch (err) {
        setError(err?.message || 'Failed to parse uploaded XML');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleChangeSide(nextSide) {
    setTargetSide(nextSide);
    if (!rawXml) return;
    try {
      const parsed = parseBasketballXml(rawXml, {
        targetTeamId: defaultTargetTeamId,
        targetSide: nextSide,
        fileName: rawFileName || 'live.xml',
      });
      setLiveEntry(parsed);
      setError('');
    } catch (err) {
      setError(err?.message || 'Unable to re-parse XML with selected team side.');
    }
  }

  function togglePin(id) {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
    );
  }

  const orderedAlerts = useMemo(() => {
    const filtered =
      alertFilter === 'all' ? alerts : alerts.filter((a) => a.scope === alertFilter);
    const pinned = filtered.filter((a) => pinnedIds.includes(a.id));
    const unpinned = filtered.filter((a) => !pinnedIds.includes(a.id));
    return [...pinned, ...unpinned];
  }, [alerts, pinnedIds, alertFilter]);

  const teamAlertCount = useMemo(() => alerts.filter((a) => a.scope === 'team').length, [alerts]);
  const playerAlertCount = useMemo(() => alerts.filter((a) => a.scope === 'player').length, [alerts]);

  const staleSeconds = lastUpdated ? Math.floor((nowTick - lastUpdated) / 1000) : 0;
  const isStale = pollSeconds > 0 && lastUpdated && staleSeconds > Math.max(90, pollSeconds * 3);

  const g = liveEntry?.game;
  const qCount = g ? Math.max(4, g.targetLinescore?.quarters?.length || 4) : 4;
  const otCount = g ? g.otCount || 0 : 0;

  // Best Since... derived metadata & query
  const activeMetricMeta = useMemo(
    () => BEST_SINCE_METRICS.find((m) => m.id === bsMetric) || BEST_SINCE_METRICS[0],
    [bsMetric]
  );

  const availableMetrics = useMemo(
    () =>
      bsSide === 'margin'
        ? BEST_SINCE_METRICS.filter((m) => m.supportsMargin)
        : BEST_SINCE_METRICS,
    [bsSide]
  );

  useEffect(() => {
    if (bsSide === 'margin' && !activeMetricMeta.supportsMargin) {
      setBsMetric('pts');
    }
  }, [bsSide, activeMetricMeta.supportsMargin]);

  useEffect(() => {
    if (!activeMetricMeta.supportsPeriods && bsPeriod !== 'GAME') {
      setBsPeriod('GAME');
    }
  }, [activeMetricMeta.supportsPeriods, bsPeriod]);

  function fillTargetFromLive(overrideMetric, overrideSide, overridePeriod) {
    if (!g) return;
    const mId = overrideMetric || bsMetric;
    const s = overrideSide || bsSide;
    const p = overridePeriod || bsPeriod;
    const meta = BEST_SINCE_METRICS.find((m) => m.id === mId) || BEST_SINCE_METRICS[0];
    const cands = getGameMetricCandidates(g, mId, s, p);
    if (cands.length === 0) return;
    const chosen =
      bsDirection === 'fewest'
        ? cands.reduce((a, b) => (b.val < a.val ? b : a))
        : cands.reduce((a, b) => (b.val > a.val ? b : a));
    if (meta.isPct) {
      setBsTarget((chosen.val * 100).toFixed(1));
    } else {
      setBsTarget(String(chosen.val));
    }
    if (overrideMetric) setBsMetric(overrideMetric);
    if (overrideSide) setBsSide(overrideSide);
    if (overridePeriod) setBsPeriod(overridePeriod);
  }

  const bestSinceResult = useMemo(() => {
    const rawTrim = String(bsTarget ?? '').trim();
    const hasThreshold = rawTrim !== '';
    const parsedNum = hasThreshold
      ? activeMetricMeta.isPct
        ? parsePctThreshold(rawTrim)
        : Number(rawTrim)
      : null;

    if (hasThreshold && (parsedNum === null || Number.isNaN(parsedNum))) {
      return { error: 'Enter a valid numeric threshold.', matches: [], totalChecked: 0, threshold: null };
    }

    const oppNeedle = bsOppFilter.trim().toLowerCase();
    const sorted = [...games]
      .filter((gg) => {
        if (bsExcludeLive && g?.gameId && gg.gameId === g.gameId) return false;
        if (bsLocFilter !== 'ALL' && gg.locationType !== bsLocFilter) return false;
        if (bsConfOnly && !gg.isConference) return false;
        if (oppNeedle && !String(gg.opponent || '').toLowerCase().includes(oppNeedle)) return false;
        return true;
      })
      .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));

    const matches = [];
    for (const gg of sorted) {
      const cands = getGameMetricCandidates(gg, bsMetric, bsSide, bsPeriod);
      if (cands.length === 0) continue;

      if (!hasThreshold) {
        const bestCand =
          bsDirection === 'fewest'
            ? cands.reduce((a, b) => (b.val < a.val ? b : a))
            : cands.reduce((a, b) => (b.val > a.val ? b : a));
        matches.push({ game: gg, periodLabel: bestCand.label, val: bestCand.val });
      } else {
        const qualifying = cands.filter((c) =>
          bsDirection === 'fewest' ? c.val <= parsedNum : c.val >= parsedNum
        );
        if (qualifying.length > 0) {
          // Pick the best qualifying period in that game
          const bestCand =
            bsDirection === 'fewest'
              ? qualifying.reduce((a, b) => (b.val < a.val ? b : a))
              : qualifying.reduce((a, b) => (b.val > a.val ? b : a));
          const gamesAgo = sorted.indexOf(gg) + 1;
          matches.push({ game: gg, periodLabel: bestCand.label, val: bestCand.val, gamesAgo });
        }
      }
    }

    if (!hasThreshold) {
      matches.sort((a, b) => (bsDirection === 'fewest' ? a.val - b.val : b.val - a.val));
    }

    const earliestGame = sorted.length > 0 ? sorted[sorted.length - 1] : null;
    const mostRecentMatch = hasThreshold ? matches[0] || null : matches[0] || null;

    const sideLabel =
      bsSide === 'for' ? 'Gettysburg' : bsSide === 'against' ? 'opponent' : 'margin';
    const dirLabel =
      bsSide === 'margin'
        ? bsDirection === 'fewest'
          ? 'Worst margin'
          : 'Largest margin'
        : bsDirection === 'fewest'
          ? 'Fewest'
          : 'Most';
    const periodPhrase =
      bsPeriod === 'GAME'
        ? 'in a game'
        : bsPeriod === 'ANY_Q'
          ? 'in a quarter'
          : bsPeriod === 'ANY_H'
            ? 'in a half'
            : `in ${bsPeriod}`;

    let broadcastNote = '';
    if (mostRecentMatch && hasThreshold) {
      const m = mostRecentMatch;
      const oppStr = formatOpponentLabel(m.game.opponent, m.game.locationType);
      const valStr = formatMetricVal(m.val, activeMetricMeta, bsSide);
      const hitPeriod = bsPeriod.startsWith('ANY_') ? ` (${m.periodLabel})` : '';
      broadcastNote = `${dirLabel} ${activeMetricMeta.short} (${sideLabel}) ${periodPhrase} since ${valStr}${hitPeriod} on ${m.game.displayDate} ${oppStr} (${m.game.result}, ${m.game.targetScore}-${m.game.oppScore}).`;
    } else if (hasThreshold) {
      const threshStr = formatMetricVal(parsedNum, activeMetricMeta, bsSide);
      broadcastNote = `${threshStr} ${activeMetricMeta.short} (${sideLabel}) ${periodPhrase}: no prior match in database${earliestGame ? ` (since ${earliestGame.displayDate})` : ''}.`;
    }

    return {
      error: '',
      hasThreshold,
      threshold: parsedNum,
      matches,
      mostRecentMatch,
      earliestGame,
      totalChecked: sorted.length,
      broadcastNote,
    };
  }, [
    games,
    bsTarget,
    bsMetric,
    bsSide,
    bsPeriod,
    bsDirection,
    bsLocFilter,
    bsConfOnly,
    bsOppFilter,
    bsExcludeLive,
    g?.gameId,
    activeMetricMeta,
  ]);

  function copyBroadcastNote() {
    if (!bestSinceResult.broadcastNote) return;
    navigator.clipboard?.writeText(bestSinceResult.broadcastNote);
    setCopiedNote(true);
    setTimeout(() => setCopiedNote(false), 1800);
  }

  return (
    <div className="space-y-5">
      {/* PILLAR 3 HEADER & SUB-TABS */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Radio
            className={`h-4 w-4 ${pollSeconds > 0 ? 'text-rose-600 animate-pulse' : 'text-[#083344]'}`}
          />
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#083344]">
            Live Game Check &amp; Broadcaster Board
          </h2>
          {isStale && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
              <AlertTriangle className="h-3 w-3" />
              Stale Feed ({staleSeconds}s)
            </span>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubTab('live')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 cursor-pointer transition ${
              subTab === 'live'
                ? 'bg-[#083344] text-[#22d3ee]'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Live Game Check
          </button>
          <button
            type="button"
            onClick={() => setSubTab('best-since')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 cursor-pointer transition ${
              subTab === 'best-since'
                ? 'bg-[#083344] text-[#22d3ee]'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Best Since...
          </button>
        </div>
      </div>

      {/* FEED CONTROL BAR (shown on Live tab; compact status on Best Since if loaded) */}
      {subTab === 'live' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-semibold text-slate-600">
              Poll SIDEARM/Genius XML or upload a snapshot to check player &amp; team highs live.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setMode('pbp')}
                  className={`px-3 py-1.5 cursor-pointer transition ${
                    mode === 'pbp' ? 'bg-[#083344] text-[#22d3ee]' : 'bg-white text-slate-700'
                  }`}
                >
                  Play-by-Play
                </button>
                <button
                  type="button"
                  onClick={() => setMode('analyst')}
                  className={`px-3 py-1.5 cursor-pointer transition ${
                    mode === 'analyst' ? 'bg-[#083344] text-[#22d3ee]' : 'bg-white text-slate-700'
                  }`}
                >
                  Analyst
                </button>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload XML
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xml,text/xml,application/xml"
                className="hidden"
                onChange={handleLocalXml}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              placeholder="https://sidearmstats.com/gettysburg/wbball/1.xml"
              className="flex-1 min-w-[260px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />

            <div
              className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-xs font-bold shrink-0"
              title="Choose which team side to track (Auto matches Gettysburg by ID, name, or NCAA code)"
            >
              {[
                { id: 'AUTO', label: 'Auto' },
                { id: 'H', label: 'Home (H)' },
                { id: 'V', label: 'Visitor (V)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleChangeSide(opt.id)}
                  className={`px-2.5 py-1.5 cursor-pointer transition ${
                    targetSide === opt.id
                      ? 'bg-[#083344] text-[#22d3ee]'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={pollSeconds}
              onChange={(e) => setPollSeconds(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold bg-slate-50 text-slate-800"
            >
              <option value={0}>Auto-Poll: Off</option>
              <option value={15}>Every 15s</option>
              <option value={30}>Every 30s</option>
              <option value={60}>Every 60s</option>
            </select>

            <button
              type="button"
              onClick={() => fetchLiveXml()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#083344] hover:bg-[#0e4f68] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#22d3ee] ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Pulling...' : 'Pull Live Feed'}
            </button>

            {liveEntry && onCommitGame && (
              <button
                type="button"
                onClick={() => onCommitGame([liveEntry])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Save to DB
              </button>
            )}
          </div>

          {lastUpdated && (
            <div className="text-[11px] text-slate-500">
              Last pulled: <strong>{new Date(lastUpdated).toLocaleTimeString()}</strong>
              {g?.sourceFormat ? ` • ${g.sourceFormat}` : ''}
              {g?.targetSide ? ` • Tracking: ${g.targetTeamName} (${g.targetSide === 'V' ? 'Visitor' : 'Home'})` : ''}
              {g && !g.targetMatch
                ? ' • Auto-match did not find target team, showing Home (switch to V if needed)'
                : g?.targetMatchMethod && g.targetMatchMethod !== 'id'
                  ? ` • matched via ${g.targetMatchMethod}`
                  : ''}
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}
        </div>
      )}

      {/* LIVE SCOREBUG (visible on Live tab when loaded) */}
      {subTab === 'live' && g && (
        <div className="rounded-xl bg-[#083344] text-white border border-[#22d3ee]/30 shadow-lg overflow-hidden">
          <div className="px-4 py-2 bg-black/25 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#22d3ee]">
              {g.isComplete ? 'FINAL' : 'LIVE / IN PROGRESS'} &bull; {g.displayDate} &bull;{' '}
              {g.locationType === 'N' ? 'Neutral' : g.locationType === 'A' ? 'Away' : 'Home'}
            </span>
            <span className="text-cyan-200/80">{g.location || g.schedNote || g.gameId}</span>
          </div>

          <div className="p-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase text-cyan-200/70 border-b border-white/10">
                  <th className="py-1.5 text-left">Team</th>
                  {Array.from({ length: qCount }).map((_, i) => (
                    <th key={i} className="py-1.5 px-2 text-center w-10">
                      Q{i + 1}
                    </th>
                  ))}
                  {Array.from({ length: otCount }).map((_, i) => (
                    <th key={`ot${i}`} className="py-1.5 px-2 text-center w-10">
                      {i === 0 ? 'OT' : `${i + 1}OT`}
                    </th>
                  ))}
                  <th className="py-1.5 pl-3 text-right w-14">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                <tr className="font-bold text-[#22d3ee]">
                  <td className="py-2 pr-4 whitespace-nowrap">
                    {g.targetTeamName}{' '}
                    <span className="text-xs font-normal text-cyan-200/70">
                      ({g.targetTeamRecord || g.locationType})
                    </span>
                  </td>
                  {Array.from({ length: qCount }).map((_, i) => (
                    <td key={i} className="py-2 px-2 text-center">
                      {g.targetLinescore?.quarters?.[i] ?? '—'}
                    </td>
                  ))}
                  {Array.from({ length: otCount }).map((_, i) => (
                    <td key={`tot${i}`} className="py-2 px-2 text-center">
                      {g.targetLinescore?.ot?.[i] ?? '—'}
                    </td>
                  ))}
                  <td className="py-2 pl-3 text-right text-xl font-black">{g.targetScore}</td>
                </tr>
                <tr className="text-white/90">
                  <td className="py-2 pr-4 whitespace-nowrap">
                    {g.opponent}{' '}
                    {g.opponentRecord && (
                      <span className="text-xs text-cyan-200/60">({g.opponentRecord})</span>
                    )}
                  </td>
                  {Array.from({ length: qCount }).map((_, i) => (
                    <td key={i} className="py-2 px-2 text-center">
                      {g.oppLinescore?.quarters?.[i] ?? '—'}
                    </td>
                  ))}
                  {Array.from({ length: otCount }).map((_, i) => (
                    <td key={`oot${i}`} className="py-2 px-2 text-center">
                      {g.oppLinescore?.ot?.[i] ?? '—'}
                    </td>
                  ))}
                  <td className="py-2 pl-3 text-right text-xl font-black">{g.oppScore}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 bg-black/20 border-t border-white/10 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-cyan-100/90 tabular-nums">
            <span>
              FG: <strong>{g.targetTotals.fgm}-{g.targetTotals.fga}</strong> (
              {fmtPct3(g.targetTotals.fgm, g.targetTotals.fga)})
            </span>
            <span>
              3P: <strong>{g.targetTotals.fgm3}-{g.targetTotals.fga3}</strong> (
              {fmtPct3(g.targetTotals.fgm3, g.targetTotals.fga3)})
            </span>
            <span>
              FT: <strong>{g.targetTotals.ftm}-{g.targetTotals.fta}</strong> (
              {fmtPct3(g.targetTotals.ftm, g.targetTotals.fta)})
            </span>
            <span>
              REB: <strong>{g.targetTotals.treb}</strong> (vs {g.oppTotals.treb})
            </span>
            <span>
              AST: <strong>{g.targetTotals.ast}</strong>
            </span>
            <span>
              TO: <strong>{g.targetTotals.to}</strong> (vs {g.oppTotals.to})
            </span>
            <span>
              Bench: <strong>{g.targetSpecial?.ptsBench || 0}</strong>
            </span>
            <span>
              Paint: <strong>{g.targetSpecial?.ptsPaint || 0}</strong>
            </span>
            <span>
              Off TO: <strong>{g.targetSpecial?.ptsTo || 0}</strong>
            </span>
          </div>
        </div>
      )}

      {/* LIVE TAB: EMPTY STATE */}
      {subTab === 'live' && !liveEntry && (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <Award className="h-8 w-8 mx-auto text-[#083344]/60" />
          <h3 className="text-sm font-bold text-slate-800">Ready for Live Game Check</h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Click <strong>Pull Live Feed</strong> to fetch{' '}
            <code className="bg-slate-100 px-1 rounded">
              sidearmstats.com/gettysburg/wbball/1.xml
            </code>{' '}
            or paste any road game Sidearm URL—Gettysburg is auto-matched whether home, away, or
            neutral.
          </p>
        </div>
      )}

      {/* LIVE TAB: ALERTS & BOX SCORE */}
      {subTab === 'live' && liveEntry && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ALERTS COLUMN */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#083344] flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4" />
                Live Alerts ({orderedAlerts.length})
              </h3>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded border border-slate-300 overflow-hidden text-[10px] font-bold">
                  {[
                    { id: 'all', label: `All (${alerts.length})` },
                    { id: 'team', label: `Team (${teamAlertCount})` },
                    { id: 'player', label: `Player (${playerAlertCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAlertFilter(f.id)}
                      className={`px-2 py-0.5 cursor-pointer ${
                        alertFilter === f.id
                          ? 'bg-[#083344] text-[#22d3ee]'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {pinnedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPinnedIds([])}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#083344] underline cursor-pointer"
                  >
                    Unpin ({pinnedIds.length})
                  </button>
                )}
              </div>
            </div>

            {orderedAlerts.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-5 text-xs text-slate-500 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                No active highs, milestones, or team marks for this filter yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {orderedAlerts.map((a) => {
                  const isPinned = pinnedIds.includes(a.id);
                  return (
                    <div
                      key={a.id}
                      className={`bg-white rounded-xl border p-3.5 shadow-sm transition ${
                        isPinned ? 'border-[#22d3ee] ring-1 ring-[#22d3ee]/40' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wide ${
                              SEVERITY_STYLES[a.severity] || SEVERITY_STYLES.watch
                            }`}
                          >
                            {a.badge}
                          </span>
                          {a.scope === 'team' && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200 uppercase">
                              Team
                            </span>
                          )}
                          {isPinned && (
                            <span className="text-[10px] font-bold text-[#083344]">PINNED</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePin(a.id)}
                          className="text-slate-400 hover:text-[#083344] cursor-pointer"
                          title={isPinned ? 'Unpin alert' : 'Pin alert on air'}
                        >
                          {isPinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-1.5">
                        {a.headline}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{a.detail}</div>
                      {mode === 'analyst' && a.analystNote && (
                        <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                          {a.analystNote}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {retractedAlerts.length > 0 && (
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Undo2 className="h-3 w-3" />
                  Auto-Retracted (Stat Corrections)
                </div>
                {retractedAlerts.map((r, i) => (
                  <div key={`${r.id}_${i}`} className="text-[11px] text-slate-500 line-through">
                    {r.headline}{' '}
                    <span className="no-underline text-slate-400">({r.retractedAt})</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* LIVE BOX SCORE TABLE */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#083344] mb-3">
              {g.targetTeamName} Live Box Score
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 px-2 text-left">Player</th>
                    <th className="py-2 px-1.5 text-center">MIN</th>
                    <th className="py-2 px-1.5 text-center">PTS</th>
                    <th className="py-2 px-1.5 text-center">FG</th>
                    <th className="py-2 px-1.5 text-center">3P</th>
                    <th className="py-2 px-1.5 text-center">FT</th>
                    <th className="py-2 px-1.5 text-center">REB</th>
                    <th className="py-2 px-1.5 text-center">AST</th>
                    <th className="py-2 px-1.5 text-center">STL</th>
                    <th className="py-2 px-1.5 text-center">BLK</th>
                    <th className="py-2 px-1.5 text-center">TO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {boxPlayers.map((p) => (
                    <tr key={p.id} className={p.gs ? 'font-semibold bg-cyan-50/30' : ''}>
                      <td className="py-2 px-2 whitespace-nowrap text-slate-900">
                        <span className="font-bold text-[#083344] mr-1">{p.uni}</span>
                        {p.name}
                        {p.gs ? (
                          <span className="ml-1 text-[9px] font-bold text-cyan-800">*</span>
                        ) : null}
                      </td>
                      <td className="py-2 px-1.5 text-center text-slate-600">{p.min}</td>
                      <td className="py-2 px-1.5 text-center font-extrabold text-[#083344]">
                        {p.pts}
                      </td>
                      <td className="py-2 px-1.5 text-center text-slate-700">
                        {p.fgm}-{p.fga}
                      </td>
                      <td className="py-2 px-1.5 text-center text-slate-700">
                        {p.fgm3}-{p.fga3}
                      </td>
                      <td className="py-2 px-1.5 text-center text-slate-700">
                        {p.ftm}-{p.fta}
                      </td>
                      <td className="py-2 px-1.5 text-center text-slate-700">{p.treb}</td>
                      <td className="py-2 px-1.5 text-center text-slate-700">{p.ast}</td>
                      <td className="py-2 px-1.5 text-center text-slate-700">{p.stl}</td>
                      <td className="py-2 px-1.5 text-center text-slate-700">{p.blk}</td>
                      <td className="py-2 px-1.5 text-center text-slate-500">{p.to}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECOND TAB: BEST SINCE... */}
      {subTab === 'best-since' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#083344] flex items-center gap-1.5">
                  <History className="h-4 w-4" />
                  Manual &amp; Hybrid &ldquo;Best Since...&rdquo; Check
                </h3>
                <p className="text-xs text-slate-500">
                  Find the most recent game, half, or quarter matching a scoring or team stat threshold across {games.length} ingested games.
                </p>
              </div>
              {g && (
                <button
                  type="button"
                  onClick={() => fillTargetFromLive()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-xs font-bold text-[#083344] cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5 text-[#083344]" />
                  Fill from Live XML ({g.targetTeamName} vs {g.opponent})
                </button>
              )}
            </div>

            {/* QUICK-FILL PILLS FROM LIVE XML */}
            {g && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">
                  Quick Fill:
                </span>
                <button
                  type="button"
                  onClick={() => fillTargetFromLive('pts', 'for', 'GAME')}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  GC {g.targetScore} pts
                </button>
                <button
                  type="button"
                  onClick={() => fillTargetFromLive('pts', 'against', 'GAME')}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  Opp {g.oppScore} pts
                </button>
                <button
                  type="button"
                  onClick={() => fillTargetFromLive('pts', 'margin', 'GAME')}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  Margin {g.targetScore - g.oppScore > 0 ? '+' : ''}
                  {g.targetScore - g.oppScore}
                </button>
                {(g.targetLinescore?.quarters || []).slice(0, 4).map((qVal, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => fillTargetFromLive('pts', 'for', `Q${i + 1}`)}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Q{i + 1}: {qVal}
                  </button>
                ))}
                {g.targetLinescore?.quarters?.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => fillTargetFromLive('pts', 'for', 'H1')}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    1H: {(g.targetLinescore.quarters[0] || 0) + (g.targetLinescore.quarters[1] || 0)}
                  </button>
                )}
                {g.targetLinescore?.quarters?.length >= 4 && (
                  <button
                    type="button"
                    onClick={() => fillTargetFromLive('pts', 'for', 'H2')}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    2H: {(g.targetLinescore.quarters[2] || 0) + (g.targetLinescore.quarters[3] || 0)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fillTargetFromLive('treb', 'for', 'GAME')}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  {g.targetTotals?.treb || 0} REB
                </button>
                <button
                  type="button"
                  onClick={() => fillTargetFromLive('ast', 'for', 'GAME')}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-cyan-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  {g.targetTotals?.ast || 0} AST
                </button>
              </div>
            )}

            {/* SELECTOR GRID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Team / Side
                </label>
                <select
                  value={bsSide}
                  onChange={(e) => setBsSide(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold bg-white"
                >
                  <option value="for">For (Gettysburg)</option>
                  <option value="against">Against (Opponent)</option>
                  <option value="margin">Margin (GC − Opp)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Stat Category
                </label>
                <select
                  value={bsMetric}
                  onChange={(e) => setBsMetric(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold bg-white"
                >
                  {availableMetrics.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Period Scope
                </label>
                <select
                  value={bsPeriod}
                  disabled={!activeMetricMeta.supportsPeriods}
                  onChange={(e) => setBsPeriod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold bg-white disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {PERIOD_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Direction
                </label>
                <select
                  value={bsDirection}
                  onChange={(e) => setBsDirection(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold bg-white"
                >
                  <option value="most">
                    {bsSide === 'margin' ? 'Best / Largest (≥)' : 'Most / Highest (≥)'}
                  </option>
                  <option value="fewest">
                    {bsSide === 'margin' ? 'Worst / Lowest (≤)' : 'Fewest / Lowest (≤)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Value {activeMetricMeta.isPct ? '(e.g. 55 or .550)' : '(blank = top list)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={bsTarget}
                  onChange={(e) => setBsTarget(e.target.value)}
                  placeholder={activeMetricMeta.isPct ? '50.0' : 'e.g. 80'}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-[#083344]"
                />
              </div>
            </div>

            {/* OPTIONAL FILTERS */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-slate-400">Location:</span>
                <select
                  value={bsLocFilter}
                  onChange={(e) => setBsLocFilter(e.target.value)}
                  className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                >
                  <option value="ALL">All</option>
                  <option value="H">Home</option>
                  <option value="A">Away</option>
                  <option value="N">Neutral</option>
                </select>
              </div>

              <input
                type="text"
                value={bsOppFilter}
                onChange={(e) => setBsOppFilter(e.target.value)}
                placeholder="Filter opponent..."
                className="rounded border border-slate-300 px-2 py-1 text-xs w-40"
              />

              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={bsConfOnly}
                  onChange={(e) => setBsConfOnly(e.target.checked)}
                />
                CC Games Only
              </label>

              {g && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={bsExcludeLive}
                    onChange={(e) => setBsExcludeLive(e.target.checked)}
                  />
                  Exclude current live game
                </label>
              )}

              {bsTarget && (
                <button
                  type="button"
                  onClick={() => setBsTarget('')}
                  className="ml-auto text-[11px] font-semibold text-slate-500 hover:text-[#083344] underline cursor-pointer"
                >
                  Clear value
                </button>
              )}
            </div>
          </div>

          {/* RESULT HEADLINE CARD */}
          <div className="rounded-xl bg-[#083344] text-white p-5 shadow-md space-y-2">
            {bestSinceResult.error ? (
              <div className="text-sm text-rose-300 font-bold">{bestSinceResult.error}</div>
            ) : bestSinceResult.mostRecentMatch ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#22d3ee]">
                      {bestSinceResult.hasThreshold
                        ? 'Most Recent Matching Game'
                        : `Database ${bsDirection === 'fewest' ? 'Low' : 'High'}`}
                    </div>
                    <div className="text-xl font-black mt-1 tabular-nums">
                      {formatMetricVal(bestSinceResult.mostRecentMatch.val, activeMetricMeta, bsSide)}{' '}
                      <span className="text-base font-semibold text-cyan-200">
                        {activeMetricMeta.short}
                        {bsPeriod.startsWith('ANY_') ? ` (${bestSinceResult.mostRecentMatch.periodLabel})` : ''}
                      </span>
                    </div>
                    <div className="text-sm text-cyan-100 mt-0.5">
                      {bestSinceResult.mostRecentMatch.game.displayDate}{' '}
                      ({bestSinceResult.mostRecentMatch.game.season}) &bull;{' '}
                      {formatOpponentLabel(
                        bestSinceResult.mostRecentMatch.game.opponent,
                        bestSinceResult.mostRecentMatch.game.locationType
                      )}{' '}
                      &bull; {bestSinceResult.mostRecentMatch.game.result},{' '}
                      {bestSinceResult.mostRecentMatch.game.targetScore}-
                      {bestSinceResult.mostRecentMatch.game.oppScore}
                      {bestSinceResult.hasThreshold && bestSinceResult.mostRecentMatch.gamesAgo
                        ? ` • ${bestSinceResult.mostRecentMatch.gamesAgo} game${
                            bestSinceResult.mostRecentMatch.gamesAgo === 1 ? '' : 's'
                          } ago`
                        : ''}
                    </div>
                  </div>

                  {bestSinceResult.broadcastNote && (
                    <button
                      type="button"
                      onClick={copyBroadcastNote}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22d3ee] hover:bg-cyan-300 text-[#083344] text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      {copiedNote ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied Note
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Broadcast Note
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-cyan-200/70 pt-1">
                  {bestSinceResult.matches.length} matching game
                  {bestSinceResult.matches.length === 1 ? '' : 's'} out of{' '}
                  {bestSinceResult.totalChecked} checked
                  {bestSinceResult.earliestGame
                    ? ` (earliest: ${bestSinceResult.earliestGame.displayDate})`
                    : ''}.
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#22d3ee]">
                  No Prior Match in Database
                </div>
                <div className="text-sm text-cyan-100">
                  Checked {bestSinceResult.totalChecked} games
                  {bestSinceResult.earliestGame
                    ? ` dating back to ${bestSinceResult.earliestGame.displayDate}`
                    : ''}{' '}
                  — nothing met this threshold.
                </div>
              </div>
            )}
          </div>

          {/* MATCHING GAMES TABLE */}
          {bestSinceResult.matches.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#083344] mb-3">
                {bestSinceResult.hasThreshold
                  ? `All Matching Games (${bestSinceResult.matches.length})`
                  : `Top / Ranked Games (${Math.min(bestSinceResult.matches.length, 25)} of ${bestSinceResult.matches.length})`}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 uppercase text-slate-500">
                      <th className="py-2 px-2 text-left">Date</th>
                      <th className="py-2 px-2 text-left">Season</th>
                      <th className="py-2 px-2 text-left">Opponent</th>
                      <th className="py-2 px-2 text-center">Result</th>
                      <th className="py-2 px-2 text-center">Period</th>
                      <th className="py-2 px-2 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bestSinceResult.matches.slice(0, 25).map((m, idx) => (
                      <tr
                        key={`${m.game.gameId}_${m.periodLabel}_${idx}`}
                        className={idx === 0 ? 'bg-cyan-50/50 font-semibold' : ''}
                      >
                        <td className="py-2 px-2 whitespace-nowrap text-slate-700">
                          {m.game.displayDate}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap text-slate-500">
                          {m.game.season}
                        </td>
                        <td className="py-2 px-2 text-slate-900">
                          {formatOpponentLabel(m.game.opponent, m.game.locationType)}
                          {m.game.isConference ? (
                            <span className="ml-1.5 text-[9px] font-bold px-1 py-0.5 rounded bg-slate-100 text-slate-600">
                              CC
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2 px-2 text-center whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              m.game.result === 'W' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {m.game.result}
                          </span>{' '}
                          {m.game.targetScore}-{m.game.oppScore}
                        </td>
                        <td className="py-2 px-2 text-center text-slate-600">{m.periodLabel}</td>
                        <td className="py-2 px-2 text-right font-extrabold text-[#083344]">
                          {formatMetricVal(m.val, activeMetricMeta, bsSide)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
