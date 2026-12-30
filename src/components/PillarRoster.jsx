import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit2,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import { compareJersey, normalizeJersey, normalizePlayerKey, parsePlayerName } from '../utils/formatters.js';

const EMPTY_PLAYER = {
  no: '',
  firstName: '',
  lastName: '',
  position: 'G',
  year: 'Fr.',
  height: '',
  hometown: '',
  highSchool: '',
  major: '',
  pronunciation: '',
};

export default function PillarRoster({
  roster,
  playerGames,
  currentSeason,
  onSavePlayer,
  onDeletePlayer,
  onBulkAddPlayers,
  onSelectPlayer,
}) {
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState('ALL');
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  // Players appearing in ingested XMLs who are missing from the current roster
  const missingFromRoster = useMemo(() => {
    const keys = new Set(roster.map((p) => p.playerKey));
    const seen = new Map();
    for (const pg of playerGames) {
      if (pg.isTeam || !pg.isTargetTeam) continue;
      if (!keys.has(pg.playerKey) && !seen.has(pg.playerKey)) {
        seen.set(pg.playerKey, {
          playerKey: pg.playerKey,
          no: pg.uni,
          firstName: pg.firstName,
          lastName: pg.lastName,
          name: pg.name,
          position: pg.pos || 'G',
          year: '',
          height: '',
          hometown: '',
          highSchool: '',
          major: '',
          pronunciation: '',
          season: pg.season || currentSeason,
        });
      }
    }
    return Array.from(seen.values());
  }, [roster, playerGames, currentSeason]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...roster]
      .filter((p) => {
        if (posFilter !== 'ALL' && !(p.position || '').toUpperCase().includes(posFilter)) {
          return false;
        }
        if (!q) return true;
        return (
          p.name?.toLowerCase().includes(q) ||
          String(p.no || '').includes(q) ||
          p.hometown?.toLowerCase().includes(q) ||
          p.highSchool?.toLowerCase().includes(q) ||
          p.major?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => compareJersey(a.no, b.no));
  }, [roster, search, posFilter]);

  function openNew() {
    setEditing({ ...EMPTY_PLAYER, season: currentSeason });
  }

  function handleSaveModal(e) {
    e.preventDefault();
    const firstName = editing.firstName.trim();
    const lastName = editing.lastName.trim();
    const name = `${firstName} ${lastName}`.trim();
    if (!name) return;
    const playerKey = normalizePlayerKey(name);
    const id = editing.id || `${currentSeason}_${playerKey.replace(/[^A-Z0-9]/g, '_')}`;
    onSavePlayer({
      ...editing,
      id,
      playerKey,
      season: editing.season || currentSeason,
      no: normalizeJersey(editing.no),
      firstName,
      lastName,
      name,
    });
    setEditing(null);
  }

  function handleBulkImport() {
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const parsed = [];
    for (const line of lines) {
      const cols = line.includes('\t') ? line.split('\t') : line.split(',');
      const c = cols.map((s) => s.trim().replace(/^"|"$/g, ''));
      // Skip header row
      if (/^(no|#|num)/i.test(c[0]) && /name/i.test(c[1] || '')) continue;
      if (c.length < 2) continue;
      const no = normalizeJersey(c[0]);
      const { firstName, lastName, fullName } = parsePlayerName(c[1]);
      if (!fullName) continue;
      const playerKey = normalizePlayerKey(fullName);
      parsed.push({
        id: `${currentSeason}_${playerKey.replace(/[^A-Z0-9]/g, '_')}`,
        playerKey,
        season: currentSeason,
        no,
        firstName,
        lastName,
        name: fullName,
        position: c[2] || '',
        year: c[3] || '',
        height: c[4] || '',
        hometown: c[5] || '',
        highSchool: c[6] || '',
        major: c[7] || '',
        pronunciation: c[8] || '',
      });
    }
    if (parsed.length) {
      onBulkAddPlayers(parsed);
      setImportText('');
      setImportOpen(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gc-navy">Roster &amp; Bio Management</h2>
          <p className="text-xs text-slate-500">
            {roster.length} players &bull; Season {currentSeason} &bull; Matches XML box scores by
            canonical key
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter roster..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-gc-navy focus:outline-none w-44"
            />
          </div>
          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="ALL">All Pos</option>
            <option value="G">Guards (G)</option>
            <option value="F">Forwards (F)</option>
            <option value="C">Centers (C)</option>
          </select>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Bulk Import
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gc-navy hover:bg-gc-navyLight text-white transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Player
          </button>
        </div>
      </div>

      {/* Missing-from-Roster alert from ingested XMLs */}
      {missingFromRoster.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {missingFromRoster.length} player{missingFromRoster.length === 1 ? '' : 's'} found
                in uploaded XMLs not on active roster
              </p>
              <p className="text-xs text-amber-800/80">
                {missingFromRoster.map((p) => `#${p.no} ${p.name}`).join(', ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onBulkAddPlayers(missingFromRoster)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add All to Roster
          </button>
        </div>
      )}

      {/* Roster Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3">Pos</th>
                <th className="py-2.5 px-3">Yr</th>
                <th className="py-2.5 px-3">Ht</th>
                <th className="py-2.5 px-3">Hometown / High School</th>
                <th className="py-2.5 px-3">Major</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 text-sm">
                    No players match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-blue-50/50 transition">
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-gc-navy text-white text-xs font-bold tabular-nums">
                        {p.no || '-'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(p.playerKey)}
                        className="font-semibold text-gc-navy hover:underline text-left"
                      >
                        {p.name}
                      </button>
                      {p.pronunciation && (
                        <div className="flex items-center gap-1 text-[11px] text-orange-700 mt-0.5">
                          <Volume2 className="w-3 h-3 shrink-0" />
                          <span>{p.pronunciation}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">{p.position || '-'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{p.year || '-'}</td>
                    <td className="py-2.5 px-3 text-slate-600 tabular-nums">{p.height || '-'}</td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-800">{p.hometown || '-'}</div>
                      {p.highSchool && (
                        <div className="text-xs text-slate-500">{p.highSchool}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 max-w-xs truncate">
                      {p.major || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        className="p-1.5 rounded hover:bg-slate-200 text-slate-600 transition"
                        title="Edit player"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Remove ${p.name} from roster?`)) {
                            onDeletePlayer(p.id);
                          }
                        }}
                        className="p-1.5 rounded hover:bg-red-100 text-slate-500 hover:text-red-700 transition ml-1"
                        title="Delete player"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Player Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
            <div className="bg-gc-navy text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editing.id ? `Edit ${editing.name}` : 'Add New Player'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveModal} className="p-5 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Jersey #</label>
                  <input
                    type="text"
                    value={editing.no}
                    onChange={(e) => setEditing({ ...editing, no: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">First Name</label>
                  <input
                    type="text"
                    required
                    value={editing.firstName}
                    onChange={(e) => setEditing({ ...editing, firstName: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Last Name</label>
                  <input
                    type="text"
                    required
                    value={editing.lastName}
                    onChange={(e) => setEditing({ ...editing, lastName: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Position</label>
                  <input
                    type="text"
                    value={editing.position}
                    onChange={(e) => setEditing({ ...editing, position: e.target.value })}
                    placeholder="G, F, G/F, C"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Class Year</label>
                  <select
                    value={editing.year}
                    onChange={(e) => setEditing({ ...editing, year: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">—</option>
                    <option value="Fr.">Fr.</option>
                    <option value="So.">So.</option>
                    <option value="Jr.">Jr.</option>
                    <option value="Sr.">Sr.</option>
                    <option value="Gr.">Gr.</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Height</label>
                  <input
                    type="text"
                    value={editing.height}
                    onChange={(e) => setEditing({ ...editing, height: e.target.value })}
                    placeholder="5-9"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Hometown</label>
                  <input
                    type="text"
                    value={editing.hometown}
                    onChange={(e) => setEditing({ ...editing, hometown: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">High School</label>
                  <input
                    type="text"
                    value={editing.highSchool}
                    onChange={(e) => setEditing({ ...editing, highSchool: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Major</label>
                  <input
                    type="text"
                    value={editing.major}
                    onChange={(e) => setEditing({ ...editing, major: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Pronunciation
                  </label>
                  <input
                    type="text"
                    value={editing.pronunciation}
                    onChange={(e) => setEditing({ ...editing, pronunciation: e.target.value })}
                    placeholder="e.g., ree-AH-lee"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-1.5 rounded-lg text-sm text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-gc-navy text-white hover:bg-gc-navyLight"
                >
                  Save Player
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
            <div className="bg-gc-navy text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-base">Bulk Import Roster (CSV / TSV)</h3>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-600">
                Paste rows directly from Google Sheets (tab-separated) or CSV in column order:
                <code className="block mt-1 p-2 rounded bg-slate-100 text-[11px]">
                  No | Name | Position | Year | Height | Hometown | High School | Major | Pronunciation
                </code>
              </p>
              <textarea
                rows={8}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'1\tOlivia Jones\tG\tSo.\t5-3\tAlexandria, Va.\tWest Potomac\tBusiness\t'}
                className="w-full p-3 rounded-lg border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-gc-navy focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-1.5 rounded-lg text-sm text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-gc-navy text-white hover:bg-gc-navyLight"
                >
                  Import Players
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
