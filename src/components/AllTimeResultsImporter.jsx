import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import {
  getResultsConnectionStatus,
  parseCoachesListTsv,
  parseOpponentsListTsv,
  parseResultsDataTsv,
  parseSportsListTsv,
  saveAllTimeBatch,
} from '../utils/resultsStorage.js';

const TABS = [
  {
    id: 'results',
    label: 'ResultsData',
    columns: 'Sport, Date, Time, ##, C, Loc, Tm Rk, Opp Rk, Opponent, Tm, Opp, OT, Post, Location, Notes, RPI, Conf, Coach, Season',
    placeholder: 'Paste rows from the ResultsData tab (including or excluding the header row)...',
  },
  {
    id: 'sports',
    label: 'Sports List',
    columns: 'Sport, Abbr, NCAA',
    placeholder: "Field Hockey\tFH\tWFH\nWomen's Basketball\tWBB\tWBB",
  },
  {
    id: 'coaches',
    label: 'Coaches List',
    columns: 'Sport Abbr, Start Date, End Date, Coach Name',
    placeholder: 'WBB\t2015-08-01\t2027-07-31\tNate Davis',
  },
  {
    id: 'opponents',
    label: 'Opponents List',
    columns: 'Team, Abbr, City, State, NCAA ID',
    placeholder: 'Johns Hopkins\tJHU\tBaltimore\tMD\t322',
  },
];

export default function AllTimeResultsImporter({ defaultSportFilter = 'ALL', onImportComplete }) {
  const [activeTab, setActiveTab] = useState('results');
  const [sportFilter, setSportFilter] = useState(defaultSportFilter);
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState(null); // { rows, skipped, sportCounts? }
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [status, setStatus] = useState(null); // { type: 'ok'|'warn'|'err', text }

  const conn = useMemo(() => getResultsConnectionStatus(), []);
  const currentTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];

  function switchTab(nextId) {
    setActiveTab(nextId);
    setRawText('');
    setParsed(null);
    setStatus(null);
    setProgress({ done: 0, total: 0 });
  }

  function handleParse() {
    setStatus(null);
    let result;
    if (activeTab === 'results') {
      result = parseResultsDataTsv(rawText, { sportFilter });
    } else if (activeTab === 'sports') {
      result = parseSportsListTsv(rawText);
    } else if (activeTab === 'coaches') {
      result = parseCoachesListTsv(rawText);
    } else {
      result = parseOpponentsListTsv(rawText);
    }

    if (!result.rows.length) {
      setParsed(null);
      setStatus({
        type: 'err',
        text: `No valid ${currentTabMeta.label} rows detected. Check that columns are tab- or comma-separated and match: ${currentTabMeta.columns}.`,
      });
      return;
    }

    setParsed(result);
    setStatus({
      type: 'ok',
      text: `Parsed ${result.rows.length.toLocaleString()} row${
        result.rows.length === 1 ? '' : 's'
      }${result.skipped ? ` (skipped ${result.skipped} header/blank line${result.skipped === 1 ? '' : 's'})` : ''}. Review preview below, then click Upload to Shared Results DB.`,
    });
  }

  async function handleUpload() {
    if (!parsed?.rows?.length) return;
    setUploading(true);
    setProgress({ done: 0, total: parsed.rows.length });
    setStatus(null);

    const res = await saveAllTimeBatch(activeTab, parsed.rows, {
      onProgress: (done, total) => setProgress({ done, total }),
    });

    setUploading(false);

    if (res.ok) {
      setStatus({
        type: res.source === 'resultsDb' ? 'ok' : 'warn',
        text:
          res.source === 'resultsDb'
            ? `Uploaded ${res.count.toLocaleString()} ${currentTabMeta.label} record${
                res.count === 1 ? '' : 's'
              } to shared Results Firestore (${conn.projectId}).`
            : `Cached ${res.count.toLocaleString()} rows locally. ${res.error || ''}`,
      });
      if (typeof onImportComplete === 'function') {
        onImportComplete({ type: activeTab, count: res.count, source: res.source });
      }
    } else {
      setStatus({
        type: 'err',
        text: res.error || 'Upload failed.',
      });
    }
  }

  const previewRows = parsed?.rows?.slice(0, 15) || [];
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Header & Connection Status */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-cyan-700" />
              <h2 className="text-lg font-bold text-slate-900">
                Master All-Time Results Importer
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Paste tab-delimited sheets from <em>Master All-Time Results</em> straight into the shared cross-sport <code>resultsDb</code> collections.
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              conn.configured
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {conn.configured ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                resultsDb: {conn.projectId}
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                Local Cache Only (VITE_RESULTS_* missing)
              </>
            )}
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === t.id
                  ? 'bg-[#083344] text-[#22d3ee] shadow-sm'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Paste Controls */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            Expected columns: <code className="text-slate-700">{currentTabMeta.columns}</code>
          </p>
          {activeTab === 'results' && (
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              Sport Filter:
              <select
                value={sportFilter}
                onChange={(e) => setSportFilter(e.target.value)}
                className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="ALL">All Sports</option>
                <option value="WBB">WBB Only</option>
                <option value="MBB">MBB Only</option>
                <option value="FBAL">FBAL Only</option>
                <option value="FH">FH Only</option>
                <option value="WSOC">WSOC Only</option>
                <option value="MSOC">MSOC Only</option>
                <option value="VB">VB Only</option>
                <option value="BSB">BSB Only</option>
              </select>
            </label>
          )}
        </div>

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={7}
          placeholder={currentTabMeta.placeholder}
          className="w-full font-mono text-xs p-3 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleParse}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-700 text-white hover:bg-cyan-800 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Parse Preview
          </button>

          <button
            type="button"
            onClick={handleUpload}
            disabled={!parsed?.rows?.length || uploading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#083344] text-white hover:bg-cyan-900 disabled:opacity-40 transition"
          >
            <Upload className="w-3.5 h-3.5 text-[#22d3ee]" />
            {uploading
              ? `Uploading (${progress.done.toLocaleString()}/${progress.total.toLocaleString()})...`
              : `Upload ${parsed?.rows?.length ? parsed.rows.length.toLocaleString() : ''} to Shared Results DB`}
          </button>

          <button
            type="button"
            onClick={() => {
              setRawText('');
              setParsed(null);
              setStatus(null);
            }}
            className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Clear
          </button>
        </div>

        {uploading && progress.total > 0 && (
          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-cyan-600 h-2 transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        {status && (
          <div
            className={`px-3 py-2 rounded-lg text-xs font-medium border ${
              status.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : status.type === 'warn'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {status.text}
          </div>
        )}
      </div>

      {/* Preview Table */}
      {parsed?.rows?.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Database className="w-3.5 h-3.5 text-cyan-700" />
              Preview (showing {previewRows.length} of {parsed.rows.length.toLocaleString()} parsed rows)
            </div>
            {activeTab === 'results' && parsed.sportCounts && (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(parsed.sportCounts).map(([sp, cnt]) => (
                  <span
                    key={sp}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200"
                  >
                    {sp}: {cnt}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            {activeTab === 'results' && (
              <table className="w-full text-xs tabular-nums whitespace-nowrap">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">Sport</th>
                    <th className="py-2 px-3 text-left">Date</th>
                    <th className="py-2 px-2 text-center">Loc</th>
                    <th className="py-2 px-3 text-left">Opponent</th>
                    <th className="py-2 px-2 text-center">Res</th>
                    <th className="py-2 px-2 text-center">Score</th>
                    <th className="py-2 px-2 text-center">OT</th>
                    <th className="py-2 px-2 text-left">Post</th>
                    <th className="py-2 px-3 text-left">Coach</th>
                    <th className="py-2 px-3 text-left">Season</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 font-bold text-slate-700">{r.sport}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.isoDate}</td>
                      <td className="py-1.5 px-2 text-center">{r.locationType || '-'}</td>
                      <td className="py-1.5 px-3 font-medium text-slate-900">
                        {r.opponentRank ? `#${r.opponentRank} ` : ''}
                        {r.opponent}
                        {r.isConference ? '*' : ''}
                      </td>
                      <td
                        className={`py-1.5 px-2 text-center font-bold ${
                          r.result === 'W'
                            ? 'text-emerald-700'
                            : r.result === 'L'
                            ? 'text-rose-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {r.result || '-'}
                      </td>
                      <td className="py-1.5 px-2 text-center font-semibold">
                        {r.targetScore !== null && r.oppScore !== null
                          ? `${r.targetScore}-${r.oppScore}`
                          : '-'}
                      </td>
                      <td className="py-1.5 px-2 text-center">{r.ot || '-'}</td>
                      <td className="py-1.5 px-2 text-slate-600">{r.postseason || '-'}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.coach || '-'}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.season || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'sports' && (
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">Sport</th>
                    <th className="py-2 px-3 text-left">Abbr</th>
                    <th className="py-2 px-3 text-left">NCAA Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-1.5 px-3 font-medium">{r.name}</td>
                      <td className="py-1.5 px-3 font-bold text-cyan-800">{r.abbr}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.ncaaCode || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'coaches' && (
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">Sport</th>
                    <th className="py-2 px-3 text-left">Coach</th>
                    <th className="py-2 px-3 text-left">Start</th>
                    <th className="py-2 px-3 text-left">End</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-1.5 px-3 font-bold text-cyan-800">{r.sport}</td>
                      <td className="py-1.5 px-3 font-medium">{r.coachName}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.startDate || '-'}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.endDate || 'Present'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'opponents' && (
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">Team</th>
                    <th className="py-2 px-3 text-left">Abbr</th>
                    <th className="py-2 px-3 text-left">City</th>
                    <th className="py-2 px-3 text-left">State</th>
                    <th className="py-2 px-3 text-left">NCAA ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-1.5 px-3 font-medium">{r.team}</td>
                      <td className="py-1.5 px-3 font-bold text-cyan-800">{r.abbr}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.city || '-'}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.state || '-'}</td>
                      <td className="py-1.5 px-3 text-slate-600">{r.ncaaId ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
