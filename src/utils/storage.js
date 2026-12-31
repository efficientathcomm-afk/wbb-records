import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  seasonRules: 'wbb_hub_season_rules_v1',
};

export const COLLECTIONS = {
  games: 'wbb_games',
  playerGames: 'wbb_player_games',
  roster: 'wbb_roster',
  settings: 'wbb_settings',
  seasonRules: 'wbb_season_rules',
};

export const DEFAULT_SETTINGS = {
  defaultTargetTeamId: 'GC',
  currentSeason: '2026-27',
  currentCoach: 'Nate Davis',
  includeZeroGpPlayers: false,
};

export const DEFAULT_SEASON_RULES = [
  {
    seasonId: '2026-27',
    label: '2026-27',
    format: 'quarters', // 'quarters' (2015-16+) or 'halves' (pre-2015-16)
    periodsLabel: '4 x 10 min Quarters',
    coach: 'Nate Davis',
  },
];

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

async function commitDocsInChunks(docsToWrite, chunkSize = 400) {
  for (let i = 0; i < docsToWrite.length; i += chunkSize) {
    const batch = writeBatch(db);
    for (const item of docsToWrite.slice(i, i + chunkSize)) {
      batch.set(doc(db, item.col, item.id), item.data);
    }
    await batch.commit();
  }
}

export async function loadAllData() {
  let games = readLocal(KEYS.games, []);
  let playerGames = readLocal(KEYS.playerGames, []);
  let roster = readLocal(KEYS.roster, null);
  let settings = { ...DEFAULT_SETTINGS, ...readLocal(KEYS.settings, {}) };
  let seasonRules = readLocal(KEYS.seasonRules, null);

  if (roster === null) {
    roster = SEED_ROSTER_2026_27;
    writeLocal(KEYS.roster, roster);
  }

  if (!Array.isArray(seasonRules) || seasonRules.length === 0) {
    seasonRules = DEFAULT_SEASON_RULES;
    writeLocal(KEYS.seasonRules, seasonRules);
  }

  let source = 'localStorage';
  let syncError = null;

  if (isFirebaseConfigured && db) {
    try {
      const [gSnap, pgSnap, rSnap, sSnap, srSnap] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.games)),
        getDocs(collection(db, COLLECTIONS.playerGames)),
        getDocs(collection(db, COLLECTIONS.roster)),
        getDoc(doc(db, COLLECTIONS.settings, 'global')),
        getDocs(collection(db, COLLECTIONS.seasonRules)),
      ]);
      const fbGames = gSnap.docs.map((d) => d.data());
      const fbPlayerGames = pgSnap.docs.map((d) => d.data());
      const fbRoster = rSnap.docs.map((d) => d.data());
      const fbSettings = sSnap.exists() ? sSnap.data() : null;
      const fbRules = srSnap.docs.map((d) => d.data());

      if (fbGames.length || fbPlayerGames.length || fbRoster.length) {
        games = fbGames.sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));
        playerGames = fbPlayerGames;
        roster = fbRoster.length ? fbRoster : roster;
        writeLocal(KEYS.games, games);
        writeLocal(KEYS.playerGames, playerGames);
        writeLocal(KEYS.roster, roster);
      }
      if (fbSettings) {
        settings = { ...DEFAULT_SETTINGS, ...fbSettings };
        writeLocal(KEYS.settings, settings);
      }
      if (fbRules.length) {
        seasonRules = fbRules.sort((a, b) =>
          (b.seasonId || '').localeCompare(a.seasonId || '')
        );
        writeLocal(KEYS.seasonRules, seasonRules);
      }
      source = 'firebase';
    } catch (err) {
      syncError = err?.message || 'Firestore read failed';
      console.warn('Firestore read failed; using localStorage cache.', err);
    }
  }

  return { games, playerGames, roster, settings, seasonRules, source, syncError };
}

export async function saveSeasonRule(rule, existingRules = []) {
  const normalized = {
    seasonId: String(rule.seasonId || '').trim(),
    label: String(rule.label || rule.seasonId || '').trim(),
    format: rule.format === 'halves' ? 'halves' : 'quarters',
    periodsLabel:
      rule.format === 'halves' ? '2 x 20 min Halves' : '4 x 10 min Quarters',
    coach: String(rule.coach || DEFAULT_SETTINGS.currentCoach).trim(),
  };

  const map = new Map(existingRules.map((r) => [r.seasonId, r]));
  map.set(normalized.seasonId, normalized);
  const nextRules = Array.from(map.values()).sort((a, b) =>
    (b.seasonId || '').localeCompare(a.seasonId || '')
  );

  writeLocal(KEYS.seasonRules, nextRules);

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, COLLECTIONS.seasonRules, normalized.seasonId), normalized, {
        merge: true,
      });
    } catch (err) {
      console.warn('Firestore season rule save failed:', err);
    }
  }

  return nextRules;
}

export async function syncLocalToFirestore({
  games,
  playerGames,
  roster,
  settings,
  seasonRules = [],
}) {
  if (!isFirebaseConfigured || !db) {
    return { ok: false, error: 'Firebase environment variables are not configured.' };
  }
  try {
    const docsToWrite = [
      ...roster.map((p) => ({ col: COLLECTIONS.roster, id: String(p.id), data: p })),
      ...games.map((g) => ({ col: COLLECTIONS.games, id: String(g.gameId), data: g })),
      ...playerGames.map((pg) => ({ col: COLLECTIONS.playerGames, id: String(pg.id), data: pg })),
      ...seasonRules.map((sr) => ({
        col: COLLECTIONS.seasonRules,
        id: String(sr.seasonId),
        data: sr,
      })),
      { col: COLLECTIONS.settings, id: 'global', data: settings },
    ];
    await commitDocsInChunks(docsToWrite);
    return { ok: true, count: docsToWrite.length };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to sync to Firestore.' };
  }
}

export async function saveSettings(settings) {
  writeLocal(KEYS.settings, settings);
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, COLLECTIONS.settings, 'global'), settings, { merge: true });
      return { ok: true, source: 'firebase' };
    } catch (err) {
      console.warn('Firestore settings save failed:', err);
      return { ok: false, source: 'localStorage', error: err?.message };
    }
  }
  return { ok: true, source: 'localStorage' };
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
    docsToWrite.push({ col: COLLECTIONS.games, id: String(game.gameId), data: game });
    for (const pg of activeRows) {
      docsToWrite.push({ col: COLLECTIONS.playerGames, id: String(pg.id), data: pg });
    }
  }

  const nextGames = Array.from(gameMap.values()).sort((a, b) =>
    (b.isoDate || '').localeCompare(a.isoDate || '')
  );
  const nextPlayerGames = Array.from(pgByGame.values()).flat();

  writeLocal(KEYS.games, nextGames);
  writeLocal(KEYS.playerGames, nextPlayerGames);

  let synced = false;
  let syncError = null;
  if (isFirebaseConfigured && db) {
    try {
      await commitDocsInChunks(docsToWrite);
      synced = true;
    } catch (err) {
      syncError = err?.message || 'Firestore batch upsert failed';
      console.warn('Firestore batch upsert failed; data saved locally.', err);
    }
  }

  return { games: nextGames, playerGames: nextPlayerGames, synced, syncError };
}

export async function updateSingleGame(updatedGame, existingGames) {
  const exists = existingGames.some((g) => g.gameId === updatedGame.gameId);
  const nextGames = (
    exists
      ? existingGames.map((g) => (g.gameId === updatedGame.gameId ? updatedGame : g))
      : [updatedGame, ...existingGames]
  ).sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));

  writeLocal(KEYS.games, nextGames);
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, COLLECTIONS.games, String(updatedGame.gameId)), updatedGame, {
        merge: true,
      });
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
      await deleteDoc(doc(db, COLLECTIONS.games, String(gameId)));
      if (toDeletePgs.length > 0) {
        const batch = writeBatch(db);
        for (const pg of toDeletePgs) {
          batch.delete(doc(db, COLLECTIONS.playerGames, String(pg.id)));
        }
        await batch.commit();
      }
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
      const docsToWrite = nextRoster.map((p) => ({
        col: COLLECTIONS.roster,
        id: String(p.id),
        data: p,
      }));
      await commitDocsInChunks(docsToWrite);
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
      await deleteDoc(doc(db, COLLECTIONS.roster, String(playerId)));
    } catch (err) {
      console.warn('Firestore roster delete failed:', err);
    }
  }
  return nextRoster;
}

export function exportBackupJson({ games, playerGames, roster, settings, seasonRules = [] }) {
  const payload = {
    app: 'gettysburg-wbb-command-hub',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    seasonRules,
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
  const seasonRules =
    Array.isArray(data.seasonRules) && data.seasonRules.length
      ? data.seasonRules
      : DEFAULT_SEASON_RULES;

  writeLocal(KEYS.games, games);
  writeLocal(KEYS.playerGames, playerGames);
  writeLocal(KEYS.roster, roster);
  writeLocal(KEYS.settings, settings);
  writeLocal(KEYS.seasonRules, seasonRules);

  if (isFirebaseConfigured && db) {
    await syncLocalToFirestore({ games, playerGames, roster, settings, seasonRules });
  }

  return { games, playerGames, roster, settings, seasonRules };
}
