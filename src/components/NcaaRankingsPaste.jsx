import React, { useEffect, useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  Check,
  Database,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  loadNcaaRankings,
  parseNcaaRankingText,
  rankingsToTsv,
  saveNcaaRankings,
} from '../utils/rankingsStorage.js';

const SAMPLE_TEAM_PASTE = [
  'Statistic\tNational Rank\tConference Rank\tValue',
  'Assist/Turnover Ratio (414 ranked)\t39\t1\t1.07',
  'Assists Per Game (414 ranked)\t76\t2\t14.8',
  'Bench Points Per Game (413 ranked)\t11\t1\t34.8',
  'Field Goal Percentage (414 ranked)\t68\t1\t41.5',
  'Free Throw Percentage (414 ranked)\t1\t1\t81.0',
  'Scoring Margin (414 ranked)\t18\t2\t23.3',
  'Scoring Offense (414 ranked)\t18\t1\t76.3',
  'Turnover Margin (414 ranked)\t25\t1\t8.56',
].join('\n');

const SAMPLE_IND_PASTE = [
  'Statistic\tPlayer\tNational Rank\tConference Rank\tValue',
  "Points Per Game (250 ranked)\tAva O'Neil\t142\t4\t15.2",
  "Free Throw Percentage (250 ranked)\tAva O'Neil\t18\t1\t88.4",
].join('\n');

function isTop25(rankStr) {
  const cleaned = String(rankStr || '').replace(/[^0-9]/g, '');
  const n = parseInt(cleaned, 10);
  return !Number.isNaN(n) && n >= 1 && n <= 25;
}

export default function NcaaRankingsPaste({ seasonId = '2026-27', onSaved }) {
  const [activeMode, setActiveMode] = useState('team'); // 'team' | 'individual'
  const [asOfDate, setAsOfDate] = useState('');
  const [teamRows, setTeamRows] = useState([]);
  const [indRows, setIndRows] = useState([]);
  const [rawInput, setRawInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dataSource, setDataSource] = useState('localStorage');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'ok'|'warn'|'err', text }
  const [copied, setCopied] = useState(false);

  const currentRows = activeMode === 'team' ? teamRows : indRows;
  const setCurrentRows = activeMode === 'team' ? setTeamRows : setIndRows;

  useEffect(() => {
    let mounted = true;
    async function fetchSaved() {
      setLoading(true);
      const res = await loadNcaaRankings(seasonId);
      if (!mounted) return;
      setAsOfDate(res.data.asOfDate || '');
      setTeamRows(Array.isArray(res.data.team) ? res.data.team : []);
      setIndRows(Array.isArray(res.data.individual) ? res.data.individual : []);
      setUpdatedAt(res.data.updatedAt || null);
      setDataSource(res.source || 'localStorage');
      if (res.error) {
        setStatusMsg({ type: 'warn', text: `Loaded local cache (${res.error}).` });
      }
      setLoading(false);
    }
    fetchSaved();
    return () => {
      mounted = false;
    };
  }, [seasonId]);

  function handleParse(replaceExisting = true) {
    const { rows, skipped } = parseNcaaRankingText(rawInput, activeMode);
    if (!rows.length) {
      setStatusMsg({
        type: 'err',
        text:
          activeMode === 'team'
            ? "No valid team rows found. Expected tab-separated: Statistic | Nat'l Rk | Conf Rk | Value."
            : "No valid individual rows found. Expected: Statistic | Player | Nat'l Rk | Conf Rk | Value (or 4 cols without Player).",
      });
      return;
    }

    if (replaceExisting) {
      setCurrentRows(rows);
    } else {
      setCurrentRows((prev) => [...prev, ...rows]);
    }

    setStatusMsg({
      type: 'ok',
      text: `Parsed ${rows.length} ${activeMode} row${rows.length === 1 ? '' : 's'}${
        skipped ? ` (skipped ${skipped} header/blank line${skipped === 1 ? '' : 's'})` : ''
      }. Review below and click Save to Firestore.`,
    });
  }

  function handleCellChange(rowId, field, value) {
    setCurrentRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  }

  function handleDeleteRow(rowId) {
    setCurrentRows((prev) => prev.filter((row) => row.id !== rowId));
  }

  function handleAddBlankRow() {
    const blank = {
      id: `${activeMode}_manual_${Date.now()}`,
      stat: '',
      player: '',
      nationalRank: '',
      conferenceRank: '',
      value: '',
    };
    setCurrentRows((prev) => [...prev, blank]);
  }

  async function handleSave() {
    setSaving(true);
    setStatusMsg(null);
    const res = await saveNcaaRankings(seasonId, {
      asOfDate,
      team: teamRows,
      individual: indRows,
    });
    setSaving(false);
    setDataSource(res.source);
    setUpdatedAt(res.data.updatedAt);

    if (res.ok) {
      setStatusMsg({
        type: 'ok',
        text:
          res.source === 'firebase'
            ? `Saved ${teamRows.length} team and ${indRows.length} individual rankings to Firestore (wbb_settings/ncaa_rankings).`
            : `Saved locally (${teamRows.length} team, ${indRows.length} individual). Configure Firebase to sync across devices.`,
      });
      if (typeof onSaved === 'function') onSaved(res.data);
    } else {
      setStatusMsg({
        type: 'warn',
        text: `Cached locally, but Firestore save failed: ${res.error}`,
      });
    }
  }

  async function handleCopyTsv() {
    const tsv = rankingsToTsv(currentRows, activeMode);
    if (!tsv) return;
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg({ type: 'err', text: 'Clipboard copy failed. Select the table manually.' });
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardPaste className="w-5 h-5 text-cyan-700" />
              <h2 className="text-lg font-bold text-slate-900">
                NCAA National Rankings — Copy &amp; Paste
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200">
                {seasonId}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Open{' '}
              <a
                href="https://stats.ncaa.org/rankings/ranking_summary"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-700 hover:text-cyan-900 underline inline-flex items-center gap-0.5 font-medium"
              >
                stats.ncaa.org/rankings/ranking_summary
                <ExternalLink className="w-3 h-3" />
              </a>{' '}
              in your browser, highlight the Team or Individual table, copy, and paste below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              As of
              <input
                type="text"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                placeholder="12/13"
                className="w-20 px-2 py-1 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </label>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#083344] text-white hover:bg-cyan-900 disabled:opacity-50 transition"
            >
              <Database className="w-3.5 h-3.5 text-[#22d3ee]" />
              {saving ? 'Saving...' : 'Save to Firestore'}
            </button>
          </div>
        </div>

        {/* Status Bar */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              Source:{' '}
              <strong className="text-slate-700">
                {dataSource === 'firebase' ? 'Firestore' : 'Local Cache'}
              </strong>
            </span>
            <span>
              Team: <strong className="text-slate-700">{teamRows.length}</strong>
            </span>
            <span>
              Individual: <strong className="text-slate-700">{indRows.length}</strong>
            </span>
          </div>
          {updatedAt && (
            <span>Last saved: {new Date(updatedAt).toLocaleString()}</span>
          )}
        </div>

        {statusMsg && (
          <div
            className={`mt-3 px-3 py-2 rounded-lg text-xs font-medium border ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : statusMsg.type === 'warn'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      {/* Mode Tabs + Paste Box */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveMode('team')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                activeMode === 'team'
                  ? 'bg-[#083344] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Team Statistics ({teamRows.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('individual')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                activeMode === 'individual'
                  ? 'bg-[#083344] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Individual Statistics ({indRows.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setRawInput(activeMode === 'team' ? SAMPLE_TEAM_PASTE : SAMPLE_IND_PASTE)
              }
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition"
            >
              Load Sample
            </button>
            <button
              type="button"
              onClick={() => setRawInput('')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md transition"
            >
              Clear Box
            </button>
          </div>
        </div>

        <textarea
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          rows={5}
          placeholder={
            activeMode === 'team'
              ? "Paste Team rows here (Statistic\tNat'l Rk\tConf Rk\tValue)..."
              : "Paste Individual rows here (Statistic\tPlayer\tNat'l Rk\tConf Rk\tValue)..."
          }
          className="w-full font-mono text-xs p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-slate-50"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleParse(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-cyan-700 text-white rounded-lg hover:bg-cyan-800 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Parse &amp; Replace Table
          </button>
          <button
            type="button"
            onClick={() => handleParse(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-cyan-800 border border-cyan-300 rounded-lg hover:bg-cyan-50 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Parse &amp; Append
          </button>
        </div>
      </div>

      {/* Editable Parsed Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <h3 className="text-sm font-bold text-slate-800">
            {activeMode === 'team' ? 'Team' : 'Individual'} Rankings Preview
            {asOfDate ? ` (as of ${asOfDate})` : ''}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddBlankRow}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
            >
              <Plus className="w-3 h-3" /> Add Row
            </button>
            <button
              type="button"
              onClick={handleCopyTsv}
              disabled={!currentRows.length}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-cyan-800 bg-cyan-50 border border-cyan-200 rounded-md hover:bg-cyan-100 disabled:opacity-40"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied TSV' : 'Copy TSV'}
            </button>
            <button
              type="button"
              onClick={() => setCurrentRows([])}
              disabled={!currentRows.length}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50 disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" /> Clear All
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading saved rankings...</div>
        ) : currentRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No {activeMode} rankings loaded yet. Paste rows above and click{' '}
            <strong>Parse &amp; Replace Table</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wide border-b border-slate-200">
                  <th className="text-left px-3 py-2 font-bold">Statistic</th>
                  {activeMode === 'individual' && (
                    <th className="text-left px-3 py-2 font-bold">Player</th>
                  )}
                  <th className="text-center px-2 py-2 font-bold w-24">Nat&apos;l Rk</th>
                  <th className="text-center px-2 py-2 font-bold w-24">Conf Rk</th>
                  <th className="text-right px-2 py-2 font-bold w-24">Value</th>
                  <th className="text-center px-2 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={row.stat}
                        onChange={(e) => handleCellChange(row.id, 'stat', e.target.value)}
                        className="w-full px-2 py-1 border border-transparent hover:border-slate-300 focus:border-cyan-500 rounded focus:outline-none"
                      />
                    </td>
                    {activeMode === 'individual' && (
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          value={row.player || ''}
                          onChange={(e) => handleCellChange(row.id, 'player', e.target.value)}
                          className="w-full px-2 py-1 border border-transparent hover:border-slate-300 focus:border-cyan-500 rounded focus:outline-none"
                        />
                      </td>
                    )}
                    <td className="px-2 py-1.5 text-center">
                      <input
                        type="text"
                        value={row.nationalRank}
                        onChange={(e) =>
                          handleCellChange(row.id, 'nationalRank', e.target.value)
                        }
                        className={`w-16 text-center px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-cyan-500 focus:outline-none font-semibold ${
                          isTop25(row.nationalRank)
                            ? 'bg-amber-100 text-amber-900'
                            : 'text-slate-700'
                        }`}
                      />
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <input
                        type="text"
                        value={row.conferenceRank}
                        onChange={(e) =>
                          handleCellChange(row.id, 'conferenceRank', e.target.value)
                        }
                        className="w-16 text-center px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-cyan-500 focus:outline-none font-medium text-slate-700"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) => handleCellChange(row.id, 'value', e.target.value)}
                        className="w-20 text-right px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-cyan-500 focus:outline-none font-semibold tabular-nums text-slate-900"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.id)}
                        title="Delete row"
                        className="text-slate-400 hover:text-rose-600 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
