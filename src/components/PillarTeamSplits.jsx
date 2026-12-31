import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { formatOpponentLabel, formatPct } from '../utils/formatters.js';
import {
  computeTeamLastTime,
  computeTeamSuperlatives,
} from '../utils/reportsEngine.js';
import {
  buildRecordWhenThreeCol,
  buildRecordWhenTsv,
  buildTeamLastTimeTsv,
  buildTeamSuperlativesTsv,
  copyTextToClipboard,
  downloadTsvFile,
} from '../utils/tsvExporter.js';

const SUB_TABS = [
  { id: 'record_when', label: 'Record When Matrix' },
  { id: 'superlatives', label: 'Team Superlatives' },
  { id: 'last_time', label: 'Team Last Time' },
  { id: 'gamelog', label: 'GameData Log' },
];

export default function PillarTeamSplits({
  games = [],
  currentSeason = '2026-27',
  currentCoach = 'Nate Davis',
  allTimeGames = null,
}) {
  const [tab, setTab] = useState('record_when');
  const [copiedId, setCopiedId] = useState(null);
  const [selectedCoach, setSelectedCoach] = useState(currentCoach);

  const coachOptions = useMemo(() => {
    const source =
      Array.isArray(allTimeGames) && allTimeGames.length > 0 ? allTimeGames : games;
    const set = new Set();
    if (currentCoach) set.add(currentCoach);
    for (const g of source) {
      const c = String(g.coach || '').trim();
      if (c) set.add(c);
    }
    return Array.from(set).sort();
  }, [games, allTimeGames, currentCoach]);

  const hasCoachTags = useMemo(() => {
    const source =
      Array.isArray(allTimeGames) && allTimeGames.length > 0 ? allTimeGames : games;
    return source.some((g) => String(g.coach || '').trim().length > 0);
  }, [games, allTimeGames]);

  const usingExternalAllTime = Array.isArray(allTimeGames) && allTimeGames.length > 0;

  const sortedGames = useMemo(
    () => [...games].sort((a, b) => (a.isoDate || '').localeCompare(b.isoDate || '')),
    [games]
  );

  const recordWhenRows = useMemo(
    () => buildRecordWhenThreeCol(games, currentSeason, selectedCoach, allTimeGames),
    [games, currentSeason, selectedCoach, allTimeGames]
  );
  const superlativeRows = useMemo(
    () => computeTeamSuperlatives(games, currentSeason),
    [games, currentSeason]
  );
  const lastTimeRows = useMemo(() => computeTeamLastTime(games), [games]);

  const overall = recordWhenRows[0]?.season || { w: 0, l: 0, pct: '.---' };

  async function handleCopy(id, text) {
    await copyTextToClipboard(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function renderExportButtons(id, filename, builder) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleCopy(id, builder())}
          disabled={games.length === 0 && !usingExternalAllTime}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gc-navy text-white hover:bg-gc-navyLight disabled:opacity-40 transition"
        >
          {copiedId === id ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedId === id ? 'Copied TSV!' : 'Copy TSV'}
        </button>
        <button
          type="button"
          onClick={() => downloadTsvFile(filename, builder())}
          disabled={games.length === 0 && !usingExternalAllTime}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 disabled:opacity-40 transition"
          title={`Download ${filename}`}
        >
          <Download className="w-3.5 h-3.5" />
          .tsv
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gc-navy">Team Splits &amp; Broadcast Reports</h2>
          <p className="text-xs text-slate-500">
            3-column <strong>Record When</strong> matrix ({currentSeason} | Coach | All-Time),{' '}
            <strong>Team Superlatives</strong>, and <strong>Last Time</strong> reports with one-click InDesign TSV exports.
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-lg bg-gc-navy text-white text-right">
          <div className="text-[10px] uppercase tracking-wider text-blue-200">{currentSeason} Record</div>
          <div className="text-lg font-black tabular-nums leading-tight">
            {overall.w}-{overall.l}{' '}
            <span className="text-gc-orange text-sm">({overall.pct})</span>
          </div>
        </div>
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

      {/* 3-COLUMN RECORD WHEN MATRIX */}
      {tab === 'record_when' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gc-navy">
                Record When Matrix (Season | Coach | All-Time)
              </h3>
              <p className="text-[11px] text-slate-500">
                Matches <code>Record When Report.tsv</code> &bull;{' '}
                {usingExternalAllTime
                  ? 'All-Time column synced from alltime_results'
                  : 'All-Time column uses all loaded XML games until alltime_results is imported'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {coachOptions.length > 1 ? (
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  Coach:
                  <select
                    value={selectedCoach}
                    onChange={(e) => setSelectedCoach(e.target.value)}
                    className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    {coachOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="text-[11px] font-semibold px-2 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                  Coach: {selectedCoach}
                </span>
              )}
              {renderExportButtons('record_when', 'Record When Report.tsv', () =>
                buildRecordWhenTsv(games, currentSeason, selectedCoach, allTimeGames)
              )}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase sticky top-0">
                <tr>
                  <th className="py-2 px-4">Situation</th>
                  <th className="py-2 px-4 text-right">{currentSeason}</th>
                  <th className="py-2 px-4 text-right">Under {selectedCoach}</th>
                  <th className="py-2 px-4 text-right">All-Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recordWhenRows.map((r) => (
                  <tr
                    key={r.label}
                    className={
                      r.label === 'Overall'
                        ? 'bg-cyan-50/50 font-semibold hover:bg-cyan-50'
                        : 'hover:bg-blue-50/40'
                    }
                  >
                    <td className="py-1.5 px-4 font-medium text-slate-800">{r.label}</td>
                    <td className="py-1.5 px-4 text-right font-semibold text-gc-navy">
                      {r.season.text}
                    </td>
                    <td className="py-1.5 px-4 text-right font-medium text-slate-700">
                      {r.coach.text}
                    </td>
                    <td className="py-1.5 px-4 text-right text-slate-600">
                      {r.allTime.text}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!hasCoachTags && !usingExternalAllTime && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
              Note: Loaded XML games do not yet carry individual <code>coach</code> tags, so{' '}
              <strong>Under {selectedCoach}</strong> and <strong>All-Time</strong> currently mirror all loaded games. Importing <em>Master All-Time Results</em> will populate distinct Coach tenure and program All-Time splits automatically.
            </div>
          )}
        </div>
      )}

      {/* TEAM SUPERLATIVES */}
      {tab === 'superlatives' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gc-navy">Team Superlatives ({currentSeason})</h3>
              <p className="text-[11px] text-slate-500">Matches <code>Superlative Report.tsv</code></p>
            </div>
            {renderExportButtons('team_sup', 'Superlative Report.tsv', () =>
              buildTeamSuperlativesTsv(games, currentSeason)
            )}
          </div>
          {superlativeRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Import XML games in Pillar 2 to generate team superlatives.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[65vh]">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase sticky top-0">
                  <tr>
                    <th className="py-2 px-4">Category</th>
                    <th className="py-2 px-3 text-right">Mark</th>
                    <th className="py-2 px-4">Game</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {superlativeRows.map((r) => (
                    <tr key={r.label} className="hover:bg-blue-50/40">
                      <td className="py-1.5 px-4 font-medium text-slate-800">{r.label}</td>
                      <td className="py-1.5 px-3 text-right font-bold text-gc-navy">{r.value}</td>
                      <td className="py-1.5 px-4 text-slate-600">{r.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TEAM LAST TIME */}
      {tab === 'last_time' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gc-navy">Team Last Time Report</h3>
              <p className="text-[11px] text-slate-500">Matches <code>Last Time Report.tsv</code></p>
            </div>
            {renderExportButtons('team_lt', 'Last Time Report.tsv', () => buildTeamLastTimeTsv(games))}
          </div>
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase sticky top-0">
                <tr>
                  <th className="py-2 px-4">Milestone</th>
                  <th className="py-2 px-3 text-right">Value</th>
                  <th className="py-2 px-4">Last Occurrence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lastTimeRows.map((r) => (
                  <tr key={r.label} className="hover:bg-blue-50/40">
                    <td className="py-1.5 px-4 font-medium text-slate-800">{r.label}</td>
                    <td className="py-1.5 px-3 text-right font-bold text-gc-navy">{r.value || '—'}</td>
                    <td className="py-1.5 px-4 text-slate-600">{r.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GAMEDATA LOG */}
      {tab === 'gamelog' && (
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
                          {g.isConference && <span className="ml-1 text-[10px] font-bold text-gc-navy">*</span>}
                        </td>
                        <td className={`py-2 px-2 text-center font-bold ${g.result === 'W' ? 'text-emerald-700' : 'text-red-700'}`}>
                          {g.result}
                        </td>
                        <td className="py-2 px-2 text-center font-bold">
                          {g.targetScore}-{g.oppScore}
                        </td>
                        <td className="py-2 px-2 font-medium">{margin > 0 ? `+${margin}` : margin}</td>
                        <td className="py-2 px-2 text-slate-600">{(g.targetLinescore?.quarters || []).join('-')}</td>
                        <td className="py-2 px-2 font-semibold">{formatPct(g.targetTotals.fgm, g.targetTotals.fga)}</td>
                        <td className="py-2 px-2 text-slate-600">{formatPct(g.oppTotals.fgm, g.oppTotals.fga)}</td>
                        <td className="py-2 px-2">{g.targetTotals.fgm3}-{g.targetTotals.fga3}</td>
                        <td className="py-2 px-2">{g.targetTotals.ftm}-{g.targetTotals.fta}</td>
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
      )}
    </div>
  );
}
