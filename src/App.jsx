import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import Header from './components/Header.jsx';
import LandingHub from './components/LandingHub.jsx';
import BasketballIcon from './components/BasketballIcon.jsx';
import PillarRoster from './components/PillarRoster.jsx';
import PillarIngestion from './components/PillarIngestion.jsx';
import PillarLiveCheck from './components/PillarLiveCheck.jsx';
import PillarEnhancedReports from './components/PillarEnhancedReports.jsx';
import PillarRecordBook from './components/PillarRecordBook.jsx';
import EditGameModal from './components/EditGameModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import {
  DEFAULT_SEASON_RULES,
  DEFAULT_SETTINGS,
  deleteRosterPlayer,
  deleteSingleGame,
  exportBackupJson,
  loadAllData,
  restoreBackupJson,
  saveRosterList,
  saveSeasonRule,
  saveSettings,
  updateSingleGame,
  upsertGamesBatch,
} from './utils/storage.js';
import { loadSportAllTimeResults, saveGameResultsToSharedDb } from './utils/resultsStorage.js';
import { SEED_ROSTER_2026_27 } from './data/seedRoster202627.js';

export default function App() {
  const [activePillar, setActivePillar] = useState('home');
  const [games, setGames] = useState([]);
  const [allTimeGames, setAllTimeGames] = useState([]);
  const [playerGames, setPlayerGames] = useState([]);
  const [roster, setRoster] = useState([]);
  const [seasonRules, setSeasonRules] = useState(DEFAULT_SEASON_RULES);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [selectedSeason, setSelectedSeason] = useState(DEFAULT_SETTINGS.currentSeason);
  const [cloudStatus, setCloudStatus] = useState('syncing');
  const [cloudSourceDetail, setCloudSourceDetail] = useState('Connecting to Firestore...');
  const [loading, setLoading] = useState(true);

  const [selectedPlayerKey, setSelectedPlayerKey] = useState(null);
  const [editingGame, setEditingGame] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  async function refreshAllTimeResults() {
    const res = await loadSportAllTimeResults('WBB');
    setAllTimeGames(Array.isArray(res.games) ? res.games : []);
    return res;
  }

  async function fetchFromFirebase() {
    setCloudStatus('syncing');
    const data = await loadAllData();
    setGames(data.games);
    setPlayerGames(data.playerGames);
    setRoster(data.roster);
    setSeasonRules(data.seasonRules || DEFAULT_SEASON_RULES);
    setSettings(data.settings);
    setSelectedSeason((prev) =>
      prev === 'ALL' ? prev : data.settings.currentSeason || DEFAULT_SETTINGS.currentSeason
    );

    if (data.syncError) {
      setCloudStatus('error');
      setCloudSourceDetail(`Firestore error: ${data.syncError}`);
      setStatusBanner(`Using localStorage cache (${data.syncError})`);
    } else if (data.source === 'firebase') {
      setCloudStatus('synced');
      setCloudSourceDetail('Synced with Firebase Firestore (click to refresh)');
    } else {
      setCloudStatus('local');
      setCloudSourceDetail('Running in localStorage mode (configure .env for Firestore)');
    }
    setLoading(false);
    // Load shared all-time results in the background so it never blocks app startup
    refreshAllTimeResults().catch((err) => {
      console.warn('Background all-time results load failed:', err);
    });
    return data;
  }

  useEffect(() => {
    fetchFromFirebase();
  }, []);

  const seasons = useMemo(() => {
    const set = new Set();
    if (settings.currentSeason) set.add(settings.currentSeason);
    for (const r of seasonRules) {
      if (r.seasonId) set.add(r.seasonId);
    }
    for (const g of games) {
      if (g.season) set.add(g.season);
    }
    for (const ag of allTimeGames) {
      if (ag.season) set.add(ag.season);
    }
    const sorted = Array.from(set).sort((a, b) => b.localeCompare(a));
    return [...sorted, 'ALL'];
  }, [games, allTimeGames, seasonRules, settings.currentSeason]);

  function handleSelectPlayer(playerKey) {
    setSelectedPlayerKey(playerKey);
    if (playerKey) setActivePillar('reports');
  }

  function handleSelectPillar(id) {
    setActivePillar(id);
    if (id !== 'reports') setSelectedPlayerKey(null);
  }

  async function handleSavePlayer(player) {
    const exists = roster.some((p) => p.id === player.id);
    const next = exists
      ? roster.map((p) => (p.id === player.id ? player : p))
      : [...roster, player];
    setRoster(next);
    await saveRosterList(next);
    setStatusBanner(`${exists ? 'Updated' : 'Added'} ${player.name}.`);
  }

  async function handleBulkAddPlayers(newPlayers) {
    const map = new Map(roster.map((p) => [p.id, p]));
    for (const p of newPlayers) {
      map.set(p.id, p);
    }
    const next = Array.from(map.values());
    setRoster(next);
    await saveRosterList(next);
    setStatusBanner(`Synced ${newPlayers.length} player${newPlayers.length === 1 ? '' : 's'} to roster.`);
  }

  async function handleMergePlayers(primaryId, duplicateId) {
    const primary = roster.find((p) => p.id === primaryId);
    const dup = roster.find((p) => p.id === duplicateId);
    if (!primary || !dup) return;

    const pSeasons =
      Array.isArray(primary.seasons) && primary.seasons.length
        ? primary.seasons
        : [primary.season];
    const dSeasons =
      Array.isArray(dup.seasons) && dup.seasons.length ? dup.seasons : [dup.season];

    const merged = {
      ...primary,
      seasons: Array.from(new Set([...pSeasons, ...dSeasons].filter(Boolean))),
      height: primary.height || dup.height || '',
      hometown: primary.hometown || dup.hometown || '',
      highSchool: primary.highSchool || dup.highSchool || '',
      major: primary.major || dup.major || '',
      pronunciation: primary.pronunciation || dup.pronunciation || '',
    };

    const next = roster
      .filter((p) => p.id !== duplicateId)
      .map((p) => (p.id === primaryId ? merged : p));
    setRoster(next);
    await deleteRosterPlayer(duplicateId, roster);
    await saveRosterList(next);
    setStatusBanner(`Merged ${dup.name} into ${primary.name}.`);
  }

  async function handleDeletePlayer(playerId) {
    const next = await deleteRosterPlayer(playerId, roster);
    setRoster(next);
    setStatusBanner('Removed player from roster.');
  }

  async function handleCommitParsedGames(parsedEntries) {
    const res = await upsertGamesBatch(parsedEntries, games, playerGames);
    setGames(res.games);
    setPlayerGames(res.playerGames);

    const committedGames = parsedEntries.map((entry) => entry.game).filter(Boolean);
    let sharedSuffix = '';
    try {
      const sharedRes = await saveGameResultsToSharedDb(committedGames, {
        sportAbbr: 'WBB',
        defaultCoach: settings.currentCoach || DEFAULT_SETTINGS.currentCoach,
      });
      if (sharedRes.ok && sharedRes.source === 'resultsDb') {
        sharedSuffix = ` + synced to alltime_results`;
        refreshAllTimeResults().catch(() => {});
      } else if (!sharedRes.ok) {
        sharedSuffix = ` (alltime_results sync failed: ${sharedRes.error})`;
      }
    } catch (err) {
      sharedSuffix = ` (alltime_results sync error: ${err?.message || 'unknown'})`;
    }

    if (res.syncError) {
      setCloudStatus('error');
      setCloudSourceDetail(`Firestore error: ${res.syncError}`);
      setStatusBanner(
        `Saved ${parsedEntries.length} game${parsedEntries.length === 1 ? '' : 's'} locally (${res.syncError})${sharedSuffix}`
      );
    } else {
      if (res.synced) setCloudStatus('synced');
      setStatusBanner(
        `Imported ${parsedEntries.length} game${parsedEntries.length === 1 ? '' : 's'} (${res.synced ? 'Firestore' : 'Local'})${sharedSuffix}.`
      );
    }
  }

  async function handleSaveGame(updatedGame) {
    const nextGames = await updateSingleGame(updatedGame, games);
    setGames(nextGames);
    setEditingGame(null);
    setStatusBanner(`Saved ${updatedGame.opponent}.`);
  }

  async function handleBulkAddGames(newGames) {
    let nextGames = [...games];
    for (const g of newGames) {
      nextGames = await updateSingleGame(g, nextGames);
    }
    setGames(nextGames);
    setStatusBanner(`Imported ${newGames.length} scheduled game${newGames.length === 1 ? '' : 's'}.`);
  }

  async function handleDeleteGame(gameId) {
    const res = await deleteSingleGame(gameId, games, playerGames);
    setGames(res.games);
    setPlayerGames(res.playerGames);
    setStatusBanner(`Deleted game ${gameId}.`);
  }

  async function handleSaveSeasonRule(rule) {
    const nextRules = await saveSeasonRule(rule, seasonRules);
    setSeasonRules(nextRules);
    setSelectedSeason(rule.seasonId);
    setStatusBanner(
      `Saved ${rule.seasonId} ruleset (${rule.format === 'halves' ? 'Halves' : 'Quarters'}).`
    );
  }

  async function handleSaveSettings(nextSettings) {
    setSettings(nextSettings);
    if (nextSettings.currentSeason && selectedSeason !== 'ALL') {
      setSelectedSeason(nextSettings.currentSeason);
    }
    const res = await saveSettings(nextSettings);
    if (!res.ok) {
      setCloudStatus('error');
      setStatusBanner(`Settings saved locally (${res.error || 'Firestore sync failed'}).`);
    } else {
      setStatusBanner('Settings saved.');
    }
  }

  async function handleImportBackup(data) {
    const restored = await restoreBackupJson(data);
    setGames(restored.games);
    setPlayerGames(restored.playerGames);
    setRoster(restored.roster);
    setSeasonRules(restored.seasonRules || DEFAULT_SEASON_RULES);
    setSettings(restored.settings);
    if (restored.settings.currentSeason) {
      setSelectedSeason(restored.settings.currentSeason);
    }
    setStatusBanner(
      `Restored backup (${restored.games.length} games, ${restored.roster.length} players).`
    );
  }

  async function handleResetSeedRoster() {
    setRoster(SEED_ROSTER_2026_27);
    await saveRosterList(SEED_ROSTER_2026_27);
    setStatusBanner('Reloaded 2026-27 Gettysburg roster (17 players).');
  }

  const activeSeasonProp =
    selectedSeason === 'ALL' ? settings.currentSeason : selectedSeason;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#083344] text-white">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-cyan-500 to-[#22d3ee] text-[#083344] flex items-center justify-center animate-pulse shadow-lg">
            <BasketballIcon className="w-7 h-7" />
          </div>
          <div className="text-xl font-black tracking-tight">WBB Command Hub</div>
          <p className="text-xs text-cyan-200/80">Connecting to database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <Header
        activePillar={activePillar}
        onSelectPillar={handleSelectPillar}
        roster={roster}
        gamesCount={games.length}
        cloudStatus={cloudStatus}
        cloudSourceDetail={cloudSourceDetail}
        onRefreshCloud={fetchFromFirebase}
        onSelectPlayer={handleSelectPlayer}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* STATUS BANNER */}
      {statusBanner && (
        <div className="bg-cyan-50 border-b border-cyan-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between text-xs font-medium text-[#083344]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-cyan-700" />
              {statusBanner}
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-cyan-800 hover:text-[#083344] p-0.5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activePillar === 'home' && (
          <LandingHub
            seasons={seasons}
            selectedSeason={selectedSeason}
            setSelectedSeason={setSelectedSeason}
            games={games}
            playerGames={playerGames}
            roster={roster}
            onSelectPillar={handleSelectPillar}
          />
        )}

        {activePillar === 'roster' && (
          <PillarRoster
            roster={roster}
            games={games}
            allTimeGames={allTimeGames}
            playerGames={playerGames}
            seasons={seasons}
            seasonRules={seasonRules}
            currentSeason={activeSeasonProp}
            onSelectSeason={setSelectedSeason}
            onSavePlayer={handleSavePlayer}
            onDeletePlayer={handleDeletePlayer}
            onBulkAddPlayers={handleBulkAddPlayers}
            onMergePlayers={handleMergePlayers}
            onSaveGame={handleSaveGame}
            onDeleteGame={handleDeleteGame}
            onBulkAddGames={handleBulkAddGames}
            onSaveSeasonRule={handleSaveSeasonRule}
            onSelectPlayer={handleSelectPlayer}
            onNotify={setStatusBanner}
          />
        )}

        {activePillar === 'ingestion' && (
          <PillarIngestion
            games={games}
            playerGames={playerGames}
            defaultTargetTeamId={settings.defaultTargetTeamId}
            onCommitParsedGames={handleCommitParsedGames}
            onEditGame={(g) => setEditingGame(g)}
            onDeleteGame={handleDeleteGame}
          />
        )}

        {activePillar === 'live' && (
          <PillarLiveCheck
            games={games}
            playerGames={playerGames}
            defaultTargetTeamId={settings.defaultTargetTeamId}
            currentSeason={activeSeasonProp}
            onCommitGame={handleCommitParsedGames}
          />
        )}

        {activePillar === 'reports' && (
          <PillarEnhancedReports
            games={games}
            roster={roster}
            playerGames={playerGames}
            currentSeason={activeSeasonProp}
            currentCoach={settings.currentCoach || DEFAULT_SETTINGS.currentCoach}
            allTimeGames={allTimeGames}
            onAllTimeImported={async () => {
              const res = await refreshAllTimeResults();
              setStatusBanner(
                `Refreshed all-time WBB results (${res.games.length.toLocaleString()} games).`
              );
            }}
            selectedPlayerKey={selectedPlayerKey}
            onSelectPlayer={setSelectedPlayerKey}
          />
        )}

        {activePillar === 'records' && (
          <PillarRecordBook
            games={games}
            playerGames={playerGames}
          />
        )}
      </main>

      <EditGameModal
        game={editingGame}
        onClose={() => setEditingGame(null)}
        onSave={handleSaveGame}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onExportBackup={() =>
          exportBackupJson({ games, playerGames, roster, settings, seasonRules })
        }
        onImportBackup={handleImportBackup}
        onResetSeedRoster={handleResetSeedRoster}
      />
    </div>
  );
}
