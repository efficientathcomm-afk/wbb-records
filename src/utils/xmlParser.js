import {
  inferSeasonFromDate,
  normalizeJersey,
  normalizePlayerKey,
  parsePlayerName,
  toDisplayDate,
  toIsoDate,
} from './formatters.js';

function intAttr(el, name, fallback = 0) {
  if (!el) return fallback;
  const v = el.getAttribute(name);
  if (v === null || v === '') return fallback;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

function strAttr(el, name, fallback = '') {
  if (!el) return fallback;
  const v = el.getAttribute(name);
  return v === null ? fallback : v.trim();
}

function yesNo(val) {
  const s = String(val || '').trim().toUpperCase();
  return s === 'Y' || s === 'YES' || s === '1' || s === 'TRUE';
}

/**
 * Detects whether a <bbgame> XML came from Genius Sports, PrestoSports, or StatCrew.
 */
function detectSourceFormat(root) {
  const src = strAttr(root, 'source').toLowerCase();
  if (src.includes('genius')) return 'Genius Sports';
  if (src.includes('presto')) return 'PrestoSports';
  if (src.includes('statcrew') || src.includes('tas')) return 'StatCrew';
  // Heuristic fallback: PrestoSports puts statsbyprd on player nodes
  if (root.querySelector('player > statsbyprd')) return 'PrestoSports';
  return src ? strAttr(root, 'source') : 'Unknown XML';
}

/**
 * Parses linescore quarter/OT points from <linescore>.
 */
function parseLinescore(teamEl) {
  const ls = teamEl?.querySelector('linescore');
  if (!ls) return { quarters: [], ot: [], total: 0 };
  const prdEls = Array.from(ls.querySelectorAll('lineprd'));
  let values = [];
  if (prdEls.length > 0) {
    values = prdEls
      .sort((a, b) => intAttr(a, 'prd') - intAttr(b, 'prd'))
      .map((p) => intAttr(p, 'score'));
  } else {
    const rawLine = strAttr(ls, 'line');
    if (rawLine) {
      values = rawLine
        .split(',')
        .map((x) => parseInt(x.trim(), 10))
        .filter((n) => !Number.isNaN(n));
    }
  }
  const quarters = values.slice(0, 4);
  const ot = values.slice(4);
  const total = intAttr(ls, 'score', values.reduce((a, b) => a + b, 0));
  return { quarters, ot, total };
}

function parseStatsBlock(statsEl) {
  return {
    min: intAttr(statsEl, 'min'),
    fgm: intAttr(statsEl, 'fgm'),
    fga: intAttr(statsEl, 'fga'),
    fgm3: intAttr(statsEl, 'fgm3'),
    fga3: intAttr(statsEl, 'fga3'),
    ftm: intAttr(statsEl, 'ftm'),
    fta: intAttr(statsEl, 'fta'),
    oreb: intAttr(statsEl, 'oreb'),
    dreb: intAttr(statsEl, 'dreb'),
    treb: intAttr(statsEl, 'treb'),
    pf: intAttr(statsEl, 'pf'),
    tf: intAttr(statsEl, 'tf'),
    ast: intAttr(statsEl, 'ast'),
    to: intAttr(statsEl, 'to'),
    blk: intAttr(statsEl, 'blk'),
    stl: intAttr(statsEl, 'stl'),
    pts: intAttr(statsEl, 'tp'),
    dq: intAttr(statsEl, 'dq'),
    deadball: strAttr(statsEl, 'deadball'),
  };
}

function parseSpecialBlock(specialEl) {
  if (!specialEl) {
    return {
      ptsTo: 0,
      ptsCh2: 0,
      ptsPaint: 0,
      ptsFastb: 0,
      ptsBench: 0,
      ties: 0,
      leads: 0,
      largeLead: 0,
      largeLeadTime: '',
    };
  }
  return {
    ptsTo: intAttr(specialEl, 'pts_to'),
    ptsCh2: intAttr(specialEl, 'pts_ch2'),
    ptsPaint: intAttr(specialEl, 'pts_paint'),
    ptsFastb: intAttr(specialEl, 'pts_fastb'),
    ptsBench: intAttr(specialEl, 'pts_bench'),
    ties: intAttr(specialEl, 'ties'),
    leads: intAttr(specialEl, 'leads'),
    largeLead: intAttr(specialEl, 'large_lead'),
    largeLeadTime: strAttr(specialEl, 'large_lead_t'),
  };
}

function parsePlayers(teamEl, teamId, targetTeamId, gameMeta) {
  const playerEls = Array.from(teamEl?.querySelectorAll('player') || []);
  return playerEls
    .map((pEl) => {
      const uni = strAttr(pEl, 'uni');
      const code = strAttr(pEl, 'code');
      const rawName = strAttr(pEl, 'name');
      const checkname = strAttr(pEl, 'checkname');
      if (uni.toUpperCase() === 'TM' || checkname.toUpperCase() === 'TEAM') {
        const statsEl = pEl.querySelector('stats');
        return {
          isTeam: true,
          uni: 'TM',
          name: 'TEAM',
          checkname: 'TEAM',
          gp: 1,
          gs: 0,
          stats: parseStatsBlock(statsEl),
        };
      }
      const { firstName, lastName, fullName } = parsePlayerName(rawName);
      const playerKey = normalizePlayerKey(rawName, checkname);
      const gp = intAttr(pEl, 'gp');
      const gs = intAttr(pEl, 'gs');
      const pos = strAttr(pEl, 'pos');
      const statsEl = pEl.querySelector('stats');
      const stats = parseStatsBlock(statsEl);

      // Quarter-by-quarter stats (present in PrestoSports, optional in Genius)
      const periodEls = Array.from(pEl.querySelectorAll('statsbyprd'));
      const statsByPeriod = periodEls.map((el) => ({
        prd: intAttr(el, 'prd'),
        ...parseStatsBlock(el),
      }));

      return {
        id: `${gameMeta.gameId}_${teamId}_${playerKey.replace(/[^A-Z0-9]/g, '_')}`,
        isTeam: false,
        gameId: gameMeta.gameId,
        season: gameMeta.season,
        isoDate: gameMeta.isoDate,
        displayDate: gameMeta.displayDate,
        opponent: gameMeta.opponent,
        locationType: gameMeta.locationType,
        teamId,
        isTargetTeam: teamId.toUpperCase() === targetTeamId.toUpperCase(),
        uni: normalizeJersey(uni || code),
        rawUni: uni || code,
        rawName,
        firstName,
        lastName,
        name: fullName,
        playerKey,
        pos: pos === '*' ? '' : pos,
        gp,
        gs,
        ...stats,
        statsByPeriod,
      };
    })
    .filter((p) => p !== null);
}

/**
 * Inspects <plays><period prd="1"> to detect which team scored the first point.
 * Returns 'GC' (target), 'Opp', or '-' if unavailable.
 */
function detectFirstPointsTeam(root, targetTeamId) {
  const period1 = root.querySelector('plays > period[prd="1"], plays > period[number="1"]');
  if (!period1) return '-';
  const plays = Array.from(period1.querySelectorAll('play'));
  for (const play of plays) {
    const action = strAttr(play, 'action').toUpperCase();
    const type = strAttr(play, 'type').toUpperCase();
    const team = strAttr(play, 'team').toUpperCase();
    const score = strAttr(play, 'score');
    const vscore = strAttr(play, 'vscore');
    const hscore = strAttr(play, 'hscore');
    // Scoring play: GOOD (FG/3PTR/FT) or explicit score update
    const isScore =
      action === 'GOOD' ||
      (vscore && hscore && (parseInt(vscore, 10) > 0 || parseInt(hscore, 10) > 0)) ||
      (score && /\d/.test(score) && !action.includes('MISS'));
    if (isScore && team && type !== 'SUB' && type !== 'TO') {
      return team === targetTeamId.toUpperCase() ? targetTeamId : 'Opp';
    }
  }
  return '-';
}

/**
 * Parses a Genius Sports, PrestoSports, or StatCrew Women's Basketball XML string.
 * @param {string} xmlText - Raw XML file content
 * @param {object} options
 * @param {string} [options.targetTeamId='GC'] - Default team ID to treat as "our" team
 * @param {'AUTO'|'H'|'V'} [options.targetSide='AUTO'] - Explicit team side override
 * @param {string} [options.fileName=''] - Original filename
 */
export function parseBasketballXml(xmlText, options = {}) {
  const targetTeamId = (options.targetTeamId || 'GC').trim().toUpperCase();
  const targetSide = String(options.targetSide || 'AUTO').trim().toUpperCase();
  const fileName = options.fileName || '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error(`Invalid XML in ${fileName || 'file'}: ${parseError.textContent.slice(0, 140)}`);
  }

  const root = doc.querySelector('bbgame');
  if (!root) {
    throw new Error(`Unsupported XML (${fileName || 'file'}): missing <bbgame> root element.`);
  }

  const sourceFormat = detectSourceFormat(root);
  const generated = strAttr(root, 'generated');
  const venue = root.querySelector('venue');
  if (!venue) {
    throw new Error(`Invalid <bbgame> XML (${fileName || 'file'}): missing <venue> element.`);
  }

  const officialsEl = venue.querySelector('officials');
  const rawOfficials = strAttr(officialsEl, 'text');
  const officials = rawOfficials
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');

  const rulesEl = venue.querySelector('rules');
  const statusEl = root.querySelector('status');

  const rawXmlGameId = strAttr(venue, 'gameid') || fileName.replace(/\.xml$/i, '');
  const visId = strAttr(venue, 'visid');
  const homeId = strAttr(venue, 'homeid');
  const visName = strAttr(venue, 'visname');
  const homeName = strAttr(venue, 'homename');
  const rawDate = strAttr(venue, 'date');
  const isoDate = toIsoDate(rawDate);
  const displayDate = toDisplayDate(rawDate);
  const season = inferSeasonFromDate(rawDate);
  const cleanXmlGameId = rawXmlGameId
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const rawGameId = isoDate
    ? `${isoDate}_${cleanXmlGameId}`
    : `${season}_${cleanXmlGameId}`;
  const location = strAttr(venue, 'location');
  const startTime = strAttr(venue, 'time') || strAttr(venue, 'start');
  const attendance = intAttr(venue, 'attend');
  const isConference = yesNo(strAttr(venue, 'leaguegame'));
  const isNeutral = yesNo(strAttr(venue, 'neutralgame'));
  const isNight = yesNo(strAttr(venue, 'nitegame'));
  const isPostseason = yesNo(strAttr(venue, 'postseason'));
  const schedNote = strAttr(venue, 'schednote');
  const isComplete = yesNo(strAttr(statusEl, 'complete'));

  const teamEls = Array.from(root.querySelectorAll('team'));
  const visEl = teamEls.find((t) => strAttr(t, 'vh').toUpperCase() === 'V') || teamEls[0];
  const homeEl = teamEls.find((t) => strAttr(t, 'vh').toUpperCase() === 'H') || teamEls[1];

  function matchesTargetTeam(el) {
    if (!el) return '';
    const id = strAttr(el, 'id').toUpperCase();
    const name = strAttr(el, 'name').toLowerCase();
    const code = strAttr(el, 'code').toUpperCase();
    const ncaaTeamId = strAttr(el, 'ncaa_team_id').toUpperCase();
    const schoolCode = strAttr(el, 'ncaa_school_code').toUpperCase();
    if (id && id === targetTeamId) return 'id';
    if (targetTeamId === 'GC' || targetTeamId === 'GETTYSBURG') {
      if (name.includes('gettysburg')) return 'name';
      if (code === '104920' || ncaaTeamId === '104920') return 'ncaa_team_id';
      if (schoolCode === '258') return 'ncaa_school_code';
    } else if (targetTeamId && name.includes(targetTeamId.toLowerCase())) {
      return 'name';
    }
    return '';
  }

  let targetEl = homeEl;
  let targetMatch = false;
  let targetMatchMethod = 'fallback';
  if (targetSide === 'V') {
    targetEl = visEl;
    targetMatch = true;
    targetMatchMethod = 'manual-V';
  } else if (targetSide === 'H') {
    targetEl = homeEl;
    targetMatch = true;
    targetMatchMethod = 'manual-H';
  } else {
    const visReason = matchesTargetTeam(visEl);
    const homeReason = matchesTargetTeam(homeEl);
    if (visReason) {
      targetEl = visEl;
      targetMatch = true;
      targetMatchMethod = visReason;
    } else if (homeReason) {
      targetEl = homeEl;
      targetMatch = true;
      targetMatchMethod = homeReason;
    }
  }
  const isTargetVis = targetEl === visEl;
  const oppEl = isTargetVis ? homeEl : visEl;

  const effectiveTargetId = strAttr(targetEl, 'id') || targetTeamId;
  const locationType = isNeutral ? 'N' : targetEl === homeEl ? 'H' : 'A';
  const opponent = strAttr(oppEl, 'name') || (targetEl === visEl ? homeName : visName);
  const opponentId = strAttr(oppEl, 'id') || (targetEl === visEl ? homeId : visId);

  const targetLinescore = parseLinescore(targetEl);
  const oppLinescore = parseLinescore(oppEl);
  const otCount = Math.max(targetLinescore.ot.length, oppLinescore.ot.length);

  const targetTotals = parseStatsBlock(targetEl?.querySelector('totals > stats'));
  const oppTotals = parseStatsBlock(oppEl?.querySelector('totals > stats'));
  const targetSpecial = parseSpecialBlock(targetEl?.querySelector('totals > special'));
  const oppSpecial = parseSpecialBlock(oppEl?.querySelector('totals > special'));

  const targetScore = targetLinescore.total || targetTotals.pts;
  const oppScore = oppLinescore.total || oppTotals.pts;
  const result = targetScore > oppScore ? 'W' : targetScore < oppScore ? 'L' : 'T';

  const firstPointsRaw = detectFirstPointsTeam(root, effectiveTargetId);
  const firstPoints =
    firstPointsRaw === '-' ? '-' : firstPointsRaw === effectiveTargetId ? 'GC' : 'Opp';

  const gameMeta = {
    gameId: rawGameId,
    season,
    isoDate,
    displayDate,
    opponent,
    locationType,
  };

  const targetPlayers = parsePlayers(targetEl, effectiveTargetId, effectiveTargetId, gameMeta);
  const oppPlayers = parsePlayers(oppEl, opponentId, effectiveTargetId, gameMeta);

  const activeTargetPlayers = targetPlayers.filter((p) => !p.isTeam && p.gp > 0);
  const count10Pts = activeTargetPlayers.filter((p) => p.pts >= 10).length;
  const count20Pts = activeTargetPlayers.filter((p) => p.pts >= 20).length;
  const count10Reb = activeTargetPlayers.filter((p) => p.treb >= 10).length;

  const targetRankRaw = strAttr(targetEl, 'rank');
  const oppRankRaw = strAttr(oppEl, 'rank');

  const game = {
    gameId: rawGameId,
    xmlGameId: rawXmlGameId,
    fileName,
    sourceFormat,
    generated,
    season,
    isoDate,
    displayDate,
    startTime,
    location,
    officials,
    attendance,
    isComplete,
    rules: {
      periods: intAttr(rulesEl, 'prds', 4),
      minutes: intAttr(rulesEl, 'minutes', 10),
      minutesOt: intAttr(rulesEl, 'minutesot', 5),
      fouls: intAttr(rulesEl, 'fouls', 5),
    },
    visId,
    homeId,
    visName,
    homeName,
    visCode: strAttr(visEl, 'code'),
    homeCode: strAttr(homeEl, 'code'),
    targetTeamId: effectiveTargetId,
    targetTeamName: strAttr(targetEl, 'name') || (isTargetVis ? visName : homeName),
    targetTeamRecord: strAttr(targetEl, 'record'),
    targetRank: targetRankRaw ? parseInt(targetRankRaw, 10) || '' : '',
    opponentId,
    opponent,
    opponentRecord: strAttr(oppEl, 'record'),
    opponentRank: oppRankRaw ? parseInt(oppRankRaw, 10) || '' : '',
    targetMatch,
    targetMatchMethod,
    targetSide: isTargetVis ? 'V' : 'H',
    locationType,
    isConference,
    isNeutral,
    isNight,
    isPostseason,
    isDoubleheader: false,
    schedNote,
    notes: '',
    otCount,
    otLabel: otCount === 0 ? 'none' : otCount === 1 ? 'OT' : `${otCount}OT`,
    firstPoints,
    result,
    targetScore,
    oppScore,
    targetLinescore,
    oppLinescore,
    targetTotals,
    oppTotals,
    targetSpecial,
    oppSpecial,
    count10Pts,
    count20Pts,
    count10Reb,
    importedAt: new Date().toISOString(),
  };

  return {
    game,
    targetPlayers,
    oppPlayers,
  };
}
