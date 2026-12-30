import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { toDisplayDate, toIsoDate } from '../utils/formatters.js';

export default function EditGameModal({ game, onClose, onSave }) {
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (game) {
      setForm({
        ...game,
        targetRank: game.targetRank ?? '',
        opponentRank: game.opponentRank ?? '',
        notes: game.notes ?? '',
        startTime: game.startTime ?? '',
        location: game.location ?? '',
        firstPoints: game.firstPoints || '-',
        locationType: game.locationType || 'H',
        otCount: game.otCount || 0,
      });
    }
  }, [game]);

  if (!game || !form) return null;

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const targetScore = Number(form.targetScore) || 0;
    const oppScore = Number(form.oppScore) || 0;
    const otCount = Math.max(0, parseInt(form.otCount, 10) || 0);
    const isoDate = toIsoDate(form.isoDate);
    onSave({
      ...form,
      isoDate,
      displayDate: toDisplayDate(isoDate),
      targetScore,
      oppScore,
      result: targetScore > oppScore ? 'W' : targetScore < oppScore ? 'L' : 'T',
      otCount,
      otLabel: otCount === 0 ? 'none' : otCount === 1 ? 'OT' : `${otCount}OT`,
      isNeutral: form.locationType === 'N',
      targetRank: form.targetRank === '' ? '' : parseInt(form.targetRank, 10) || '',
      opponentRank: form.opponentRank === '' ? '' : parseInt(form.opponentRank, 10) || '',
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200">
        <div className="bg-gc-navy text-white px-5 py-3.5 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">Edit Game Metadata</h2>
            <p className="text-xs text-blue-200">
              {game.gameId} &bull; {game.sourceFormat}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
              <input
                type="date"
                value={form.isoDate}
                onChange={(e) => setField('isoDate', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-gc-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Start Time</label>
              <input
                type="text"
                value={form.startTime}
                onChange={(e) => setField('startTime', e.target.value)}
                placeholder="6:00 PM"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-gc-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location Type</label>
              <select
                value={form.locationType}
                onChange={(e) => setField('locationType', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-gc-navy focus:outline-none"
              >
                <option value="H">Home (H)</option>
                <option value="A">Away (A)</option>
                <option value="N">Neutral (N)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Opponent</label>
              <input
                type="text"
                value={form.opponent}
                onChange={(e) => setField('opponent', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-gc-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                City / Venue
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setField('location', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-gc-navy focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">GC Score</label>
              <input
                type="number"
                value={form.targetScore}
                onChange={(e) => setField('targetScore', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Opp Score</label>
              <input
                type="number"
                value={form.oppScore}
                onChange={(e) => setField('oppScore', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">OT Periods</label>
              <input
                type="number"
                min="0"
                value={form.otCount}
                onChange={(e) => setField('otCount', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">GC Rank</label>
              <input
                type="number"
                min="1"
                max="25"
                value={form.targetRank}
                onChange={(e) => setField('targetRank', e.target.value)}
                placeholder="NR"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Opp Rank</label>
              <input
                type="number"
                min="1"
                max="25"
                value={form.opponentRank}
                onChange={(e) => setField('opponentRank', e.target.value)}
                placeholder="NR"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                First Points Scored By
              </label>
              <select
                value={form.firstPoints}
                onChange={(e) => setField('firstPoints', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="GC">Gettysburg (GC)</option>
                <option value="Opp">Opponent (Opp)</option>
                <option value="-">Unknown (-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Attendance</label>
              <input
                type="number"
                min="0"
                value={form.attendance || 0}
                onChange={(e) => setField('attendance', parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 py-2 px-3 rounded-lg bg-slate-50 border border-slate-200">
            {[
              ['isConference', 'Conference (CC)'],
              ['isPostseason', 'Postseason'],
              ['isDoubleheader', 'Doubleheader w/ Men'],
              ['isNight', 'Night Game'],
            ].map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form[key])}
                  onChange={(e) => setField(key, e.target.checked)}
                  className="rounded border-slate-300 text-gc-navy focus:ring-gc-navy"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Optional game notes, tournament name, or context..."
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-gc-navy focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-gc-navy text-white hover:bg-gc-navyLight transition"
            >
              <Save className="w-4 h-4" />
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
