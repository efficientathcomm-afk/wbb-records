import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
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

function fmtPct3(made, att) {
  if (!att || att <= 0) return '.---';
  const ratio = made / att;
  if (ratio >= 1) return '1.000';
  return ratio.toFixed(3).replace(/^0/, '');
}

function buildAlerts(liveEntry, historicalPlayerGames, historicalGames, currentSeason) {
  if (!liveEntry?.game) return { alerts: [], boxPlayers: [], doubleDoubles: [], nearDD: [] };
  const liveGame = liveEntry.game;
  const liveGameId = liveGame.gameId;

  // Exclude the live game itself so re-polling after commit never double-counts
  const basePG = historicalPlayerGames.filter(
    (pg) => !pg.isTeam && pg.gameId !== liveGameId && pg.isTargetTeam !== false
  );
  const baseGames = historicalGames.filter((g) => g.gameId !== liveGameId);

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
      if ((pg.season || currentSeason) === (liveGame.season || currentSeason)) {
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

  // Team storylines
  const doubleFigCount = boxPlayers.filter((p) => (p.pts || 0) >= 10).length;
  if (doubleFigCount >= 4) {
    alerts.push({
      id: `team_df_${doubleFigCount}`,
      category: 'storyline',
      severity: 'season',
      player: 'Gettysburg',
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
        `${err?.message || 'Unable to load live XML.'} (If running locally without Vercel dev, use "Upload XML Snapshot".)`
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
    const pinned = alerts.filter((a) => pinnedIds.includes(a.id));
    const unpinned = alerts.filter((a) => !pinnedIds.includes(a.id));
    return [...pinned, ...unpinned];
  }, [alerts, pinnedIds]);

  const staleSeconds = lastUpdated ? Math.floor((nowTick - lastUpdated) / 1000) : 0;
  const isStale = pollSeconds > 0 && lastUpdated && staleSeconds > Math.max(90, pollSeconds * 3);

  const g = liveEntry?.game;
  const qCount = g ? Math.max(4, g.targetLinescore?.quarters?.length || 4) : 4;
  const otCount = g ? g.otCount || 0 : 0;

  return (
    <div className="space-y-5">
      {/* FEED CONTROL BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-2">
            {/* Play-by-Play vs Analyst Toggle */}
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

      {/* LIVE SCOREBUG */}
      {g && (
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

      {/* EMPTY STATE */}
      {!liveEntry && (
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

      {/* ALERTS & LIVE BOX SCORE */}
      {liveEntry && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ALERTS COLUMN */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#083344] flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4" />
                Live Alerts &amp; Watchlist ({orderedAlerts.length})
              </h3>
              {pinnedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPinnedIds([])}
                  className="text-[11px] font-semibold text-slate-500 hover:text-[#083344] underline cursor-pointer"
                >
                  Unpin all ({pinnedIds.length})
                </button>
              )}
            </div>

            {orderedAlerts.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-5 text-xs text-slate-500 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                No active highs, milestones, or record threats yet.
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
    </div>
  );
}
