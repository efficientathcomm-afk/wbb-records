import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Cloud,
  CloudOff,
  Database,
  HardDrive,
  Home,
  Layers,
  RefreshCw,
  Search,
  Settings,
  Trophy,
  Upload,
} from 'lucide-react';
import BasketballIcon from './BasketballIcon.jsx';

export const PILLAR_NAV = [
  {
    id: 'roster',
    label: '1. Roster & Bios',
    icon: Database,
    activeClass: 'bg-cyan-600 text-white shadow-sm',
  },
  {
    id: 'ingestion',
    label: '2. XML Ingestion',
    icon: Upload,
    activeClass: 'bg-amber-500 text-slate-950 shadow-sm',
  },
  {
    id: 'team',
    label: '3. Team & Splits',
    icon: ClipboardList,
    activeClass: 'bg-indigo-600 text-white shadow-sm',
  },
  {
    id: 'individual',
    label: '4. Individual Stats',
    icon: Layers,
    activeClass: 'bg-emerald-600 text-white shadow-sm',
  },
  {
    id: 'records',
    label: '5. Record Book',
    icon: Trophy,
    activeClass: 'bg-rose-600 text-white shadow-sm',
  },
];

export default function Header({
  activePillar,
  onSelectPillar,
  roster,
  gamesCount,
  cloudStatus = 'local',
  cloudSourceDetail = 'Click to refresh from Firestore',
  onRefreshCloud,
  onSelectPlayer,
  onOpenSettings,
}) {
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return roster
      .filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          String(p.no || '').toLowerCase().includes(q) ||
          p.position?.toLowerCase().includes(q) ||
          p.hometown?.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [globalSearch, roster]);

  return (
    <header className="bg-[#083344] text-white border-b border-cyan-900 sticky top-0 z-30">
      {/* =================================================================== */}
      {/* TOP GLOBAL HEADER                                                   */}
      {/* =================================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div
          onClick={() => onSelectPillar('home')}
          className="flex items-center gap-3 cursor-pointer group min-w-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-[#22d3ee] flex items-center justify-center shadow-lg shadow-[#083344]/50 shrink-0">
            <BasketballIcon className="w-5 h-5 text-[#083344]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight leading-tight truncate group-hover:text-[#22d3ee] transition">
              Gettysburg Women's Basketball Command Hub
            </h1>
            <p className="text-[11px] text-cyan-200/80 hidden sm:block">
              Program History and Records
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Global Player Quick Search */}
          <div ref={searchRef} className="relative hidden md:block w-52">
            <span className="pointer-events-none absolute left-2.5 top-2 text-cyan-300/70">
              <Search className="h-3.5 w-3.5" />
            </span>
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search player..."
              className="w-full rounded-lg border border-cyan-800 bg-[#0e4f68]/70 py-1.5 pl-8 pr-3 text-xs text-white placeholder-cyan-200/70 focus:border-[#22d3ee] focus:bg-[#0e4f68] focus:outline-none"
            />
            {searchOpen && globalSearchResults.length > 0 && (
              <div className="absolute right-0 z-40 mt-1 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl">
                {globalSearchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectPlayer(p.playerKey);
                      setGlobalSearch('');
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-cyan-50"
                  >
                    <div>
                      <div className="font-bold text-[#083344]">
                        {p.no ? `#${p.no} ` : ''}
                        {p.name}
                      </div>
                      {p.hometown && (
                        <div className="text-[10px] text-slate-500">{p.hometown}</div>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {[p.year, p.position].filter(Boolean).join(' • ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Cloud Sync Status Button */}
          <button
            type="button"
            onClick={onRefreshCloud}
            disabled={cloudStatus === 'syncing'}
            title={cloudSourceDetail}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
              cloudStatus === 'synced'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                : cloudStatus === 'syncing'
                  ? 'bg-[#0e4f68] text-cyan-200 border-cyan-800'
                  : cloudStatus === 'local'
                    ? 'bg-amber-500/15 text-amber-200 border-amber-500/30 hover:bg-amber-500/25'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
            }`}
          >
            {cloudStatus === 'synced' ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">
                  Cloud Synced ({roster.length} / {gamesCount})
                </span>
              </>
            ) : cloudStatus === 'syncing' ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#22d3ee]" />
                <span className="hidden sm:inline">Syncing...</span>
              </>
            ) : cloudStatus === 'local' ? (
              <>
                <HardDrive className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">
                  Local ({roster.length} / {gamesCount})
                </span>
              </>
            ) : (
              <>
                <CloudOff className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden sm:inline">Cloud Error</span>
              </>
            )}
          </button>

          {/* Settings / Backup */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings & Backup"
            className="inline-flex items-center justify-center p-2 rounded-lg bg-[#0e4f68]/70 hover:bg-[#0e4f68] text-cyan-100 border border-cyan-800 transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Return to Landing Button */}
          {activePillar !== 'home' && (
            <button
              type="button"
              onClick={() => onSelectPillar('home')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#0e4f68] hover:bg-cyan-800 text-cyan-100 border border-cyan-700 transition cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#22d3ee]" />
              <span>Command Hub</span>
            </button>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* PILLAR NAVIGATION SUB-BAR (Hidden on Home)                          */}
      {/* =================================================================== */}
      {activePillar !== 'home' && (
        <div className="bg-black/30 border-t border-cyan-900/80 overflow-x-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 py-1.5 text-xs font-semibold whitespace-nowrap">
            {PILLAR_NAV.map((nav) => {
              const Icon = nav.icon;
              const active = activePillar === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => onSelectPillar(nav.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    active
                      ? nav.activeClass
                      : 'text-cyan-200/80 hover:text-white hover:bg-[#0e4f68]/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
