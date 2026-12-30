import React, { useMemo, useState } from 'react';
import { ArrowLeft, Volume2 } from 'lucide-react';
import {
  compareJersey,
  formatOpponentLabel,
  formatPct,
  formatPerGame,
} from '../utils/formatters.js';

export default function PillarIndividual({
  roster,
  playerGames,
  selectedPlayerKey,
  onSelectPlayer,
}) {
  const [sortCol, setSortCol] = useState('ppg');
  const [sortDir, setSortDir] = useState('desc');

  const rosterByKey = useMemo(() => {
    const m = new Map();
    for (const p of roster) m.set(p.playerKey, p);
    return m;
  }, [roster]);

  const seasonTotals = useMemo(() => {
    const map = new Map();
    for (const pg of playerGames) {
      if (pg.isTeam || !pg.isTargetTeam || pg.gp <= 0) continue;
      if (!map.has(pg.playerKey)) {
        const bio = rosterByKey.get(pg.playerKey) || {};
        map.set(pg.playerKey, {
          playerKey: pg.playerKey,
          uni: bio.no || pg.uni,
          name: bio.name || pg.name,
          year: bio.year || '',
          position: bio.position || pg.pos || '',
          gp: 0,
          gs: 0,
          min: 0,
          fgm: 0,
          fga: 0,
          fgm3: 0,
          fga3: 0,
          ftm: 0,
          fta: 0,
          oreb: 0,
          dreb: 0,
          treb: 0,
          pf: 0,
          ast: 0,
          to: 0,
          stl: 0,
          blk: 0,
          pts: 0,
        });
      }
      const acc = map.get(pg.playerKey);
      acc.gp += pg.gp || 0;
      acc.gs += pg.gs || 0;
      acc.min += pg.min || 0;
      acc.fgm += pg.fgm || 0;
      acc.fga += pg.fga || 0;
      acc.fgm3 += pg.fgm3 || 0;
      acc.fga3 += pg.fga3 || 0;
      acc.ftm += pg.ftm || 0;
      acc.fta += pg.fta || 0;
      acc.oreb += pg.oreb || 0;
      acc.dreb += pg.dreb || 0;
      acc.treb += pg.treb || 0;
      acc.pf += pg.pf || 0;
      acc.ast += pg.ast || 0;
      acc.to += pg.to || 0;
      acc.stl += pg.stl || 0;
      acc.blk += pg.blk || 0;
      acc.pts += pg.pts || 0;
    }

    return Array.from(map.values()).map((r) => ({
      ...r,
      ppg: r.gp > 0 ? r.pts / r.gp : 0,
      rpg: r.gp > 0 ? r.treb / r.gp : 0,
      apg: r.gp > 0 ? r.ast / r.gp : 0,
      mpg: r.gp > 0 ? r.min / r.gp : 0,
      fgPctNum: r.fga > 0 ? r.fgm / r.fga : -1,
      fg3PctNum: r.fga3 > 0 ? r.fgm3 / r.fga3 : -1,
      ftPctNum: r.fta > 0 ? r.ftm / r.fta : -1,
    }));
  }, [playerGames, rosterByKey]);

  const sortedTotals = useMemo(() => {
    const arr = [...seasonTotals];
    arr.sort((a, b) => {
      if (sortCol === 'uni') {
        const cmp = compareJersey(a.uni, b.uni);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      if (sortCol === 'name') {
        const cmp = a.name.localeCompare(b.name);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const av = a[sortCol] ?? 0;
      const bv = b[sortCol] ?? 0;
      return sortDir === 'asc' ? av - bv : bv - av;
    });
    return arr;
  }, [seasonTotals, sortCol, sortDir]);

  function handleSort(col) {
    if (sortCol === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'name' || col === 'uni' ? 'asc' : 'desc');
    }
  }

  function SortHeader({ col, label, align = 'right' }) {
    const active = sortCol === col;
    return (
      <th
        onClick={() => handleSort(col)}
        className={`py-2 px-2 cursor-pointer select-none hover:text-gc-navy transition ${
          align === 'left' ? 'text-left' : 'text-right'
        } ${active ? 'text-gc-navy underline decoration-gc-orange decoration-2 underline-offset-4' : ''}`}
      >
        {label}
        {active ? (sortDir === 'desc' ? ' ▼' : ' ▲') : ''}
      </th>
    );
  }

  // Player Profile & Game Log View (wired to Global Nav Search!)
  if (selectedPlayerKey) {
    const bio = rosterByKey.get(selectedPlayerKey) || {};
    const logs = playerGames
      .filter((pg) => pg.playerKey === selectedPlayerKey && !pg.isTeam && pg.gp > 0)
      .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));
    const agg = seasonTotals.find((r) => r.playerKey === selectedPlayerKey);

    const highs = logs.reduce(
      (h, g) => ({
        pts: Math.max(h.pts, g.pts),
        treb: Math.max(h.treb, g.treb),
        ast: Math.max(h.ast, g.ast),
        stl: Math.max(h.stl, g.stl),
        blk: Math.max(h.blk, g.blk),
        fgm3: Math.max(h.fgm3, g.fgm3),
      }),
      { pts: 0, treb: 0, ast: 0, stl: 0, blk: 0, fgm3: 0 }
    );

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onSelectPlayer(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gc-navy hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Season Leaders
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

        {/* Quick Highs Strip */}
        {logs.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {[
              ['High PTS', highs.pts],
              ['High REB', highs.treb],
              ['High AST', highs.ast],
              ['High 3FG', highs.fgm3],
              ['High STL', highs.stl],
              ['High BLK', highs.blk],
            ].map(([label, val]) => (
              <div key={label} className="bg-white rounded-lg border border-slate-200 p-3 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-500">{label}</div>
                <div className="text-lg font-black text-gc-navy tabular-nums">{val}</div>
              </div>
            ))}
          </div>
        )}

        {/* Game Log */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gc-navy">Game-by-Game Log ({logs.length} GP)</h3>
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
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="py-8 text-center text-slate-500">
                      No games played in ingested XMLs yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((g) => (
                    <tr key={g.id} className="hover:bg-blue-50/40">
                      <td className="py-2 px-3 text-left text-slate-600">{g.displayDate}</td>
                      <td className="py-2 px-3 text-left font-medium text-slate-900">
                        {formatOpponentLabel(g.opponent, g.locationType)}
                      </td>
                      <td className="py-2 px-2 text-center">{g.gs ? '*' : ''}</td>
                      <td className="py-2 px-2">{g.min}</td>
                      <td className="py-2 px-2">
                        {g.fgm}-{g.fga}
                      </td>
                      <td className="py-2 px-2">
                        {g.fgm3}-{g.fga3}
                      </td>
                      <td className="py-2 px-2">
                        {g.ftm}-{g.fta}
                      </td>
                      <td className="py-2 px-2">
                        {g.oreb}-{g.dreb}
                      </td>
                      <td className="py-2 px-2 font-semibold">{g.treb}</td>
                      <td className="py-2 px-2">{g.pf}</td>
                      <td className="py-2 px-2">{g.ast}</td>
                      <td className="py-2 px-2">{g.to}</td>
                      <td className="py-2 px-2">{g.blk}</td>
                      <td className="py-2 px-2">{g.stl}</td>
                      <td className="py-2 px-3 font-bold text-gc-navy">{g.pts}</td>
                    </tr>
                  ))
                )}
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
            Click any column header to sort or click a player name for their game log &amp; highs.
            (Career highs, superlatives &amp; streaks expand in Phase 2.)
          </p>
        </div>
      </div>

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
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(r.playerKey)}
                        className="font-semibold text-gc-navy hover:underline"
                      >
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
    </div>
  );
}
