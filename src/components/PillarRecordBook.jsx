import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, Filter, Trophy } from 'lucide-react';

const LIMITS = [
  { value: 10, label: 'Top 10' },
  { value: 25, label: 'Top 25' },
  { value: 50, label: 'Top 50' },
  { value: 100, label: 'Top 100' },
  { value: 9999, label: 'All' },
];

const CATEGORIES = [
  { id: 'pts', label: 'Points', short: 'PTS', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'ppg', label: 'Points Per Game', short: 'PPG', scopes: ['season', 'career'], kind: 'rate' },
  { id: 'fgm', label: 'Field Goals Made', short: 'FGM', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'fgPct', label: 'Field Goal %', short: 'FG%', scopes: ['game', 'season', 'career', 'team'], kind: 'pct', madeKey: 'fgm', attKey: 'fga' },
  { id: 'fgm3', label: '3-Pointers Made', short: '3PM', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'fg3Pct', label: '3-Point %', short: '3P%', scopes: ['game', 'season', 'career', 'team'], kind: 'pct', madeKey: 'fgm3', attKey: 'fga3' },
  { id: 'ftm', label: 'Free Throws Made', short: 'FTM', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'ftPct', label: 'Free Throw %', short: 'FT%', scopes: ['game', 'season', 'career', 'team'], kind: 'pct', madeKey: 'ftm', attKey: 'fta' },
  { id: 'treb', label: 'Rebounds', short: 'REB', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'rpg', label: 'Rebounds Per Game', short: 'RPG', scopes: ['season', 'career'], kind: 'rate' },
  { id: 'ast', label: 'Assists', short: 'AST', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'apg', label: 'Assists Per Game', short: 'APG', scopes: ['season', 'career'], kind: 'rate' },
  { id: 'stl', label: 'Steals', short: 'STL', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
  { id: 'blk', label: 'Blocks', short: 'BLK', scopes: ['game', 'season', 'career', 'team'], kind: 'total' },
];

function fmtPct3(ratio) {
  if (!Number.isFinite(ratio)) return '.---';
  if (ratio >= 1) return '1.000';
  if (ratio <= 0) return '.000';
  return ratio.toFixed(3).replace(/^0/, '');
}

function fmtValue(val, cat) {
  if (cat.kind === 'pct') return fmtPct3(val);
  if (cat.kind === 'rate') return Number(val || 0).toFixed(1);
  return String(Math.round(val || 0));
}

function applyTieAwareLimit(rows, limit) {
  if (!rows.length) return [];
  const sorted = [...rows].sort((a, b) => b.value - a.value);

  // Assign competition ranks (1, 2, 2, 4...)
  const withRanks = [];
  for (let i = 0; i < sorted.length; i++) {
    const val = sorted[i].value;
    const rankNum =
      i > 0 && Math.abs(val - sorted[i - 1].value) < 1e-9
        ? withRanks[i - 1].rankNum
        : i + 1;
    withRanks.push({ ...sorted[i], rankNum });
  }

  // Always include ties at the cutoff
  const cutoff = limit >= 9999 ? withRanks.length : limit;
  const sliced = withRanks.filter((r) => r.rankNum <= cutoff);

  const countByRank = {};
  for (const r of sliced) {
    countByRank[r.rankNum] = (countByRank[r.rankNum] || 0) + 1;
  }

  return sliced.map((r) => ({
    ...r,
    rankLabel: countByRank[r.rankNum] > 1 ? `${r.rankNum}T` : `${r.rankNum}`,
  }));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSidearmHtml(scopeLabel, sections, limitLabel, minimums) {
  const minNoteParts = [];
  if (minimums.minGp > 0) minNoteParts.push(`min. ${minimums.minGp} GP`);
  if (minimums.minFga > 0) minNoteParts.push(`min. ${minimums.minFga} FGA`);
  if (minimums.minFga3 > 0) minNoteParts.push(`min. ${minimums.minFga3} 3PA`);
  if (minimums.minFta > 0) minNoteParts.push(`min. ${minimums.minFta} FTA`);

  const blocks = sections.map((sec) => {
    const rowsHtml = sec.rows
      .map(
        (r) => `      <tr>
        <td style="text-align:center;font-weight:700;">${escapeHtml(r.rankLabel)}</td>
        <td>${escapeHtml(r.name)}</td>
        <td style="text-align:center;">${escapeHtml(r.context)}</td>
        <td style="text-align:right;font-weight:700;">${escapeHtml(r.displayValue)}</td>
        <td style="text-align:right;color:#475569;">${escapeHtml(r.detail || '')}</td>
      </tr>`
      )
      .join('\n');

    return `  <section style="margin-bottom:24px;">
    <h3 style="margin:0 0 8px 0;font-size:16px;border-bottom:2px solid #083344;padding-bottom:4px;color:#083344;">${escapeHtml(sec.cat.label)} (${escapeHtml(limitLabel)})</h3>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;">
          <th style="padding:6px 8px;text-align:center;width:54px;">Rank</th>
          <th style="padding:6px 8px;text-align:left;">Name</th>
          <th style="padding:6px 8px;text-align:center;">Season / Date</th>
          <th style="padding:6px 8px;text-align:right;">${escapeHtml(sec.cat.short)}</th>
          <th style="padding:6px 8px;text-align:right;">Detail</th>
        </tr>
      </thead>
      <tbody>
${rowsHtml}
      </tbody>
    </table>
  </section>`;
  });

  return `<div class="gc-wbb-record-book">
  <h2 style="margin:0 0 6px 0;color:#083344;">Gettysburg Women's Basketball — ${escapeHtml(scopeLabel)}</h2>
  ${minNoteParts.length ? `<p style="margin:0 0 16px 0;font-size:12px;color:#475569;">Qualifiers: ${escapeHtml(minNoteParts.join(' • '))}</p>` : ''}
${blocks.join('\n')}
</div>`;
}

export default function PillarRecordBook({
  games = [],
  playerGames = [],
}) {
  const [scope, setScope] = useState('season'); // 'game' | 'season' | 'career' | 'team'
  const [limit, setLimit] = useState(10);
  const [minGp, setMinGp] = useState(5);
  const [minFga, setMinFga] = useState(25);
  const [minFga3, setMinFga3] = useState(15);
  const [minFta, setMinFta] = useState(15);
  const [selectedCats, setSelectedCats] = useState([
    'pts',
    'ppg',
    'fgPct',
    'fgm3',
    'fg3Pct',
    'ftPct',
    'treb',
    'rpg',
    'ast',
    'stl',
    'blk',
  ]);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);

  const scopeCategories = useMemo(
    () => CATEGORIES.filter((c) => c.scopes.includes(scope)),
    [scope]
  );

  const targetPG = useMemo(
    () => playerGames.filter((pg) => !pg.isTeam && pg.isTargetTeam !== false),
    [playerGames]
  );

  const teamGames = useMemo(
    () => games.filter((g) => g.targetTotals && g.result),
    [games]
  );

  // Build aggregated records for active scope
  const aggregatedRows = useMemo(() => {
    if (scope === 'game') {
      return targetPG.map((pg) => ({
        name: pg.name || pg.playerKey,
        context: `${pg.displayDate || pg.isoDate || ''} vs ${pg.opponent || ''}`.trim(),
        gp: 1,
        ...pg,
      }));
    }

    if (scope === 'team') {
      return teamGames.map((g) => ({
        name: `vs. ${g.opponent || 'Opponent'}`,
        context: g.displayDate || g.isoDate || g.season || '',
        gp: 1,
        ...g.targetTotals,
        pts: g.targetScore ?? g.targetTotals?.pts ?? 0,
      }));
    }

    const byKey = new Map();
    for (const pg of targetPG) {
      const k =
        scope === 'season'
          ? `${pg.playerKey}__${pg.season || ''}`
          : pg.playerKey;
      if (!byKey.has(k)) {
        byKey.set(k, {
          name: pg.name || pg.playerKey,
          context: scope === 'season' ? pg.season || '' : new Set(),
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
      const acc = byKey.get(k);
      if (scope === 'career' && pg.season) acc.context.add(pg.season);
      if ((pg.gp || 0) > 0) acc.gp += 1;
      acc.pts += Number(pg.pts || 0);
      acc.fgm += Number(pg.fgm || 0);
      acc.fga += Number(pg.fga || 0);
      acc.fgm3 += Number(pg.fgm3 || 0);
      acc.fga3 += Number(pg.fga3 || 0);
      acc.ftm += Number(pg.ftm || 0);
      acc.fta += Number(pg.fta || 0);
      acc.treb += Number(pg.treb || 0);
      acc.ast += Number(pg.ast || 0);
      acc.stl += Number(pg.stl || 0);
      acc.blk += Number(pg.blk || 0);
    }

    return Array.from(byKey.values()).map((r) => {
      if (scope === 'career') {
        const yrs = Array.from(r.context).sort();
        const label =
          yrs.length === 0
            ? '—'
            : yrs.length === 1
              ? yrs[0]
              : `${yrs[0].slice(0, 4)}-${yrs[yrs.length - 1].slice(-2)}`;
        return { ...r, context: label };
      }
      return r;
    });
  }, [scope, targetPG, teamGames]);

  const sections = useMemo(() => {
    const activeCats = scopeCategories.filter((c) => selectedCats.includes(c.id));
    return activeCats.map((cat) => {
      const qualifying = [];
      for (const r of aggregatedRows) {
        let value = 0;
        let detail = '';

        if (cat.kind === 'total') {
          value = Number(r[cat.id] || 0);
          if (value <= 0) continue;
          if (scope !== 'game' && scope !== 'team') detail = `${r.gp} GP`;
        } else if (cat.kind === 'rate') {
          const minReq = scope === 'game' || scope === 'team' ? 1 : minGp;
          if (r.gp < minReq) continue;
          const baseKey = cat.id === 'ppg' ? 'pts' : cat.id === 'rpg' ? 'treb' : 'ast';
          value = r.gp > 0 ? Number(r[baseKey] || 0) / r.gp : 0;
          detail = `${r[baseKey]} in ${r.gp} GP`;
        } else if (cat.kind === 'pct') {
          const att = Number(r[cat.attKey] || 0);
          const made = Number(r[cat.madeKey] || 0);
          const req =
            scope === 'game' || scope === 'team'
              ? 1
              : cat.attKey === 'fga'
                ? minFga
                : cat.attKey === 'fga3'
                  ? minFga3
                  : minFta;
          if (att < req) continue;
          value = att > 0 ? made / att : 0;
          detail = `${made}-${att}`;
        }

        qualifying.push({
          name: r.name,
          context: r.context,
          value,
          displayValue: fmtValue(value, cat),
          detail,
        });
      }

      return {
        cat,
        rows: applyTieAwareLimit(qualifying, limit),
      };
    });
  }, [scope, scopeCategories, selectedCats, aggregatedRows, limit, minGp, minFga, minFga3, minFta]);

  const scopeLabels = {
    game: 'Single-Game Individual Records',
    season: 'Single-Season Individual Records',
    career: 'Career Individual Records',
    team: 'Team Single-Game Records',
  };

  const limitLabel = LIMITS.find((l) => l.value === limit)?.label || `Top ${limit}`;

  const sidearmHtml = useMemo(
    () =>
      buildSidearmHtml(scopeLabels[scope], sections, limitLabel, {
        minGp: scope === 'game' || scope === 'team' ? 0 : minGp,
        minFga: scope === 'game' || scope === 'team' ? 0 : minFga,
        minFga3: scope === 'game' || scope === 'team' ? 0 : minFga3,
        minFta: scope === 'game' || scope === 'team' ? 0 : minFta,
      }),
    [scope, sections, limitLabel, minGp, minFga, minFga3, minFta]
  );

  function toggleCategory(id) {
    setSelectedCats((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCopyHtml() {
    try {
      await navigator.clipboard.writeText(sidearmHtml);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setShowHtmlPreview(true);
    }
  }

  function handleDownloadHtml() {
    const blob = new Blob([sidearmHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wbb-${scope}-records-top${limit >= 9999 ? 'all' : limit}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* SCOPE TABS & EXPORT BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'game', label: 'Game Records' },
              { id: 'season', label: 'Season Records' },
              { id: 'career', label: 'Career Records' },
              { id: 'team', label: 'Team Records' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
                  scope === tab.id
                    ? 'bg-[#083344] text-[#22d3ee] border-[#083344]'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold bg-slate-50 text-[#083344]"
            >
              {LIMITS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label} (+ ties)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCopyHtml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#083344] hover:bg-[#0e4f68] text-white text-xs font-bold cursor-pointer"
            >
              {copiedHtml ? (
                <Check className="h-3.5 w-3.5 text-[#22d3ee]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#22d3ee]" />
              )}
              {copiedHtml ? 'Copied HTML' : 'Copy Sidearm HTML'}
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              .html
            </button>

            <button
              type="button"
              onClick={() => setShowHtmlPreview((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              title="Preview raw HTML"
            >
              <Code2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* MINIMUMS & CATEGORY PICKER */}
        <div className="border-t border-slate-100 pt-3 flex flex-col gap-3">
          {scope !== 'game' && scope !== 'team' && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-slate-600">
                <Filter className="h-3.5 w-3.5" />
                Minimums:
              </span>
              <label className="inline-flex items-center gap-1">
                <span>GP</span>
                <input
                  type="number"
                  min={0}
                  value={minGp}
                  onChange={(e) => setMinGp(Number(e.target.value) || 0)}
                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-center tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1">
                <span>FGA</span>
                <input
                  type="number"
                  min={0}
                  value={minFga}
                  onChange={(e) => setMinFga(Number(e.target.value) || 0)}
                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-center tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1">
                <span>3PA</span>
                <input
                  type="number"
                  min={0}
                  value={minFga3}
                  onChange={(e) => setMinFga3(Number(e.target.value) || 0)}
                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-center tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1">
                <span>FTA</span>
                <input
                  type="number"
                  min={0}
                  value={minFta}
                  onChange={(e) => setMinFta(Number(e.target.value) || 0)}
                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-center tabular-nums"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-slate-600 mr-1">Categories:</span>
            {scopeCategories.map((cat) => {
              const active = selectedCats.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`px-2 py-0.5 rounded-md border font-semibold cursor-pointer transition ${
                    active
                      ? 'bg-cyan-100 text-[#083344] border-cyan-300'
                      : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
                  }`}
                >
                  {cat.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* OPTIONAL RAW HTML PREVIEW */}
      {showHtmlPreview && (
        <div className="bg-slate-900 text-cyan-200 rounded-xl p-4 shadow overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#22d3ee]">
              Sidearm HTML Preview
            </span>
            <button
              type="button"
              onClick={() => setShowHtmlPreview(false)}
              className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
            >
              Close
            </button>
          </div>
          <pre className="text-[11px] font-mono overflow-x-auto max-h-64 whitespace-pre-wrap">
            {sidearmHtml}
          </pre>
        </div>
      )}

      {/* RECORD TABLES */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {sections.map((sec) => (
          <div
            key={sec.cat.id}
            className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
          >
            <div className="bg-[#083344] text-white px-4 py-2.5 border-b-2 border-[#22d3ee] flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider">
                {sec.cat.label}
              </h3>
              <span className="text-[11px] text-[#22d3ee] font-semibold">
                {limitLabel} ({sec.rows.length} rows)
              </span>
            </div>

            {sec.rows.length === 0 ? (
              <div className="p-5 text-xs text-slate-500 text-center">
                No entries meet the current minimums.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                      <th className="py-2 px-2 text-center w-12">Rank</th>
                      <th className="py-2 px-2 text-left">Name</th>
                      <th className="py-2 px-2 text-center">Season / Date</th>
                      <th className="py-2 px-2 text-right">{sec.cat.short}</th>
                      <th className="py-2 px-2 text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sec.rows.map((r, i) => (
                      <tr key={`${sec.cat.id}_${i}`} className="hover:bg-cyan-50/40">
                        <td className="py-2 px-2 text-center font-bold text-[#083344]">
                          {r.rankLabel}
                        </td>
                        <td className="py-2 px-2 font-semibold text-slate-900">{r.name}</td>
                        <td className="py-2 px-2 text-center text-slate-600">{r.context}</td>
                        <td className="py-2 px-2 text-right font-extrabold text-[#083344]">
                          {r.displayValue}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-500">{r.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
