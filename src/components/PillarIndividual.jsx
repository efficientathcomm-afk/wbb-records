import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, Volume2 } from 'lucide-react';
import {
  compareJersey,
  formatOpponentLabel,
  formatPct,
  formatPerGame,
} from '../utils/formatters.js';
import {
  buildLatestRosterMap,
  computeIndHighs,
  computeIndLastTime,
  computeIndSuperlatives,
  computeIndTotals,
  computeOverallLastTime,
  computeStreaks,
} from '../utils/reportsEngine.js';
import {
  buildIndHighsTsv,
  buildIndLastTimeTsv,
  buildIndSuperlativesTsv,
  buildIndTotalsTsv,
  buildOverallLastTimeTsv,
  buildStreaksTsv,
  copyTextToClipboard,
  downloadTsvFile,
} from '../utils/tsvExporter.js';

const SUB_TABS = [
  { id: 'stats', label: 'Season Stats' },
  { id: 'highs', label: 'Season & Career Highs' },
  { id: 'totals', label: 'Totals Reports' },
  { id: 'superlatives', label: 'Superlatives & Last Time' },
  { id: 'streaks', label: 'Streaks' },
];

export default function PillarIndividual({
  roster,
  playerGames,
  currentSeason = '2026-27',
  selectedPlayerKey,
  onSelectPlayer,
}) {
  const [tab, setTab] = useState('stats');
  const [sortCol, setSortCol] = useState('ppg');
  const [sortDir, setSortDir] = useState('desc');
  const [totalsScope, setTotalsScope] = useState('season');
  const [streakMode, setStreakMode] = useState('current');
  const [currentOnly, setCurrentOnly] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  // Always resolve jersey numbers and bios from the most recent season
  const rosterByKey = useMemo(
    () => buildLatestRosterMap(roster, playerGames),
    [roster, playerGames]
  );

  // Set of playerKeys active in the current season (on roster OR played in currentSeason)
  const currentSeasonKeys = useMemo(() => {
    const keys = new Set();
    for (const p of roster) {
      if (!p?.playerKey) continue;
      const inSeason =
        p.season === currentSeason ||
        (Array.isArray(p.seasons) && p.seasons.includes(currentSeason));
      if (inSeason) keys.add(p.playerKey);
    }
    for (const pg of playerGames) {
      if (!pg.isTeam && pg.isTargetTeam !== false && (pg.gp || 0) > 0 && pg.season === currentSeason) {
        keys.add(pg.playerKey);
      }
    }
    return keys;
  }, [roster, playerGames, currentSeason]);

  // Roster passed to all sub-reports & TSV exports (respects Current Players Only toggle)
  const activeRoster = useMemo(() => {
    const allLatest = Array.from(rosterByKey.values());
    if (!currentOnly) return allLatest;
    return allLatest.filter((p) => currentSeasonKeys.has(p.playerKey));
  }, [rosterByKey, currentOnly, currentSeasonKeys]);

  async function handleCopy(id, text) {
    await copyTextToClipboard(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function renderExport(id, filename, builder) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleCopy(id, builder())}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gc-navy text-white hover:bg-gc-navyLight transition"
        >
          {copiedId === id ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedId === id ? 'Copied!' : 'Copy TSV'}
        </button>
        <button
          type="button"
          onClick={() => downloadTsvFile(filename, builder())}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
        >
          <Download className="w-3.5 h-3.5" />
          .tsv
        </button>
      </div>
    );
  }

  const seasonTotalsTable = useMemo(() => {
    const map = new Map();
    for (const pg of playerGames) {
      if (pg.isTeam || !pg.isTargetTeam || pg.gp <= 0) continue;
      if (currentOnly && !currentSeasonKeys.has(pg.playerKey)) continue;
      if (!map.has(pg.playerKey)) {
        const bio = rosterByKey.get(pg.playerKey) || {};
        map.set(pg.playerKey, {
          playerKey: pg.playerKey,
          uni: bio.no || pg.uni,
          name: bio.name || pg.name,
          year: bio.year || '',
          gp: 0, gs: 0, min: 0, fgm: 0, fga: 0, fgm3: 0, fga3: 0,
          ftm: 0, fta: 0, treb: 0, ast: 0, to: 0, stl: 0, blk: 0, pts: 0,
        });
      }
      const acc = map.get(pg.playerKey);
      acc.gp += pg.gp || 0; acc.gs += pg.gs || 0; acc.min += pg.min || 0;
      acc.fgm += pg.fgm || 0; acc.fga += pg.fga || 0;
      acc.fgm3 += pg.fgm3 || 0; acc.fga3 += pg.fga3 || 0;
      acc.ftm += pg.ftm || 0; acc.fta += pg.fta || 0;
      acc.treb += pg.treb || 0; acc.ast += pg.ast || 0; acc.to += pg.to || 0;
      acc.stl += pg.stl || 0; acc.blk += pg.blk || 0; acc.pts += pg.pts || 0;
    }
    return Array.from(map.values()).map((r) => ({
      ...r,
      ppg: r.gp > 0 ? r.pts / r.gp : 0,
      rpg: r.gp > 0 ? r.treb / r.gp : 0,
      mpg: r.gp > 0 ? r.min / r.gp : 0,
      fgPctNum: r.fga > 0 ? r.fgm / r.fga : -1,
      fg3PctNum: r.fga3 > 0 ? r.fgm3 / r.fga3 : -1,
      ftPctNum: r.fta > 0 ? r.ftm / r.fta : -1,
    }));
  }, [playerGames, rosterByKey, currentOnly, currentSeasonKeys]);

  const sortedTotals = useMemo(() => {
    const arr = [...seasonTotalsTable];
    arr.sort((a, b) => {
      if (sortCol === 'uni') return sortDir === 'asc' ? compareJersey(a.uni, b.uni) : compareJersey(b.uni, a.uni);
      if (sortCol === 'name') return sortDir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      return sortDir === 'asc' ? (a[sortCol] ?? 0) - (b[sortCol] ?? 0) : (b[sortCol] ?? 0) - (a[sortCol] ?? 0);
    });
    return arr;
  }, [seasonTotalsTable, sortCol, sortDir]);

  const indHighs = useMemo(() => computeIndHighs(activeRoster, playerGames, currentSeason), [activeRoster, playerGames, currentSeason]);
  const totalsSections = useMemo(
    () => computeIndTotals(activeRoster, playerGames, currentSeason, totalsScope),
    [activeRoster, playerGames, currentSeason, totalsScope]
  );
  const indSuperlatives = useMemo(
    () => computeIndSuperlatives(activeRoster, playerGames, currentSeason),
    [activeRoster, playerGames, currentSeason]
  );
  const indLastTime = useMemo(() => computeIndLastTime(activeRoster, playerGames), [activeRoster, playerGames]);
  const overallLastTime = useMemo(() => computeOverallLastTime(activeRoster, playerGames), [activeRoster, playerGames]);
  const streakSections = useMemo(
    () => computeStreaks(activeRoster, playerGames, streakMode),
    [activeRoster, playerGames, streakMode]
  );

  function handleSort(col) {
    if (sortCol === col) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setSortCol(col);
      setSortDir(col === 'name' || col === 'uni' ? 'asc' : 'desc');
    }
  }

  function SortHeader({ col, label, align = 'right' }) {
    const active = sortCol === col;
    return (
      <th
        onClick={() => handleSort(col)}
        className={`py-2 px-2 cursor-pointer select-none hover:text-gc-navy ${
          align === 'left' ? 'text-left' : 'text-right'
        } ${active ? 'text-gc-navy underline decoration-gc-orange decoration-2 underline-offset-4' : ''}`}
      >
        {label}
        {active ? (sortDir === 'desc' ? ' ▼' : ' ▲') : ''}
      </th>
    );
  }

  // Player Profile & Game Log View (wired to Global Nav Search)
  if (selectedPlayerKey) {
    const bio = rosterByKey.get(selectedPlayerKey) || {};
    const logs = playerGames
      .filter((pg) => pg.playerKey === selectedPlayerKey && !pg.isTeam && pg.gp > 0)
      .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));
    const agg = seasonTotalsTable.find((r) => r.playerKey === selectedPlayerKey);
    const highBlock = indHighs.find((h) => h.player.playerKey === selectedPlayerKey);

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onSelectPlayer(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gc-navy hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Individual Stats
        </button>

        <div className="bg-gc-navy text-white rounded-xl p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gc-orange text-gc-navyDark flex items-center justify-center font-black text-2xl shadow">
              {bio.no || logs[0]?.uni || '-'}
            </div>
            <div>
              <h2 className="text-xl font-bold">{bio.name || logs[0]?.name || selectedPlayerKey}</h2>
              <p className="text-sm text-blue-200">
                {[bio.year, bio.position, bio.height].filter(Boolean).join(' | ')}
                {bio.hometown ? ` • ${bio.hometown}` : ''}
                {bio.highSchool ? `/${bio.highSchool}` : ''}
              </p>
              {bio.pronunciation && (
                <p className="text-xs text-gc-orange flex items-center gap-1 mt-0.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  {bio.pronunciation}
                </p>
              )}
            </div>
          </div>

          {agg && (
            <div className="flex items-center gap-5 tabular-nums">
              <div className="text-center">
                <div className="text-2xl font-black text-gc-orange">{formatPerGame(agg.pts, agg.gp)}</div>
                <div className="text-[10px] uppercase tracking-wider text-blue-200">PPG</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-black">{formatPerGame(agg.treb, agg.gp)}</div>
                <div className="text-[10px] uppercase tracking-wider text-blue-200">RPG</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-black">{formatPerGame(agg.ast, agg.gp)}</div>
                <div className="text-[10px] uppercase tracking-wider text-blue-200">APG</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-black">{formatPct(agg.fgm, agg.fga)}</div>
                <div className="text-[10px] uppercase tracking-wider text-blue-200">FG%</div>
              </div>
            </div>
          )}
        </div>

        {/* Formatted Season/Career Highs Card */}
        {highBlock && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-gc-navy uppercase">
              Season &amp; Career Highs
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-100">
                  <th className="py-1.5 px-4 text-left">Category</th>
                  <th className="py-1.5 px-4 text-left">{currentSeason}</th>
                  <th className="py-1.5 px-4 text-left">Career</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {highBlock.rows.map((r) => (
                  <tr key={r.category}>
                    <td className="py-1.5 px-4 font-semibold text-slate-800">{r.category}</td>
                    <td className="py-1.5 px-4 text-slate-700">{r.season}</td>
                    <td className="py-1.5 px-4 text-slate-600">{r.career}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Game Log */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-gc-navy">
            Game-by-Game Log ({logs.length} GP)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right tabular-nums whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 text-left">Date</th>
                  <th className="py-2 px-3 text-left">Opponent</th>
                  <th className="py-2 px-2 text-center">GS</th>
                  <th className="py-2 px-2">MIN</th>
                  <th className="py-2 px-2">FG</th>
                  <th className="py-2 px-2">3FG</th>
                  <th className="py-2 px-2">FT</th>
                  <th className="py-2 px-2">OR-DR</th>
                  <th className="py-2 px-2">REB</th>
                  <th className="py-2 px-2">PF</th>
                  <th className="py-2 px-2">AST</th>
                  <th className="py-2 px-2">TO</th>
                  <th className="py-2 px-2">BLK</th>
                  <th className="py-2 px-2">STL</th>
                  <th className="py-2 px-3 text-gc-navy">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((g) => (
                  <tr key={g.id} className="hover:bg-blue-50/40">
                    <td className="py-2 px-3 text-left text-slate-600">{g.displayDate}</td>
                    <td className="py-2 px-3 text-left font-medium text-slate-900">
                      {formatOpponentLabel(g.opponent, g.locationType)}
                    </td>
                    <td className="py-2 px-2 text-center">{g.gs ? '*' : ''}</td>
                    <td className="py-2 px-2">{g.min}</td>
                    <td className="py-2 px-2">{g.fgm}-{g.fga}</td>
                    <td className="py-2 px-2">{g.fgm3}-{g.fga3}</td>
                    <td className="py-2 px-2">{g.ftm}-{g.fta}</td>
                    <td className="py-2 px-2">{g.oreb}-{g.dreb}</td>
                    <td className="py-2 px-2 font-semibold">{g.treb}</td>
                    <td className="py-2 px-2">{g.pf}</td>
                    <td className="py-2 px-2">{g.ast}</td>
                    <td className="py-2 px-2">{g.to}</td>
                    <td className="py-2 px-2">{g.blk}</td>
                    <td className="py-2 px-2">{g.stl}</td>
                    <td className="py-2 px-3 font-bold text-gc-navy">{g.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-gc-navy">Individual Statistics Compiler</h2>
          <p className="text-xs text-slate-500">
            Always displays most recent season jersey number &bull; Season/Career Highs with <code>2x</code> tie notation, Totals, Superlatives, Last Time &amp; Streaks.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-bold text-[#083344] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={currentOnly}
            onChange={(e) => setCurrentOnly(e.target.checked)}
            className="rounded border-slate-300 text-[#083344] focus:ring-[#22d3ee]"
          />
          <span>Current Players Only ({currentSeason})</span>
        </label>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              tab === t.id
                ? 'bg-gc-navy text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SEASON STATS TABLE */}
      {tab === 'stats' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right tabular-nums whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <SortHeader col="uni" label="#" align="left" />
                  <SortHeader col="name" label="Player" align="left" />
                  <SortHeader col="gp" label="GP" />
                  <SortHeader col="gs" label="GS" />
                  <SortHeader col="mpg" label="MPG" />
                  <SortHeader col="fgPctNum" label="FG%" />
                  <SortHeader col="fg3PctNum" label="3FG%" />
                  <SortHeader col="ftPctNum" label="FT%" />
                  <SortHeader col="treb" label="REB" />
                  <SortHeader col="rpg" label="RPG" />
                  <SortHeader col="ast" label="AST" />
                  <SortHeader col="to" label="TO" />
                  <SortHeader col="stl" label="STL" />
                  <SortHeader col="blk" label="BLK" />
                  <SortHeader col="pts" label="PTS" />
                  <SortHeader col="ppg" label="PPG" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedTotals.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="py-10 text-center text-slate-500 text-sm">
                      Import XML games in Pillar 2 to compile individual statistics.
                    </td>
                  </tr>
                ) : (
                  sortedTotals.map((r) => (
                    <tr key={r.playerKey} className="hover:bg-blue-50/50 transition">
                      <td className="py-2 px-2 text-left text-slate-500 font-semibold">{r.uni}</td>
                      <td className="py-2 px-2 text-left">
                        <button type="button" onClick={() => onSelectPlayer(r.playerKey)} className="font-semibold text-gc-navy hover:underline">
                          {r.name}
                        </button>
                        {r.year && <span className="ml-1.5 text-[10px] text-slate-400">{r.year}</span>}
                      </td>
                      <td className="py-2 px-2">{r.gp}</td>
                      <td className="py-2 px-2">{r.gs}</td>
                      <td className="py-2 px-2">{formatPerGame(r.min, r.gp)}</td>
                      <td className="py-2 px-2 font-medium">{formatPct(r.fgm, r.fga)}</td>
                      <td className="py-2 px-2">{formatPct(r.fgm3, r.fga3)}</td>
                      <td className="py-2 px-2">{formatPct(r.ftm, r.fta)}</td>
                      <td className="py-2 px-2">{r.treb}</td>
                      <td className="py-2 px-2 font-medium">{formatPerGame(r.treb, r.gp)}</td>
                      <td className="py-2 px-2">{r.ast}</td>
                      <td className="py-2 px-2">{r.to}</td>
                      <td className="py-2 px-2">{r.stl}</td>
                      <td className="py-2 px-2">{r.blk}</td>
                      <td className="py-2 px-2 font-semibold">{r.pts}</td>
                      <td className="py-2 px-2 font-bold text-gc-navy">{formatPerGame(r.pts, r.gp)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SEASON & CAREER HIGHS */}
      {tab === 'highs' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-xs text-slate-600">
              Matches <code>Career and Season Highs Report.tsv</code> with bio header, pronunciation, ties, and &quot;Same&quot;.
            </span>
            {renderExport('ind_highs', 'Career and Season Highs Report.tsv', () =>
              buildIndHighsTsv(activeRoster, playerGames, currentSeason)
            )}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {indHighs.map((b) => (
              <div key={b.player.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-gc-navy">{b.header}</div>
                    <div className="text-[11px] text-slate-500">
                      {b.metaLine}
                      {b.homeLine ? ` • ${b.homeLine}` : ''}
                    </div>
                    {b.player.pronunciation && (
                      <div className="text-[11px] text-orange-700">{b.player.pronunciation}</div>
                    )}
                  </div>
                </div>
                <table className="w-full text-[11px]">
                  <thead className="text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="py-1 px-3 text-left">Stat</th>
                      <th className="py-1 px-2 text-left">{currentSeason}</th>
                      <th className="py-1 px-2 text-left">Career</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {b.rows.map((r) => (
                      <tr key={r.category}>
                        <td className="py-1 px-3 font-medium text-slate-700">{r.category}</td>
                        <td className="py-1 px-2 text-slate-800">{r.season}</td>
                        <td className="py-1 px-2 text-slate-500">{r.career}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOTALS REPORTS */}
      {tab === 'totals' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTotalsScope('season')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${totalsScope === 'season' ? 'bg-gc-orange text-gc-navyDark' : 'bg-slate-100 text-slate-600'}`}
              >
                {currentSeason} Totals
              </button>
              <button
                type="button"
                onClick={() => setTotalsScope('career')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${totalsScope === 'career' ? 'bg-gc-orange text-gc-navyDark' : 'bg-slate-100 text-slate-600'}`}
              >
                Active Career Totals
              </button>
            </div>
            {renderExport(
              totalsScope === 'season' ? 'season_totals' : 'career_totals',
              totalsScope === 'season' ? 'Season Totals Report.tsv' : 'Career Totals Report.tsv',
              () => buildIndTotalsTsv(activeRoster, playerGames, currentSeason, totalsScope)
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {totalsSections.map((s) => (
              <div key={s.header} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-gc-navy">
                  {s.header}
                </div>
                <ul className="divide-y divide-slate-100 text-xs max-h-60 overflow-y-auto">
                  {s.rows.length === 0 ? (
                    <li className="px-3.5 py-3 text-slate-400">No entries yet</li>
                  ) : (
                    s.rows.map((r) => (
                      <li key={r.label} className="px-3.5 py-1.5 flex justify-between gap-2 tabular-nums">
                        <span className="truncate text-slate-800">{r.label}</span>
                        <span className="font-bold text-gc-navy">{r.value}</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUPERLATIVES & LAST TIME */}
      {tab === 'superlatives' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-gc-navy">Overall Last Time (Team-Wide)</h3>
              {renderExport('overall_lt', 'Overall Last Time Report.tsv', () =>
                buildOverallLastTimeTsv(activeRoster, playerGames)
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100">
                  {overallLastTime.map((r) => (
                    <tr key={r.header}>
                      <td className="py-1.5 px-4 font-semibold text-slate-800">{r.header}</td>
                      <td className="py-1.5 px-3 text-gc-navy font-medium">{r.player || '—'}</td>
                      <td className="py-1.5 px-3 font-bold tabular-nums">{r.value}</td>
                      <td className="py-1.5 px-4 text-slate-500">{r.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-xs font-semibold text-slate-700">Individual Superlatives &amp; Last Time</span>
            <div className="flex flex-wrap gap-2">
              {renderExport('ind_sup', 'Superlatives Report.tsv', () =>
                buildIndSuperlativesTsv(activeRoster, playerGames, currentSeason)
              )}
              {renderExport('ind_lt', 'Individual Last Time Report.tsv', () =>
                buildIndLastTimeTsv(activeRoster, playerGames)
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {indSuperlatives.map((s, idx) => {
              const lt = indLastTime[idx];
              return (
                <div key={s.header} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex justify-between text-xs font-bold text-gc-navy">
                    <span>{s.header}</span>
                    <span className="text-[10px] text-slate-500">{currentSeason} / Car</span>
                  </div>
                  <ul className="divide-y divide-slate-100 text-xs max-h-48 overflow-y-auto">
                    {s.rows.length === 0 ? (
                      <li className="px-3.5 py-3 text-slate-400">None</li>
                    ) : (
                      s.rows.map((r) => (
                        <li key={r.label} className="px-3.5 py-1.5 flex justify-between gap-2 tabular-nums">
                          <span className="truncate">{r.label}</span>
                          <span className="font-bold text-gc-navy">
                            {r.season} / {r.career}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                  {lt && lt.rows.length > 0 && (
                    <div className="px-3.5 py-1.5 bg-blue-50/50 border-t border-slate-100 text-[10px] text-slate-600 truncate">
                      Last: <strong>{lt.rows[0].label}</strong> {lt.rows[0].text}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STREAKS */}
      {tab === 'streaks' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStreakMode('current')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${streakMode === 'current' ? 'bg-gc-orange text-gc-navyDark' : 'bg-slate-100 text-slate-600'}`}
              >
                Current Streaks
              </button>
              <button
                type="button"
                onClick={() => setStreakMode('longest')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${streakMode === 'longest' ? 'bg-gc-orange text-gc-navyDark' : 'bg-slate-100 text-slate-600'}`}
              >
                Longest Streaks
              </button>
            </div>
            {renderExport(
              streakMode === 'current' ? 'cur_streaks' : 'long_streaks',
              streakMode === 'current' ? 'Current Streaks Report.tsv' : 'Longest Streaks Report.tsv',
              () => buildStreaksTsv(activeRoster, playerGames, streakMode)
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {streakSections.map((s) => (
              <div key={s.header} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-gc-navy">
                  {s.header}
                </div>
                <ul className="divide-y divide-slate-100 text-xs max-h-60 overflow-y-auto">
                  {s.rows.length === 0 ? (
                    <li className="px-3.5 py-3 text-slate-400">No active streaks</li>
                  ) : (
                    s.rows.map((r) => (
                      <li key={r.label} className="px-3.5 py-1.5 flex justify-between gap-2 tabular-nums">
                        <span className="truncate">{r.label}</span>
                        <span className="whitespace-nowrap">
                          <strong className="text-gc-navy">{r.count}</strong>{' '}
                          <span className="text-slate-500 text-[11px]">{r.range}</span>
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
