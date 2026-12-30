import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  BookOpen,
  Cloud,
  Database,
  FileUp,
  HardDrive,
  Search,
  Settings,
  Split,
  TrendingUp,
  Users,
} from 'lucide-react';

export const PILLARS = [
  { id: 'roster', label: 'Roster & Bios', short: '1. Roster', icon: Users },
  { id: 'ingestion', label: 'XML Ingestion', short: '2. XML Ingest', icon: FileUp },
  { id: 'team', label: 'Team & Splits', short: '3. Team Splits', icon: Split },
  { id: 'individual', label: 'Individual Stats', short: '4. Individual', icon: TrendingUp },
  { id: 'records', label: 'Record Book & TSV', short: '5. Records', icon: BookOpen },
];

export default function Header({
  activePillar,
  onSelectPillar,
  roster,
  gamesCount,
  storageSource,
  currentSeason,
  onSelectPlayer,
  onOpenSettings,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return roster.slice(0, 8);
    return roster
      .filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          String(p.no || '').toLowerCase().includes(q) ||
          p.hometown?.toLowerCase().includes(q) ||
          p.position?.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [query, roster]);

  return (
    <header className="bg-gc-navy text-white shadow-lg sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Row: Brand + Global Search + Sync Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-gc-orange text-gc-navyDark flex items-center justify-center font-black text-sm shrink-0 shadow">
              WBB
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  Gettysburg Women&apos;s Basketball
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-gc-orange/20 text-gc-orange border border-gc-orange/40">
                  {currentSeason}
                </span>
              </div>
              <p className="text-xs text-blue-200 truncate">
                Command Hub &bull; {gamesCount} game{gamesCount === 1 ? '' : 's'} &bull;{' '}
                {roster.length} player{roster.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Global Player Search */}
            <div ref={searchRef} className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-blue-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                placeholder="Search player..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-gc-navyDark/80 border border-white/15 text-sm text-white placeholder:text-blue-300/70 focus:outline-none focus:ring-2 focus:ring-gc-orange"
              />
              {open && (
                <div className="absolute right-0 left-0 mt-1.5 bg-white text-slate-900 rounded-lg shadow-xl border border-slate-200 overflow-hidden z-50">
                  {matches.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-slate-500">
                      No matching players on roster.
                    </div>
                  ) : (
                    <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {matches.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPlayer(p.playerKey);
                              setQuery('');
                              setOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 transition"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-gc-navy text-white text-xs font-bold shrink-0">
                                {p.no || '-'}
                              </span>
                              <span className="text-sm font-medium truncate">{p.name}</span>
                            </div>
                            <span className="text-[11px] text-slate-500 shrink-0">
                              {p.year} &bull; {p.position}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Storage Mode Badge */}
            <div
              title={
                storageSource === 'firebase'
                  ? 'Connected to Firebase Firestore'
                  : 'Running in localStorage mode (configure .env for Firestore)'
              }
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                storageSource === 'firebase'
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                  : 'bg-white/10 text-blue-100 border-white/15'
              }`}
            >
              {storageSource === 'firebase' ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : (
                <HardDrive className="w-3.5 h-3.5" />
              )}
              <span>{storageSource === 'firebase' ? 'Firestore' : 'Local'}</span>
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-blue-100 transition"
              title="Settings & Backup"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Row: 5-Pillar Nav */}
        <nav className="flex items-center gap-1 overflow-x-auto py-2 no-scrollbar">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            const active = activePillar === pillar.id;
            return (
              <button
                key={pillar.id}
                type="button"
                onClick={() => onSelectPillar(pillar.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                  active
                    ? 'bg-gc-orange text-gc-navyDark shadow'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{pillar.short}</span>
              </button>
            );
          })}
          <div className="ml-auto hidden lg:flex items-center gap-1.5 text-[11px] text-blue-200/80 pl-3">
            <Database className="w-3.5 h-3.5 text-gc-orange" />
            <span>Phase 1 &bull; Genius &amp; Presto XML</span>
          </div>
        </nav>
      </div>
    </header>
  );
}
