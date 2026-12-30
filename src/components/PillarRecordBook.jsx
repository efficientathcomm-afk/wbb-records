import React, { useState } from 'react';
import { Check, Copy, FileSpreadsheet, History, Trophy } from 'lucide-react';
import { formatPct, formatPerGame } from '../utils/formatters.js';

export default function PillarRecordBook({ roster, playerGames, games }) {
  const [copied, setCopied] = useState(false);

  function copySeasonTotalsTsv() {
    const bioMap = new Map(roster.map((p) => [p.playerKey, p]));
    const totals = new Map();
    for (const pg of playerGames) {
      if (pg.isTeam || !pg.isTargetTeam || pg.gp <= 0) continue;
      if (!totals.has(pg.playerKey)) {
        const bio = bioMap.get(pg.playerKey) || {};
        totals.set(pg.playerKey, {
          uni: bio.no || pg.uni,
          name: bio.name || pg.name,
          gp: 0,
          pts: 0,
          fgm: 0,
          fga: 0,
          fgm3: 0,
          fga3: 0,
          ftm: 0,
          fta: 0,
          treb: 0,
          ast: 0,
          stl: 0,
          blk: 0,
        });
      }
      const a = totals.get(pg.playerKey);
      a.gp += pg.gp;
      a.pts += pg.pts;
      a.fgm += pg.fgm;
      a.fga += pg.fga;
      a.fgm3 += pg.fgm3;
      a.fga3 += pg.fga3;
      a.ftm += pg.ftm;
      a.fta += pg.fta;
      a.treb += pg.treb;
      a.ast += pg.ast;
      a.stl += pg.stl;
      a.blk += pg.blk;
    }

    const rows = Array.from(totals.values()).sort((a, b) => b.pts - a.pts);
    const header = ['Player', 'GP', 'PTS', 'PPG', 'FG%', '3FG', '3FG%', 'FT%', 'REB', 'AST', 'STL', 'BLK'].join('\t');
    const body = rows.map((r) =>
      [
        `${r.uni} • ${r.name}`,
        r.gp,
        r.pts,
        formatPerGame(r.pts, r.gp),
        formatPct(r.fgm, r.fga),
        r.fgm3,
        formatPct(r.fgm3, r.fga3),
        formatPct(r.ftm, r.fta),
        r.treb,
        r.ast,
        r.stl,
        r.blk,
      ].join('\t')
    );

    navigator.clipboard.writeText([header, ...body].join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gc-navy">Record Book &amp; InDesign TSV Exports</h2>
          <p className="text-xs text-slate-500">
            Phase 1 includes live Season Totals TSV export for Adobe InDesign. Full historical
            Top-25 records and H2H series ship in Phase 2–3.
          </p>
        </div>
        <button
          type="button"
          onClick={copySeasonTotalsTsv}
          disabled={games.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-gc-navy text-white hover:bg-gc-navyLight disabled:opacity-40 transition"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied TSV!' : 'Copy Season Totals TSV'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-gc-navy flex items-center justify-center">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Phase 2: All 13 InDesign TSV Reports</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Automated tab-delimited copy buttons matching your exact Drive templates: Season/Career
            Totals, Highs (`2x` ties + `"Same"`), Superlatives, Individual &amp; Team Last Time,
            Current/Longest Streaks, and Record When.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <div className="w-9 h-9 rounded-lg bg-orange-50 text-orange-700 flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Phase 3: Historical CSV Importers</h3>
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
          <h3 className="font-bold text-sm text-slate-900">Phase 3: Top-25 &amp; Series H2H Hub</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Single-Game, Season, and Career Top-25 leaderboards with tie notation (<code>11T</code>)
            plus interactive Opponent Series History with All / Neutral / CC / Postseason / Coach
            splits.
          </p>
        </div>
      </div>
    </div>
  );
}
