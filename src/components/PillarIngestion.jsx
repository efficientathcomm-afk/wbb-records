import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit3,
  FileCode2,
  FileUp,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { parseBasketballXml } from '../utils/xmlParser.js';
import { compareJersey, formatOpponentLabel, formatPct } from '../utils/formatters.js';

export default function PillarIngestion({
  games,
  playerGames,
  defaultTargetTeamId,
  onCommitParsedGames,
  onEditGame,
  onDeleteGame,
}) {
  const [targetIdInput, setTargetIdInput] = useState(defaultTargetTeamId || 'GC');
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState([]); // { checked, fileName, parsed, isDuplicate }
  const [parseErrors, setParseErrors] = useState([]);
  const [expandedGameId, setExpandedGameId] = useState(null);
  const fileInputRef = useRef(null);

  const existingIds = useMemo(() => new Set(games.map((g) => g.gameId)), [games]);

  const sortedGames = useMemo(
    () => [...games].sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || '')),
    [games]
  );

  async function processFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) =>
      f.name.toLowerCase().endsWith('.xml')
    );
    if (!files.length) return;

    const newPending = [];
    const newErrors = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const parsed = parseBasketballXml(text, {
          targetTeamId: targetIdInput || 'GC',
          fileName: file.name,
        });
        const isDuplicate = existingIds.has(parsed.game.gameId);
        newPending.push({
          checked: !isDuplicate,
          fileName: file.name,
          parsed,
          isDuplicate,
        });
      } catch (err) {
        newErrors.push(err.message || `Failed to parse ${file.name}`);
      }
    }

    setPending((prev) => [...prev, ...newPending]);
    setParseErrors(newErrors);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    processFiles(e.dataTransfer.files);
  }

  function togglePending(idx) {
    setPending((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, checked: !item.checked } : item))
    );
  }

  function handleCommit() {
    const selected = pending.filter((p) => p.checked).map((p) => p.parsed);
    if (!selected.length) return;
    onCommitParsedGames(selected);
    setPending([]);
    setParseErrors([]);
  }

  function getBoxPlayers(gameId) {
    return playerGames
      .filter((pg) => pg.gameId === gameId && !pg.isTeam)
      .sort((a, b) => b.gs - a.gs || compareJersey(a.uni, b.uni));
  }

  return (
    <div className="space-y-5">
      {/* Uploader Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gc-navy">XML Game Ingestion</h2>
            <p className="text-xs text-slate-500">
              Drop one or multiple <strong>Genius Sports</strong>, <strong>PrestoSports</strong>, or{' '}
              <strong>StatCrew</strong> <code>.xml</code> / <code>.XML</code> box scores to parse
              and save.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">Target Team ID:</label>
            <input
              type="text"
              value={targetIdInput}
              onChange={(e) => setTargetIdInput(e.target.value.toUpperCase())}
              className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold uppercase text-center"
            />
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
            dragging
              ? 'border-gc-orange bg-orange-50'
              : 'border-slate-300 hover:border-gc-navy hover:bg-blue-50/40'
          }`}
        >
          <UploadCloud className="w-9 h-9 mx-auto text-gc-navy mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            Drag &amp; drop XML box score files here, or click to browse
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Auto-detects format, First Points from play-by-play, OT periods, and duplicate Game IDs
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml,.XML,text/xml,application/xml"
            multiple
            className="hidden"
            onChange={(e) => {
              processFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {parseErrors.length > 0 && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3 space-y-1">
            {parseErrors.map((err, i) => (
              <div key={i} className="text-xs text-red-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Staged / Pending Queue */}
      {pending.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border-2 border-gc-orange overflow-hidden">
          <div className="bg-orange-50 px-5 py-3 border-b border-orange-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Staged for Import ({pending.filter((p) => p.checked).length} of {pending.length}{' '}
                selected)
              </h3>
              <p className="text-[11px] text-slate-600">
                Duplicates are unchecked by default. Check to overwrite an existing game.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPending([])}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-orange-100"
              >
                Clear Queue
              </button>
              <button
                type="button"
                onClick={handleCommit}
                disabled={pending.filter((p) => p.checked).length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-gc-navy text-white hover:bg-gc-navyLight disabled:opacity-40 transition"
              >
                <FileUp className="w-3.5 h-3.5" />
                Commit Selected Games
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase">
                <tr>
                  <th className="py-2 px-3 w-10 text-center">Import</th>
                  <th className="py-2 px-3">Format</th>
                  <th className="py-2 px-3">Game ID</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Matchup</th>
                  <th className="py-2 px-3 text-center">Score</th>
                  <th className="py-2 px-3 text-center">1st Pts</th>
                  <th className="py-2 px-3 text-center">Players</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pending.map((item, idx) => {
                  const g = item.parsed.game;
                  return (
                    <tr key={`${g.gameId}-${idx}`} className={item.checked ? 'bg-white' : 'bg-slate-50/70 opacity-75'}>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => togglePending(idx)}
                          className="rounded border-slate-300 text-gc-navy focus:ring-gc-navy"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                            g.sourceFormat === 'PrestoSports'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          <FileCode2 className="w-3 h-3" />
                          {g.sourceFormat}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-700">{g.gameId}</td>
                      <td className="py-2 px-3">{g.displayDate}</td>
                      <td className="py-2 px-3 font-medium">
                        {formatOpponentLabel(g.opponent, g.locationType)}
                        {g.isConference && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                            CC
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center font-bold tabular-nums">
                        <span className={g.result === 'W' ? 'text-emerald-700' : 'text-red-700'}>
                          {g.result}
                        </span>{' '}
                        {g.targetScore}-{g.oppScore}
                        {g.otCount > 0 ? ` (${g.otLabel})` : ''}
                      </td>
                      <td className="py-2 px-3 text-center font-medium">{g.firstPoints}</td>
                      <td className="py-2 px-3 text-center tabular-nums">
                        {item.parsed.targetPlayers.filter((p) => !p.isTeam && p.gp > 0).length}
                      </td>
                      <td className="py-2 px-3">
                        {!g.targetMatch ? (
                          <span className="text-red-700 font-semibold">
                            Team ID mismatch ({g.visId}/{g.homeId})
                          </span>
                        ) : item.isDuplicate ? (
                          <span className="text-amber-700 font-semibold">Duplicate (overwrite)</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Saved Games Ledger */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gc-navy">
            Saved Games ({sortedGames.length})
          </h3>
          <span className="text-xs text-slate-500">Click any row to inspect box score</span>
        </div>

        {sortedGames.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No games imported yet. Drag XML files from <code>202627stats</code> above to populate
            the database.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedGames.map((g) => {
              const expanded = expandedGameId === g.gameId;
              const boxPlayers = expanded ? getBoxPlayers(g.gameId) : [];
              return (
                <div key={g.gameId}>
                  <div
                    onClick={() => setExpandedGameId(expanded ? null : g.gameId)}
                    className="px-4 py-3 hover:bg-blue-50/40 cursor-pointer flex flex-wrap items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-black shrink-0 ${
                          g.result === 'W'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {g.result}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-slate-900">
                            {g.targetRank ? `#${g.targetRank} ` : ''}
                            {formatOpponentLabel(g.opponent, g.locationType)}
                            {g.opponentRank ? ` (#${g.opponentRank})` : ''}
                          </span>
                          <span className="font-bold text-sm tabular-nums text-gc-navy">
                            {g.targetScore}-{g.oppScore}
                            {g.otCount > 0 ? ` ${g.otLabel}` : ''}
                          </span>
                          {g.isConference && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-gc-navy text-[10px] font-bold">
                              CC
                            </span>
                          )}
                          {g.isPostseason && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              POST
                            </span>
                          )}
                          {g.isDoubleheader && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                              DH
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {g.displayDate} &bull; {g.startTime || 'Time TBD'} &bull;{' '}
                          {g.location || 'Venue TBD'} &bull; {g.sourceFormat}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="hidden md:flex items-center gap-3 text-[11px] text-slate-600 tabular-nums">
                        <span>FG: {formatPct(g.targetTotals.fgm, g.targetTotals.fga)}</span>
                        <span>Reb: {g.targetTotals.treb}</span>
                        <span>TO: {g.targetTotals.to}</span>
                        <span>1st: {g.firstPoints}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditGame(g);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit Meta
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Delete ${g.displayDate} ${g.opponent} (${g.gameId})?`)) {
                            onDeleteGame(g.gameId);
                          }
                        }}
                        className="p-1.5 rounded hover:bg-red-100 text-slate-400 hover:text-red-700 transition"
                        title="Delete game"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Box Score */}
                  {expanded && (
                    <div className="bg-slate-50 border-t border-slate-200 px-4 py-4 space-y-3">
                      {/* Linescore + Specials */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <div className="bg-white rounded-lg border border-slate-200 p-3">
                          <div className="text-[11px] font-bold uppercase text-slate-500 mb-2">
                            Linescore by Quarter
                          </div>
                          <table className="w-full text-xs tabular-nums">
                            <thead>
                              <tr className="text-slate-500 border-b border-slate-100">
                                <th className="text-left pb-1">Team</th>
                                <th className="text-center pb-1">Q1</th>
                                <th className="text-center pb-1">Q2</th>
                                <th className="text-center pb-1">Q3</th>
                                <th className="text-center pb-1">Q4</th>
                                {g.otCount > 0 &&
                                  Array.from({ length: g.otCount }).map((_, i) => (
                                    <th key={i} className="text-center pb-1">
                                      OT{g.otCount > 1 ? i + 1 : ''}
                                    </th>
                                  ))}
                                <th className="text-center pb-1 font-bold text-slate-800">F</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="font-semibold text-gc-navy">
                                <td className="py-1">{g.targetTeamName}</td>
                                {[0, 1, 2, 3].map((q) => (
                                  <td key={q} className="text-center py-1">
                                    {g.targetLinescore?.quarters?.[q] ?? '-'}
                                  </td>
                                ))}
                                {g.otCount > 0 &&
                                  Array.from({ length: g.otCount }).map((_, i) => (
                                    <td key={i} className="text-center py-1">
                                      {g.targetLinescore?.ot?.[i] ?? '-'}
                                    </td>
                                  ))}
                                <td className="text-center py-1 font-black">{g.targetScore}</td>
                              </tr>
                              <tr className="text-slate-700">
                                <td className="py-1">{g.opponent}</td>
                                {[0, 1, 2, 3].map((q) => (
                                  <td key={q} className="text-center py-1">
                                    {g.oppLinescore?.quarters?.[q] ?? '-'}
                                  </td>
                                ))}
                                {g.otCount > 0 &&
                                  Array.from({ length: g.otCount }).map((_, i) => (
                                    <td key={i} className="text-center py-1">
                                      {g.oppLinescore?.ot?.[i] ?? '-'}
                                    </td>
                                  ))}
                                <td className="text-center py-1 font-bold">{g.oppScore}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="bg-white rounded-lg border border-slate-200 p-3 text-xs space-y-1.5">
                          <div className="text-[11px] font-bold uppercase text-slate-500">
                            Team Specials &amp; Info
                          </div>
                          <div className="grid grid-cols-3 gap-2 tabular-nums">
                            <div>
                              <span className="text-slate-500">Pts Paint:</span>{' '}
                              <strong>{g.targetSpecial?.ptsPaint ?? 0}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Pts Off TO:</span>{' '}
                              <strong>{g.targetSpecial?.ptsTo ?? 0}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">2nd Chance:</span>{' '}
                              <strong>{g.targetSpecial?.ptsCh2 ?? 0}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Fastbreak:</span>{' '}
                              <strong>{g.targetSpecial?.ptsFastb ?? 0}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Bench:</span>{' '}
                              <strong>{g.targetSpecial?.ptsBench ?? 0}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Attend:</span>{' '}
                              <strong>{g.attendance || '-'}</strong>
                            </div>
                          </div>
                          {g.officials && (
                            <div className="text-[11px] text-slate-500 pt-1">
                              Officials: {g.officials}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Target Team Player Box Score */}
                      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
                        <table className="w-full text-xs text-right tabular-nums">
                          <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                            <tr>
                              <th className="py-1.5 px-2.5 text-left">## Player</th>
                              <th className="py-1.5 px-2">GS</th>
                              <th className="py-1.5 px-2">MIN</th>
                              <th className="py-1.5 px-2">FG</th>
                              <th className="py-1.5 px-2">3FG</th>
                              <th className="py-1.5 px-2">FT</th>
                              <th className="py-1.5 px-2">OR-DR</th>
                              <th className="py-1.5 px-2">REB</th>
                              <th className="py-1.5 px-2">PF</th>
                              <th className="py-1.5 px-2">AST</th>
                              <th className="py-1.5 px-2">TO</th>
                              <th className="py-1.5 px-2">BLK</th>
                              <th className="py-1.5 px-2">STL</th>
                              <th className="py-1.5 px-2.5 text-gc-navy">PTS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {boxPlayers
                              .filter((p) => p.gp > 0)
                              .map((p) => (
                                <tr key={p.id} className="hover:bg-blue-50/40">
                                  <td className="py-1.5 px-2.5 text-left font-medium text-slate-900 whitespace-nowrap">
                                    <span className="inline-block w-5 text-slate-400">{p.uni}</span>{' '}
                                    {p.name}
                                  </td>
                                  <td className="py-1.5 px-2">{p.gs ? '*' : ''}</td>
                                  <td className="py-1.5 px-2">{p.min}</td>
                                  <td className="py-1.5 px-2">
                                    {p.fgm}-{p.fga}
                                  </td>
                                  <td className="py-1.5 px-2">
                                    {p.fgm3}-{p.fga3}
                                  </td>
                                  <td className="py-1.5 px-2">
                                    {p.ftm}-{p.fta}
                                  </td>
                                  <td className="py-1.5 px-2">
                                    {p.oreb}-{p.dreb}
                                  </td>
                                  <td className="py-1.5 px-2 font-semibold">{p.treb}</td>
                                  <td className="py-1.5 px-2">{p.pf}</td>
                                  <td className="py-1.5 px-2">{p.ast}</td>
                                  <td className="py-1.5 px-2">{p.to}</td>
                                  <td className="py-1.5 px-2">{p.blk}</td>
                                  <td className="py-1.5 px-2">{p.stl}</td>
                                  <td className="py-1.5 px-2.5 font-bold text-gc-navy">{p.pts}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
