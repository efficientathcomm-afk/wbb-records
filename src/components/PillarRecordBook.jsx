import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet, History, Trophy } from 'lucide-react';
import { computeTopRecords } from '../utils/reportsEngine.js';
import {
  ALL_13_REPORTS,
  copyTextToClipboard,
  downloadTsvFile,
  generateReportTsv,
} from '../utils/tsvExporter.js';

export default function PillarRecordBook({ roster, playerGames, games, currentSeason = '2026-27' }) {
  const [tab, setTab] = useState('exports');
  const [copiedId, setCopiedId] = useState(null);

  const ctx = useMemo(
    () => ({ games, playerGames, roster, currentSeason }),
    [games, playerGames, roster, currentSeason]
  );

  const seasonRecords = useMemo(() => computeTopRecords(playerGames, roster, 'season', 25), [playerGames, roster]);
  const careerRecords = useMemo(() => computeTopRecords(playerGames, roster, 'career', 25), [playerGames, roster]);

  async function handleCopyReport(reportId) {
    const tsv = generateReportTsv(reportId, ctx);
    await copyTextToClipboard(tsv);
    setCopiedId(reportId);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function handleDownloadReport(report) {
    const tsv = generateReportTsv(report.id, ctx);
    downloadTsvFile(report.filename, tsv);
  }

  function renderRecordsGrid(sections) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {sections.map((s) => (
          <div key={s.header} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-gc-navy">
              {s.header}
            </div>
            <ul className="divide-y divide-slate-100 text-xs max-h-72 overflow-y-auto tabular-nums">
              {s.rows.length === 0 ? (
                <li className="px-3.5 py-4 text-slate-400 text-center">No entries yet</li>
              ) : (
                s.rows.map((r, idx) => (
                  <li key={`${r.name}-${idx}`} className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 text-[11px] font-bold text-slate-400 shrink-0">{r.rank}</span>
                      <span className="font-medium text-slate-800 truncate">{r.name}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-gc-navy">{r.value}</span>
                      <span className="text-[10px] text-slate-400 ml-1.5">{r.span}</span>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gc-navy">Record Book &amp; All 13 InDesign TSV Exports</h2>
          <p className="text-xs text-slate-500">
            One-click tab-delimited copy &amp; download matching every legacy <code>.tsv</code> template in your WBB Drive folder.
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'exports', label: 'All 13 TSV Exports' },
          { id: 'season_rec', label: 'Season Records (Top 25)' },
          { id: 'career_rec', label: 'Career Records (Top 25)' },
          { id: 'roadmap', label: 'Phase 3 Historical Import' },
        ].map((t) => (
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

      {/* ALL 13 TSV EXPORTS HUB */}
      {tab === 'exports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_13_REPORTS.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
            >
              <div>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mb-1.5 ${
                    r.category === 'Team'
                      ? 'bg-blue-100 text-gc-navy'
                      : r.category === 'Individual'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {r.category}
                </span>
                <h3 className="text-sm font-bold text-slate-900">{r.label}</h3>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">{r.filename}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleCopyReport(r.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gc-navy text-white hover:bg-gc-navyLight transition"
                >
                  {copiedId === r.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === r.id ? 'Copied!' : 'Copy TSV'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadReport(r)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  .tsv
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'season_rec' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => handleCopyReport('season_records')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gc-navy text-white hover:bg-gc-navyLight"
            >
              {copiedId === 'season_records' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'season_records' ? 'Copied!' : 'Copy Season Records TSV'}
            </button>
          </div>
          {renderRecordsGrid(seasonRecords)}
        </div>
      )}

      {tab === 'career_rec' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => handleCopyReport('career_records')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gc-navy text-white hover:bg-gc-navyLight"
            >
              {copiedId === 'career_records' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'career_records' ? 'Copied!' : 'Copy Career Records TSV'}
            </button>
          </div>
          {renderRecordsGrid(careerRecords)}
        </div>
      )}

      {tab === 'roadmap' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
            <div className="w-9 h-9 rounded-lg bg-orange-50 text-orange-700 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">Historical CSV / Sheet Importers</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              One-time import pipelines for <code>GameData</code> (2000–present),{' '}
              <code>Pre 2000 WBSK Stats</code>, <code>W Basketball Honors</code>, and{' '}
              <code>W Basketball Postseason</code> back to 1945–46.
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">Opponent Series H2H Hub</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Interactive Head-to-Head Dashboard matching <code>W Basketball Dashboard</code> across
              All Games, Neutral, Centennial, Postseason, and Coach Nate Davis splits.
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-gc-navy flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">Postseason &amp; Honors Archive</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Centennial Conference &amp; NCAA Tournament appearances, seeds, OT games, plus
              All-Conference, All-Region, All-America, and Academic honor trackers.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
