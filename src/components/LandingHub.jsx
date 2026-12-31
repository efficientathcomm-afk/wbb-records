import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileUp,
  Split,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';

export default function LandingHub({
  seasons,
  selectedSeason,
  setSelectedSeason,
  games,
  playerGames,
  roster,
  onSelectPillar,
}) {
  const seasonGames = useMemo(
    () =>
      selectedSeason === 'ALL'
        ? games
        : games.filter((g) => g.season === selectedSeason),
    [games, selectedSeason]
  );

  const seasonGameIds = useMemo(
    () => new Set(seasonGames.map((g) => g.gameId)),
    [seasonGames]
  );

  const seasonPlayerGames = useMemo(
    () => playerGames.filter((pg) => seasonGameIds.has(pg.gameId)),
    [playerGames, seasonGameIds]
  );

  const stats = useMemo(() => {
    let w = 0;
    let l = 0;
    let ccW = 0;
    let ccL = 0;
    let home = 0;
    let away = 0;
    let neutral = 0;

    for (const g of seasonGames) {
      const target = Number(g.targetScore ?? g.gcScore ?? g.teamScore ?? 0);
      const opp = Number(g.oppScore ?? 0);
      const res = String(g.result || '').toUpperCase();
      const isWin = res === 'W' || (!res && target > opp);
      const isLoss = res === 'L' || (!res && target < opp);

      if (isWin) {
        w += 1;
        if (g.isConference) ccW += 1;
      } else if (isLoss) {
        l += 1;
        if (g.isConference) ccL += 1;
      }

      const loc = String(g.locationType || g.siteType || '').toLowerCase();
      if (loc.startsWith('h')) home += 1;
      else if (loc.startsWith('a')) away += 1;
      else if (loc.startsWith('n') || g.isNeutral) neutral += 1;
    }

    const activePlayerKeys = new Set(seasonPlayerGames.map((pg) => pg.playerKey));

    return {
      w,
      l,
      ccW,
      ccL,
      home,
      away,
      neutral,
      totalGames: seasonGames.length,
      playerLines: seasonPlayerGames.length,
      activeCount: activePlayerKeys.size,
    };
  }, [seasonGames, seasonPlayerGames]);

  const pillars = [
    {
      id: 'roster',
      step: 'PILLAR 1',
      title: 'Roster & Bios',
      subtitle: 'Player Directory, Class Years & Cross-Season Matching',
      description:
        'Manage jersey numbers, names, positions, heights, class years, hometowns, and high schools with quick-add and bulk roster sync.',
      icon: Users,
      metric: `${roster.length} Players${stats.activeCount ? ` • ${stats.activeCount} Active` : ''}`,
      actionLabel: 'Open Roster',
    },
    {
      id: 'ingestion',
      step: 'PILLAR 2',
      title: 'XML Ingestion',
      subtitle: 'Genius Sports + PrestoSports Dual-Format Parser',
      description:
        'Upload Genius Sports or PrestoSports box score XML files to parse game lines, quarters, team totals, and player stat lines into Firestore.',
      icon: FileUp,
      metric: `${stats.totalGames} Games • ${stats.playerLines} Lines`,
      actionLabel: 'Open XML Ingestion',
    },
    {
      id: 'team',
      step: 'PILLAR 3',
      title: 'Team & Splits',
      subtitle: 'Record When Matrix, Superlatives & Last Time Reports',
      description:
        'Track situational Record When splits, team single-game superlatives, Team Last Time benchmarks, and the full searchable GameData log.',
      icon: Split,
      metric: `${stats.w}-${stats.l} • CC ${stats.ccW}-${stats.ccL}`,
      actionLabel: 'Open Team Splits',
    },
    {
      id: 'individual',
      step: 'PILLAR 4',
      title: 'Individual Stats',
      subtitle: 'Season/Career Totals, Highs (2x Ties) & Streaks',
      description:
        'View season and career totals, Season & Career Highs with 2x tie formatting, superlatives, current/longest streaks, and player game logs.',
      icon: TrendingUp,
      metric: `${stats.playerLines} Season Lines`,
      actionLabel: 'Open Individual Stats',
    },
    {
      id: 'records',
      step: 'PILLAR 5',
      title: 'Record Book & TSV',
      subtitle: 'All 13 Legacy TSV Exports & Top-25 Leaderboards',
      description:
        'One-click tab-delimited copy and download for all 13 WBB InDesign reports plus Top-25 Season and Career record tables.',
      icon: BookOpen,
      metric: '13 TSV Reports • Top 25',
      actionLabel: 'Open Record Book',
    },
  ];

  return (
    <div className="space-y-6">
      {/* SEASON SNAPSHOT BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Season View
            </div>
            <select
              aria-label="Select Season"
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="mt-1 bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-sm font-extrabold text-[#083344] focus:outline-none focus:ring-2 focus:ring-[#22d3ee]"
            >
              {seasons.map((season) => (
                <option key={season} value={season}>
                  {season === 'ALL' ? 'All Seasons' : `${season} Season`}
                </option>
              ))}
            </select>
          </div>

          <div className="h-9 w-px bg-slate-200 hidden sm:block" />

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Overall Record
            </div>
            <div className="text-xl font-black text-[#083344] tabular-nums">
              {stats.w}-{stats.l}{' '}
              <span className="text-xs font-semibold text-slate-500">
                (CC {stats.ccW}-{stats.ccL})
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Roster Coverage
            </div>
            <div className="text-xl font-black text-slate-900 tabular-nums">
              {roster.length}{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({stats.activeCount} with GP)
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Games Logged
            </div>
            <div className="text-xl font-black text-slate-900 tabular-nums">
              {stats.totalGames}{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({stats.home}H / {stats.away}A / {stats.neutral}N)
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onSelectPillar('roster')}
            className="inline-flex items-center gap-1.5 bg-[#083344] hover:bg-[#0e4f68] text-white text-xs font-bold px-3.5 py-2 rounded-md transition cursor-pointer"
          >
            <Users className="h-3.5 w-3.5 text-[#22d3ee]" />
            Manage Roster
          </button>
          <button
            type="button"
            onClick={() => onSelectPillar('ingestion')}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-md transition cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[#22d3ee]" />
            Ingest XML
          </button>
        </div>
      </div>

      {/* 5-PILLAR CARD GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <div
              key={p.id}
              onClick={() => onSelectPillar(p.id)}
              className="bg-white rounded-xl border border-slate-200 hover:border-[#083344] shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between overflow-hidden group"
            >
              <div>
                <div className="bg-[#083344] text-white px-5 py-3.5 border-b-2 border-[#22d3ee] flex items-center justify-between">
                  <span className="text-[11px] font-extrabold tracking-wider text-[#22d3ee]">
                    {p.step}
                  </span>
                </div>

                <div className="p-5 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-cyan-50 border border-cyan-200 text-[#083344] flex items-center justify-center shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900 group-hover:text-[#083344] transition">
                        {p.title}
                      </h2>
                      <p className="text-xs font-semibold text-slate-500">{p.subtitle}</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    {p.description}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 tabular-nums">{p.metric}</span>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#083344] group-hover:translate-x-0.5 transition">
                  {p.actionLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
