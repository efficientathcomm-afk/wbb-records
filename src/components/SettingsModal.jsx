import React, { useState, useRef } from 'react';
import { Cloud, Download, HardDrive, RefreshCw, Save, Upload, X } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase.js';

export default function SettingsModal({
  open,
  settings,
  onClose,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onResetSeedRoster,
}) {
  const [form, setForm] = useState(settings);
  const fileRef = useRef(null);

  if (!open) return null;

  function handleSave(e) {
    e.preventDefault();
    onSaveSettings({
      ...form,
      defaultTargetTeamId: (form.defaultTargetTeamId || 'GC').trim().toUpperCase(),
    });
    onClose();
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportBackup(parsed);
        onClose();
      } catch {
        alert('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
        <div className="bg-gc-navy text-white px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-bold text-base">Command Hub Settings &amp; Sync</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5">
          {/* Persistence Status */}
          <div
            className={`p-3.5 rounded-lg border flex items-start gap-3 ${
              isFirebaseConfigured
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-blue-50 border-blue-200 text-slate-800'
            }`}
          >
            {isFirebaseConfigured ? (
              <Cloud className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <HardDrive className="w-5 h-5 text-gc-navy shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1">
              <div className="font-semibold text-sm">
                {isFirebaseConfigured ? 'Firebase Firestore Connected' : 'Running in localStorage Mode'}
              </div>
              <p className="opacity-85">
                {isFirebaseConfigured
                  ? 'Changes batch-sync automatically to wbb_games, wbb_player_games, and wbb_roster.'
                  : 'All data persists locally in this browser. Add VITE_FIREBASE_* keys to .env (see .env.example) to enable cloud sync.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Default Target Team ID
              </label>
              <input
                type="text"
                value={form.defaultTargetTeamId}
                onChange={(e) => setForm({ ...form, defaultTargetTeamId: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Current Season
              </label>
              <input
                type="text"
                value={form.currentSeason}
                onChange={(e) => setForm({ ...form, currentSeason: e.target.value })}
                placeholder="2026-27"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Current Head Coach
            </label>
            <input
              type="text"
              value={form.currentCoach}
              onChange={(e) => setForm({ ...form, currentCoach: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          {/* Backup & Restore */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Data Backup &amp; Utilities
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore JSON Backup
              </button>
              <button
                type="button"
                onClick={onResetSeedRoster}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload 2026-27 Roster
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-gc-navy text-white hover:bg-gc-navyLight"
            >
              <Save className="w-4 h-4" />
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
