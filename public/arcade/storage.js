export function createStorage(owner){const PREFIX = 'lumi_arcade_'+owner+'_';

return {
  getBest(gameId, fallback = 0) {
    const raw = localStorage.getItem(`${PREFIX}best_${gameId}`);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  },

  setBest(gameId, score) {
    const current = this.getBest(gameId, 0);
    if (score > current) {
      localStorage.setItem(`${PREFIX}best_${gameId}`, String(Math.floor(score)));
      return true;
    }
    return false;
  },

  getData(key, fallback) {
    try {
      const raw = localStorage.getItem(`${PREFIX}${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },

  setData(key, value) {
    try {
      localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value));
    } catch {
      // ignore quota errors
    }
  },

  recordPlay(gameId) {
    const recent = this.getData('recent', []);
    const next = [gameId, ...recent.filter((id) => id !== gameId)].slice(0, 6);
    this.setData('recent', next);
  },

  getRecent() {
    return this.getData('recent', []);
  },
};
}
