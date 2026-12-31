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
