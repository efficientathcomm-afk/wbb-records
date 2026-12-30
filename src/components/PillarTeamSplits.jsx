import React, { useMemo } from 'react';
import { formatOpponentLabel, formatPct, formatRecordPct } from '../utils/formatters.js';

function tally(games, pred) {
  let w = 0;
  let l = 0;
  for (const g of games) {
    if (!pred(g)) continue;
    if (g.result === 'W') w += 1;
    else if (g.result === 'L') l += 1;
  }
  return { w, l, pct: formatRecordPct(w, l) };
}

export default function PillarTeamSplits({ games }) {
  const sortedGames = useMemo(
    () => [...games].sort((a, b) => (a.isoDate || '').localeCompare(b.isoDate || '')),
    [games]
  );

  const splits = useMemo(() => {
    const leadAfterQ = (g, qIdx) => {
      const gc = (g.targetLinescore?.quarters || []).slice(0, qIdx + 1).reduce((a, b) => a + b, 0);
      const op = (g.oppLinescore?.quarters || []).slice(0, qIdx + 1).reduce((a, b) => a + b, 0);
      return gc - op;
    };

    return [
      { label: 'Overall', ...tally(games, () => true) },
      { label: 'Home', ...tally(games, (g) => g.locationType === 'H') },
      { label: 'Away', ...tally(games, (g) => g.locationType === 'A') },
      { label: 'Neutral', ...tally(games, (g) => g.locationType === 'N') },
      { label: 'Centennial Conf (CC)', ...tally(games, (g) => g.isConference) },
      { label: 'In Overtime', ...tally(games, (g) => g.otCount > 0) },
      { label: 'Against Ranked', ...tally(games, (g) => Boolean(g.opponentRank)) },
      { label: 'Scoring First', ...tally(games, (g) => g.firstPoints === 'GC') },
      { label: 'Opp Scores First', ...tally(games, (g) => g.firstPoints === 'Opp') },
      { label: 'Leading After Q1', ...tally(games, (g) => leadAfterQ(g, 0) > 0) },
      { label: 'Leading at Halftime', ...tally(games, (g) => leadAfterQ(g, 1) > 0) },
      { label: 'Leading After Q3', ...tally(games, (g) => leadAfterQ(g, 2) > 0) },
      {
        label: 'Shooting Better %',
        ...tally(
          games,
          (g) =>
            g.targetTotals.fga > 0 &&
            g.oppTotals.fga > 0 &&
            g.targetTotals.fgm / g.targetTotals.fga > g.oppTotals.fgm / g.oppTotals.fga
        ),
      },
      {
        label: 'More Rebounds',
        ...tally(games, (g) => g.targetTotals.treb > g.oppTotals.treb),
      },
      {
        label: 'Fewer Turnovers',
        ...tally(games, (g) => g.targetTotals.to < g.oppTotals.to),
      },
      {
        label: 'More FT Attempts',
        ...tally(games, (g) => g.targetTotals.fta > g.oppTotals.fta),
      },
      { label: '4+ With 10+ Pts', ...tally(games, (g) => (g.count10Pts || 0) >= 4) },
      { label: 'Decided by 20+', ...tally(games, (g) => Math.abs(g.targetScore - g.oppScore) >= 20) },
    ];
  }, [games]);

  const overall = splits[0];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gc-navy">Team Splits &amp; Game Log</h2>
          <p className="text-xs text-slate-500">
            Live Phase 1 <strong>Record When</strong> preview computed from ingested XML games
            (full matrix + Team Last Time &amp; Superlatives land in Phase 2).
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-lg bg-gc-navy text-white text-right">
          <div className="text-[10px] uppercase tracking-wider text-blue-200">Overall Record</div>
          <div className="text-lg font-black tabular-nums leading-tight">
            {overall.w}-{overall.l}{' '}
            <span className="text-gc-orange text-sm">({overall.pct})</span>
          </div>
        </div>
      </div>

      {/* Record When Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {splits.map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-lg border border-slate-200 px-3 py-2.5 shadow-sm"
          >
            <div className="text-[11px] font-semibold text-slate-500 truncate">{s.label}</div>
            <div className="text-base font-bold text-gc-navy tabular-nums mt-0.5">
              {s.w}-{s.l}
              <span className="text-xs font-medium text-slate-500 ml-1">({s.pct})</span>
            </div>
          </div>
        ))}
      </div>

      {/* GameData Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gc-navy">Team GameData Log</h3>
          <span className="text-xs text-slate-500">{sortedGames.length} games</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right tabular-nums whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 text-left">Date</th>
                <th className="py-2 px-3 text-left">Opponent</th>
                <th className="py-2 px-2 text-center">Res</th>
                <th className="py-2 px-2 text-center">Score</th>
                <th className="py-2 px-2">Mar</th>
                <th className="py-2 px-2">Q1-Q2-Q3-Q4</th>
                <th className="py-2 px-2">FG%</th>
                <th className="py-2 px-2">Opp FG%</th>
                <th className="py-2 px-2">3FG</th>
                <th className="py-2 px-2">FT</th>
                <th className="py-2 px-2">Reb</th>
                <th className="py-2 px-2">Ast</th>
                <th className="py-2 px-2">TO</th>
                <th className="py-2 px-2">Stl</th>
                <th className="py-2 px-2">Blk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedGames.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-8 text-center text-slate-500">
                    Import XML games in Pillar 2 to populate Team Splits.
                  </td>
                </tr>
              ) : (
                sortedGames.map((g) => {
                  const margin = g.targetScore - g.oppScore;
                  return (
                    <tr key={g.gameId} className="hover:bg-blue-50/40">
                      <td className="py-2 px-3 text-left text-slate-600">{g.displayDate}</td>
                      <td className="py-2 px-3 text-left font-semibold text-slate-900">
                        {formatOpponentLabel(g.opponent, g.locationType)}
                        {g.isConference && (
                          <span className="ml-1 text-[10px] font-bold text-gc-navy">*</span>
                        )}
                      </td>
                      <td
                        className={`py-2 px-2 text-center font-bold ${
                          g.result === 'W' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {g.result}
                      </td>
                      <td className="py-2 px-2 text-center font-bold">
                        {g.targetScore}-{g.oppScore}
                      </td>
                      <td className="py-2 px-2 font-medium">
                        {margin > 0 ? `+${margin}` : margin}
                      </td>
                      <td className="py-2 px-2 text-slate-600">
                        {(g.targetLinescore?.quarters || []).join('-')}
                      </td>
                      <td className="py-2 px-2 font-semibold">
                        {formatPct(g.targetTotals.fgm, g.targetTotals.fga)}
                      </td>
                      <td className="py-2 px-2 text-slate-600">
                        {formatPct(g.oppTotals.fgm, g.oppTotals.fga)}
                      </td>
                      <td className="py-2 px-2">
                        {g.targetTotals.fgm3}-{g.targetTotals.fga3}
                      </td>
                      <td className="py-2 px-2">
                        {g.targetTotals.ftm}-{g.targetTotals.fta}
                      </td>
                      <td className="py-2 px-2">{g.targetTotals.treb}</td>
                      <td className="py-2 px-2">{g.targetTotals.ast}</td>
                      <td className="py-2 px-2">{g.targetTotals.to}</td>
                      <td className="py-2 px-2">{g.targetTotals.stl}</td>
                      <td className="py-2 px-2">{g.targetTotals.blk}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
