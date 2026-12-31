import React, { useState } from 'react';
import { ClipboardPaste, FileSpreadsheet, Split, TrendingUp } from 'lucide-react';
import PillarTeamSplits from './PillarTeamSplits.jsx';
import PillarIndividual from './PillarIndividual.jsx';
import NcaaRankingsPaste from './NcaaRankingsPaste.jsx';
import AllTimeResultsImporter from './AllTimeResultsImporter.jsx';

export default function PillarEnhancedReports({
  games = [],
  roster = [],
  playerGames = [],
  currentSeason = '2026-27',
  currentCoach = 'Nate Davis',
  allTimeGames = [],
  onAllTimeImported,
  selectedPlayerKey = null,
  onSelectPlayer,
}) {
  const [group, setGroup] = useState(selectedPlayerKey ? 'individual' : 'team');

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setGroup('team')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
              group === 'team'
                ? 'bg-[#083344] text-[#22d3ee] border-[#083344]'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <Split className="h-4 w-4" />
            Team Reports
          </button>
          <button
            type="button"
            onClick={() => setGroup('individual')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
              group === 'individual'
                ? 'bg-[#083344] text-[#22d3ee] border-[#083344]'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            Individual Reports
          </button>
          <button
            type="button"
            onClick={() => setGroup('rankings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
              group === 'rankings'
                ? 'bg-[#083344] text-[#22d3ee] border-[#083344]'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <ClipboardPaste className="h-4 w-4" />
            NCAA Rankings
          </button>
          <button
            type="button"
            onClick={() => setGroup('alltime')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
              group === 'alltime'
                ? 'bg-[#083344] text-[#22d3ee] border-[#083344]'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            All-Time Import
          </button>
        </div>
        <span className="text-[11px] font-semibold text-slate-500">
          {allTimeGames.length > 0
            ? `${allTimeGames.length.toLocaleString()} all-time WBB games loaded`
            : 'All 13 Sheets reports \u2022 TSV exports inside each tab'}
        </span>
      </div>

      {group === 'team' && (
        <PillarTeamSplits
          games={games}
          currentSeason={currentSeason}
          currentCoach={currentCoach}
          allTimeGames={allTimeGames}
        />
      )}

      {group === 'individual' && (
        <PillarIndividual
          roster={roster}
          playerGames={playerGames}
          currentSeason={currentSeason}
          selectedPlayerKey={selectedPlayerKey}
          onSelectPlayer={onSelectPlayer}
        />
      )}

      {group === 'rankings' && <NcaaRankingsPaste seasonId={currentSeason} />}

      {group === 'alltime' && (
        <AllTimeResultsImporter
          defaultSportFilter="WBB"
          onImportComplete={() => {
            if (typeof onAllTimeImported === 'function') onAllTimeImported();
          }}
        />
      )}
    </div>
  );
}
