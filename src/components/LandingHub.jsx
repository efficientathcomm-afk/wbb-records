import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cloud,
  Database,
  FileUp,
  HardDrive,
  RefreshCw,
  Split,
  TrendingUp,
  Users,
  AlertTriangle,
} from 'lucide-react';
import BasketballIcon from './BasketballIcon.jsx';
import { firebaseDiagnostics, isFirebaseConfigured } from '../firebase.js';
import { COLLECTIONS } from '../utils/storage.js';

const PILLAR_CARDS = [
  {
    id: 'roster',
    number: '01',
    title: 'Roster & Bios',
    description:
      'Manage the active Gettysburg WBB roster, player metadata, class years, jersey numbers, and career links.',
    icon: Users,
    accent: 'from-[#083344] to-[#0e4f68]',
    highlights: ['2026-27 Seed Roster', 'Add / Edit / Bulk Sync', 'Player Profile Routing'],
  },
  {
    id: 'ingestion',
    number: '02',
    title: 'XML Ingestion',
    description:
      'Drop Genius Sports or PrestoSports box score XML files to parse game lines, quarters, team totals, and player logs.',
    icon: FileUp,
    accent: 'from-[#0e4f68] to-[#155e75]',
    highlights: ['Genius & Presto Dual Parser', 'Live Box Score Preview', 'Edit / Delete GameData'],
  },
  {
    id: 'team',
    number: '03',
    title: 'Team & Splits',
    description:
      'Full Record When matrix, team superlatives, Last Time reports, and searchable GameData ledger with TSV export.',
    icon: Split,
    accent: 'from-[#083344] to-[#164e63]',
    highlights: ['Record When Matrix', 'Team Superlatives', 'Team Last Time'],
  },
  {
    id: 'individual',
    number: '04',
    title: 'Individual Stats',
    description:
      'Season and career totals, Season/Career Highs with 2x tie formatting, superlatives, and current/longest streaks.',
    icon: TrendingUp,
    accent: 'from-[#164e63] to-[#0e7490]',
    highlights: ['Season & Career Highs', 'Current / Longest Streaks', 'Individual Game Logs'],
  },
  {
    id: 'records',
    number: '05',
    title: 'Record Book & TSV',
    description:
      'One-click tab-delimited copy and download for all 13 legacy WBB reports plus Top-25 Season and Career records.',
    icon: BookOpen,
    accent: 'from-[#083344] to-[#0891b2]',
    highlights: ['All 13 .tsv Reports', 'InDesign Copy Export', 'Top-25 Leaderboards'],
  },
];

export default function LandingHub({
  games,
  playerGames,
  roster,
  currentSeason,
  storageSource,
  syncError,
  onSelectPillar,
  onSyncToFirestore,
  onRefreshFromFirestore,
  onOpenSettings,
}) {
  const [syncing, setSyncing] = useState(false);

  const summary = useMemo(() => {
    const seasonGames = games.filter((g) => !currentSeason || g.season === currentSeason);
    let wins = 0;
    let losses = 0;
    let confWins = 0;
    let confLosses = 0;
    for (const g of seasonGames) {
      const w = Number(g.gcScore ?? g.teamScore ?? 0) > Number(g.oppScore ?? 0);
      const l = Number(g.gcScore ?? g.teamScore ?? 0) < Number(g.oppScore ?? 0);
      if (w) {
        wins += 1;
        if (g.isConference) confWins += 1;
      } else if (l) {
        losses += 1;
        if (g.isConference) confLosses += 1;
      }
    }

    const sorted = [...seasonGames].sort((a, b) =>
      (b.isoDate || '').localeCompare(a.isoDate || '')
    );
    let streak = '—';
    if (sorted.length > 0) {
      const firstWin =
        Number(sorted[0].gcScore ?? sorted[0].teamScore ?? 0) > Number(sorted[0].oppScore ?? 0);
      let count = 0;
      for (const g of sorted) {
        const w = Number(g.gcScore ?? g.teamScore ?? 0) > Number(g.oppScore ?? 0);
        if (w === firstWin) count += 1;
        else break;
      }
      streak = `${firstWin ? 'W' : 'L'}${count}`;
    }

    return {
      seasonCount: seasonGames.length,
      record: `${wins}-${losses}`,
      confRecord: `${confWins}-${confLosses}`,
      streak,
    };
  }, [games, currentSeason]);

  async function handlePush() {
    setSyncing(true);
    try {
      await onSyncToFirestore();
    } finally {
      setSyncing(false);
    }
  }

  async function handleRefresh() {
    setSyncing(true);
    try {
      await onRefreshFromFirestore();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner — Ocean Cyan Theme */}
      <section className="rounded-2xl bg-[#083344] text-white shadow-xl border border-[#22d3ee]/25 overflow-hidden">
        <div className="px-6 py-8 sm:px-8 sm:py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#22d3ee]/15 border border-[#22d3ee]/40 text-[#22d3ee] text-xs font-semibold">
              <BasketballIcon className="w-4 h-4" />
              <span>Gettysburg College Athletics &bull; {currentSeason}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Women&apos;s Basketball Command Hub
            </h2>
            <p className="text-sm text-[#a5f3fc]/85 leading-relaxed">
              Centralized XML-driven database for game logs, roster management, team splits,
              individual highs, streaks, and one-click InDesign TSV exports.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectPillar('ingestion')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22d3ee] text-[#083344] font-bold text-sm hover:bg-[#67e8f9] transition shadow"
              >
                <FileUp className="w-4 h-4" />
                Ingest XML Box Scores
              </button>
              <button
                type="button"
                onClick={() => onSelectPillar('records')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 text-white border border-white/20 font-semibold text-sm hover:bg-white/20 transition"
              >
                <BookOpen className="w-4 h-4 text-[#22d3ee]" />
                All 13 TSV Exports
              </button>
            </div>
          </div>

          {/* Live KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 lg:w-72">
            <div className="rounded-xl bg-[#04202b]/80 border border-[#22d3ee]/20 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[#a5f3fc]/70 font-semibold">
                {currentSeason} Record
              </div>
              <div className="text-2xl font-black text-white tabular-nums mt-0.5">
                {summary.record}
              </div>
              <div className="text-[11px] text-[#22d3ee] tabular-nums">
                CC: {summary.confRecord}
              </div>
            </div>
            <div className="rounded-xl bg-[#04202b]/80 border border-[#22d3ee]/20 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[#a5f3fc]/70 font-semibold">
                Games Logged
              </div>
              <div className="text-2xl font-black text-white tabular-nums mt-0.5">
                {games.length}
              </div>
              <div className="text-[11px] text-[#a5f3fc]/80 tabular-nums">
                {playerGames.length} player lines
              </div>
            </div>
            <div className="rounded-xl bg-[#04202b]/80 border border-[#22d3ee]/20 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[#a5f3fc]/70 font-semibold">
                Active Roster
              </div>
              <div className="text-2xl font-black text-white tabular-nums mt-0.5">
                {roster.length}
              </div>
              <div className="text-[11px] text-[#a5f3fc]/80">Players loaded</div>
            </div>
            <div className="rounded-xl bg-[#04202b]/80 border border-[#22d3ee]/20 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-[#a5f3fc]/70 font-semibold">
                Streak
              </div>
              <div className="text-2xl font-black text-[#22d3ee] tabular-nums mt-0.5">
                {summary.streak}
              </div>
              <div className="text-[11px] text-[#a5f3fc]/80">{summary.seasonCount} GP</div>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Pillar Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
            Command Hub Pillars
          </h3>
          <span className="text-xs text-slate-500">Select a module to open</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PILLAR_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectPillar(card.id)}
                className="group text-left bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-[#22d3ee] transition overflow-hidden flex flex-col"
              >
                <div className={`bg-gradient-to-r ${card.accent} px-5 py-4 flex items-center justify-between text-white`}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#22d3ee]/15 border border-[#22d3ee]/40 text-[#22d3ee] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold tracking-widest uppercase text-[#a5f3fc]/80">
                        Pillar {card.number}
                      </div>
                      <h4 className="text-base font-bold leading-tight">{card.title}</h4>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#22d3ee] opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition" />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {card.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {card.highlights.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyan-50 text-[#083344] border border-cyan-200/80"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}

          {/* 6th Card: Firebase Database Status & Sync */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="bg-[#083344] px-5 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                    storageSource === 'firebase'
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                  }`}
                >
                  {storageSource === 'firebase' ? (
                    <Cloud className="w-5 h-5" />
                  ) : (
                    <HardDrive className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold tracking-widest uppercase text-[#a5f3fc]/80">
                    Database Sync
                  </div>
                  <h4 className="text-base font-bold leading-tight">Firebase Firestore</h4>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  storageSource === 'firebase'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                }`}
              >
                {storageSource === 'firebase' ? 'Connected' : 'Local Only'}
              </span>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-2 text-xs text-slate-600">
                {storageSource === 'firebase' ? (
                  <div className="flex items-start gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Synced to project{' '}
                      <strong className="font-semibold">{firebaseDiagnostics.projectId}</strong>.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {syncError
                        ? `Firestore error: ${syncError}`
                        : isFirebaseConfigured
                          ? 'Firebase keys detected, currently showing cached data.'
                          : `Add missing .env / Vercel vars: ${firebaseDiagnostics.missingKeys.slice(0, 3).join(', ')}${firebaseDiagnostics.missingKeys.length > 3 ? '…' : ''}`}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200 font-mono text-[10px] text-slate-700 flex items-center justify-between">
                    <span>{COLLECTIONS.games}</span>
                    <span className="font-bold">{games.length}</span>
                  </div>
                  <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200 font-mono text-[10px] text-slate-700 flex items-center justify-between">
                    <span>{COLLECTIONS.playerGames}</span>
                    <span className="font-bold">{playerGames.length}</span>
                  </div>
                  <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200 font-mono text-[10px] text-slate-700 flex items-center justify-between">
                    <span>{COLLECTIONS.roster}</span>
                    <span className="font-bold">{roster.length}</span>
                  </div>
                  <div className="px-2 py-1 rounded bg-slate-50 border border-slate-200 font-mono text-[10px] text-slate-700 flex items-center justify-between">
                    <span>{COLLECTIONS.settings}</span>
                    <span className="font-bold">1</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={!isFirebaseConfigured || syncing}
                  onClick={handlePush}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#083344] text-[#22d3ee] text-xs font-bold hover:bg-[#0e4f68] disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <Database className="w-3.5 h-3.5" />
                  {syncing ? 'Syncing...' : 'Push Local → DB'}
                </button>
                <button
                  type="button"
                  disabled={!isFirebaseConfigured || syncing}
                  onClick={handleRefresh}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title="Reload from Firestore"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold hover:bg-slate-200 transition"
                >
                  Backup
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
