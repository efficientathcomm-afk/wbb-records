import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase.js';
import { SEED_ROSTER_2026_27 } from '../data/seedRoster202627.js';

const KEYS = {
  games: 'wbb_hub_games_v1',
  playerGames: 'wbb_hub_player_games_v1',
  roster: 'wbb_hub_roster_v1',
  settings: 'wbb_hub_settings_v1',
};

const COLLECTIONS = {
  games: 'wbb_games',
  playerGames: 'wbb_player_games',
  roster: 'wbb_roster',
  settings: 'wbb_settings',
};

export const DEFAULT_SETTINGS = {
  defaultTargetTeamId: 'GC',
  currentSeason: '2026-27',
  currentCoach: 'Nate Davis',
  includeZeroGpPlayers: false,
};

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }
}

export async function loadAllData() {
  let games = readLocal(KEYS.games, []);
  let playerGames = readLocal(KEYS.playerGames, []);
  let roster = readLocal(KEYS.roster, null);
  let settings = { ...DEFAULT_SETTINGS, ...readLocal(KEYS.settings, {}) };

  if (roster === null) {
    roster = SEED_ROSTER_2026_27;
    writeLocal(KEYS.roster, roster);
  }

  let source = 'localStorage';

  if (isFirebaseConfigured && db) {
    try {
      const [gSnap, pgSnap, rSnap] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.games)),
        getDocs(collection(db, COLLECTIONS.playerGames)),
        getDocs(collection(db, COLLECTIONS.roster)),
      ]);
      const fbGames = gSnap.docs.map((d) => d.data());
      const fbPlayerGames = pgSnap.docs.map((d) => d.data());
      const fbRoster = rSnap.docs.map((d) => d.data());

      if (fbGames.length || fbPlayerGames.length || fbRoster.length) {
        games = fbGames;
        playerGames = fbPlayerGames;
        roster = fbRoster.length ? fbRoster : roster;
        writeLocal(KEYS.games, games);
        writeLocal(KEYS.playerGames, playerGames);
        writeLocal(KEYS.roster, roster);
      }
      source = 'firebase';
    } catch (err) {
      console.warn('Firestore read failed; using localStorage cache.', err);
    }
  }

  return { games, playerGames, roster, settings, source };
}

export async function saveSettings(settings) {
  writeLocal(KEYS.settings, settings);
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, COLLECTIONS.settings, 'global'), settings, { merge: true });
    } catch (err) {
      console.warn('Firestore settings save failed:', err);
    }
  }
}

export async function upsertGamesBatch(parsedEntries, existingGames, existingPlayerGames) {
  const gameMap = new Map(existingGames.map((g) => [g.gameId, g]));
  const pgByGame = new Map();
  for (const pg of existingPlayerGames) {
    if (!pgByGame.has(pg.gameId)) pgByGame.set(pg.gameId, []);
    pgByGame.get(pg.gameId).push(pg);
  }

  const docsToWrite = [];

  for (const entry of parsedEntries) {
    const { game, targetPlayers } = entry;
    gameMap.set(game.gameId, game);
    const activeRows = targetPlayers.filter((p) => !p.isTeam);
    pgByGame.set(game.gameId, activeRows);
    docsToWrite.push({ col: COLLECTIONS.games, id: game.gameId, data: game });
    for (const pg of activeRows) {
      docsToWrite.push({ col: COLLECTIONS.playerGames, id: pg.id, data: pg });
    }
  }

  const nextGames = Array.from(gameMap.values()).sort((a, b) =>
    (b.isoDate || '').localeCompare(a.isoDate || '')
  );
  const nextPlayerGames = Array.from(pgByGame.values()).flat();

  writeLocal(KEYS.games, nextGames);
  writeLocal(KEYS.playerGames, nextPlayerGames);

  if (isFirebaseConfigured && db) {
    try {
      // Chunk batches to stay well under Firestore's 500-op limit
      const chunkSize = 400;
      for (let i = 0; i < docsToWrite.length; i += chunkSize) {
        const batch = writeBatch(db);
        for (const item of docsToWrite.slice(i, i + chunkSize)) {
          batch.set(doc(db, item.col, item.id), item.data);
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('Firestore batch upsert failed; data saved locally.', err);
    }
  }

  return { games: nextGames, playerGames: nextPlayerGames };
}

export async function updateSingleGame(updatedGame, existingGames) {
  const nextGames = existingGames.map((g) => (g.gameId === updatedGame.gameId ? updatedGame : g));
  writeLocal(KEYS.games, nextGames);
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, COLLECTIONS.games, updatedGame.gameId), updatedGame, { merge: true });
    } catch (err) {
      console.warn('Firestore game update failed:', err);
    }
  }
  return nextGames;
}

export async function deleteSingleGame(gameId, existingGames, existingPlayerGames) {
  const nextGames = existingGames.filter((g) => g.gameId !== gameId);
  const toDeletePgs = existingPlayerGames.filter((pg) => pg.gameId === gameId);
  const nextPlayerGames = existingPlayerGames.filter((pg) => pg.gameId !== gameId);

  writeLocal(KEYS.games, nextGames);
  writeLocal(KEYS.playerGames, nextPlayerGames);

  if (isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, COLLECTIONS.games, gameId));
      const batch = writeBatch(db);
      for (const pg of toDeletePgs) {
        batch.delete(doc(db, COLLECTIONS.playerGames, pg.id));
      }
      await batch.commit();
    } catch (err) {
      console.warn('Firestore delete failed:', err);
    }
  }

  return { games: nextGames, playerGames: nextPlayerGames };
}

export async function saveRosterList(nextRoster) {
  writeLocal(KEYS.roster, nextRoster);
  if (isFirebaseConfigured && db) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < nextRoster.length; i += chunkSize) {
        const batch = writeBatch(db);
        for (const p of nextRoster.slice(i, i + chunkSize)) {
          batch.set(doc(db, COLLECTIONS.roster, p.id), p);
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('Firestore roster save failed:', err);
    }
  }
  return nextRoster;
}

export async function deleteRosterPlayer(playerId, existingRoster) {
  const nextRoster = existingRoster.filter((p) => p.id !== playerId);
  writeLocal(KEYS.roster, nextRoster);
  if (isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, COLLECTIONS.roster, playerId));
    } catch (err) {
      console.warn('Firestore roster delete failed:', err);
    }
  }
  return nextRoster;
}

export function exportBackupJson({ games, playerGames, roster, settings }) {
  const payload = {
    app: 'gettysburg-wbb-command-hub',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    roster,
    games,
    playerGames,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wbb-command-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function restoreBackupJson(data) {
  const games = Array.isArray(data.games) ? data.games : [];
  const playerGames = Array.isArray(data.playerGames) ? data.playerGames : [];
  const roster = Array.isArray(data.roster) ? data.roster : [];
  const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };

  writeLocal(KEYS.games, games);
  writeLocal(KEYS.playerGames, playerGames);
  writeLocal(KEYS.roster, roster);
  writeLocal(KEYS.settings, settings);

  if (isFirebaseConfigured && db) {
    await saveRosterList(roster);
    await saveSettings(settings);
    const docs = [
      ...games.map((g) => ({ col: COLLECTIONS.games, id: g.gameId, data: g })),
      ...playerGames.map((pg) => ({ col: COLLECTIONS.playerGames, id: pg.id, data: pg })),
    ];
    const chunkSize = 400;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const item of docs.slice(i, i + chunkSize)) {
        batch.set(doc(db, item.col, item.id), item.data);
      }
      await batch.commit();
    }
  }

  return { games, playerGames, roster, settings };
}
