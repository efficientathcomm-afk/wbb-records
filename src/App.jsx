import React, { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import LandingHub from './components/LandingHub.jsx';
import BasketballIcon from './components/BasketballIcon.jsx';
import PillarRoster from './components/PillarRoster.jsx';
import PillarIngestion from './components/PillarIngestion.jsx';
import PillarTeamSplits from './components/PillarTeamSplits.jsx';
import PillarIndividual from './components/PillarIndividual.jsx';
import PillarRecordBook from './components/PillarRecordBook.jsx';
import EditGameModal from './components/EditGameModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import {
  DEFAULT_SETTINGS,
  deleteRosterPlayer,
  deleteSingleGame,
  exportBackupJson,
  loadAllData,
  restoreBackupJson,
  saveRosterList,
  saveSettings,
  syncLocalToFirestore,
  updateSingleGame,
  upsertGamesBatch,
} from './utils/storage.js';
import { SEED_ROSTER_2026_27 } from './data/seedRoster202627.js';

export default function App() {
  const [activePillar, setActivePillar] = useState('home');
  const [games, setGames] = useState([]);
  const [playerGames, setPlayerGames] = useState([]);
  const [roster, setRoster] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [storageSource, setStorageSource] = useState('localStorage');
  const [syncError, setSyncError] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedPlayerKey, setSelectedPlayerKey] = useState(null);
  const [editingGame, setEditingGame] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState(null);

  async function refreshData() {
    const data = await loadAllData();
    setGames(data.games);
    setPlayerGames(data.playerGames);
    setRoster(data.roster);
    setSettings(data.settings);
    setStorageSource(data.source);
    setSyncError(data.syncError || null);
    return data;
  }

  useEffect(() => {
    let alive = true;
    loadAllData().then((data) => {
      if (!alive) return;
      setGames(data.games);
      setPlayerGames(data.playerGames);
      setRoster(data.roster);
      setSettings(data.settings);
      setStorageSource(data.source);
      setSyncError(data.syncError || null);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  function notify(message, tone = 'info') {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 3500);
  }

  function handleSelectPlayer(playerKey) {
    setSelectedPlayerKey(playerKey);
    if (playerKey) setActivePillar('individual');
  }

  async function handleSavePlayer(player) {
    const exists = roster.some((p) => p.id === player.id);
    const next = exists
      ? roster.map((p) => (p.id === player.id ? player : p))
      : [...roster, player];
    setRoster(next);
    await saveRosterList(next);
    notify(`${exists ? 'Updated' : 'Added'} ${player.name}`);
  }

  async function handleBulkAddPlayers(newPlayers) {
    const map = new Map(roster.map((p) => [p.id, p]));
    for (const p of newPlayers) {
      map.set(p.id, p);
    }
    const next = Array.from(map.values());
    setRoster(next);
    await saveRosterList(next);
    notify(`Synced ${newPlayers.length} player${newPlayers.length === 1 ? '' : 's'} to roster`);
  }

  async function handleDeletePlayer(playerId) {
    const next = await deleteRosterPlayer(playerId, roster);
    setRoster(next);
    notify('Removed player from roster');
  }

  async function handleCommitParsedGames(parsedEntries) {
    const res = await upsertGamesBatch(parsedEntries, games, playerGames);
    setGames(res.games);
    setPlayerGames(res.playerGames);
    if (res.syncError) {
      setSyncError(res.syncError);
      notify(
        `Saved ${parsedEntries.length} game${parsedEntries.length === 1 ? '' : 's'} locally (Firestore sync failed)`,
        'warn'
      );
    } else {
      notify(
        `Imported ${parsedEntries.length} game${parsedEntries.length === 1 ? '' : 's'} (${res.synced ? 'Firestore' : 'Local'})`,
        'success'
      );
    }
  }

  async function handleSaveEditedGame(updatedGame) {
    const nextGames = await updateSingleGame(updatedGame, games);
    setGames(nextGames);
    setEditingGame(null);
    notify(`Updated ${updatedGame.opponent} metadata`);
  }

  async function handleDeleteGame(gameId) {
    const res = await deleteSingleGame(gameId, games, playerGames);
    setGames(res.games);
    setPlayerGames(res.playerGames);
    notify(`Deleted game ${gameId}`);
  }

  async function handleSaveSettings(nextSettings) {
    setSettings(nextSettings);
    const res = await saveSettings(nextSettings);
    if (!res.ok) {
      setSyncError(res.error || 'Settings sync failed');
      notify('Settings saved locally (Firestore sync failed)', 'warn');
    } else {
      notify('Settings saved');
    }
  }

  async function handleImportBackup(data) {
    const restored = await restoreBackupJson(data);
    setGames(restored.games);
    setPlayerGames(restored.playerGames);
    setRoster(restored.roster);
    setSettings(restored.settings);
    notify(
      `Restored backup (${restored.games.length} games, ${restored.roster.length} players)`,
      'success'
    );
  }

  async function handleResetSeedRoster() {
    setRoster(SEED_ROSTER_2026_27);
    await saveRosterList(SEED_ROSTER_2026_27);
    notify('Reloaded 2026-27 Gettysburg roster (17 players)');
  }

  async function handleSyncToFirestore() {
    const res = await syncLocalToFirestore({ games, playerGames, roster, settings });
    if (res.ok) {
      setStorageSource('firebase');
      setSyncError(null);
      notify(`Pushed ${res.count} records to Firestore`, 'success');
    } else {
      setSyncError(res.error);
      notify(res.error, 'warn');
    }
  }

  async function handleRefreshFromFirestore() {
    const data = await refreshData();
    if (data.syncError) {
      notify(`Firestore refresh failed: ${data.syncError}`, 'warn');
    } else {
      notify(
        `Reloaded ${data.games.length} games & ${data.roster.length} players (${data.source === 'firebase' ? 'Firestore' : 'Local'})`,
        'success'
      );
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#083344] text-white">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#22d3ee]/15 border border-[#22d3ee]/40 text-[#22d3ee] flex items-center justify-center animate-pulse">
            <BasketballIcon className="w-7 h-7" />
          </div>
          <div className="text-xl font-black tracking-tight">WBB Command Hub</div>
          <p className="text-xs text-[#a5f3fc]/80">Connecting to database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <Header
        activePillar={activePillar}
        onSelectPillar={(id) => {
          setActivePillar(id);
          if (id !== 'individual') setSelectedPlayerKey(null);
        }}
        roster={roster}
        gamesCount={games.length}
        storageSource={storageSource}
        currentSeason={settings.currentSeason}
        onSelectPlayer={handleSelectPlayer}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activePillar === 'home' && (
          <LandingHub
            games={games}
            playerGames={playerGames}
            roster={roster}
            currentSeason={settings.currentSeason}
            storageSource={storageSource}
            syncError={syncError}
            onSelectPillar={(id) => {
              setActivePillar(id);
              if (id !== 'individual') setSelectedPlayerKey(null);
            }}
            onSyncToFirestore={handleSyncToFirestore}
            onRefreshFromFirestore={handleRefreshFromFirestore}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activePillar === 'roster' && (
          <PillarRoster
            roster={roster}
            playerGames={playerGames}
            currentSeason={settings.currentSeason}
            onSavePlayer={handleSavePlayer}
            onDeletePlayer={handleDeletePlayer}
            onBulkAddPlayers={handleBulkAddPlayers}
            onSelectPlayer={handleSelectPlayer}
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

        {activePillar === 'team' && (
          <PillarTeamSplits games={games} currentSeason={settings.currentSeason} />
        )}

        {activePillar === 'individual' && (
          <PillarIndividual
            roster={roster}
            playerGames={playerGames}
            currentSeason={settings.currentSeason}
            selectedPlayerKey={selectedPlayerKey}
            onSelectPlayer={setSelectedPlayerKey}
          />
        )}

        {activePillar === 'records' && (
          <PillarRecordBook
            roster={roster}
            playerGames={playerGames}
            games={games}
            currentSeason={settings.currentSeason}
          />
        )}
      </main>

      <EditGameModal
        game={editingGame}
        onClose={() => setEditingGame(null)}
        onSave={handleSaveEditedGame}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onExportBackup={() => exportBackupJson({ games, playerGames, roster, settings })}
        onImportBackup={handleImportBackup}
        onResetSeedRoster={handleResetSeedRoster}
      />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg shadow-xl text-xs font-semibold text-white transition ${
            toast.tone === 'success'
              ? 'bg-emerald-600'
              : toast.tone === 'warn'
                ? 'bg-amber-600'
                : 'bg-[#083344] border border-[#22d3ee]/40'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
