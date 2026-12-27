// One normalized TF-IDF vector per category. Each tag is binary.
function createModel(tracks) {
  const indices = [0, 1, 2].map(group => {
    const index = new Map();
    for (const track of tracks) {
      for (const tag of track.tags[group]) {
        if (!index.has(tag)) index.set(tag, new Map());
        index.get(tag).set(track, 1);
      }
    }
    const idf = new Map();
    for (const [tag, docs] of index) {
      idf.set(tag, 1 + Math.log((tracks.length + 1) / (docs.size + 1)));
    }
    for (const track of tracks) {
      const tags = track.tags[group];
      const norm = Math.hypot(...tags.map(tag => idf.get(tag)));
      for (const tag of tags) index.get(tag).set(track, idf.get(tag) / norm);
    }
    return index;
  });

  return function recommend(seed, weights = [1, 1, 1], limit = 5) {
    const sum = weights.reduce((a, b) => a + b, 0);
    if (weights.length !== 3 || weights.some(w => !Number.isFinite(w) || w < 0) || !sum || !Number.isFinite(sum))
      throw new RangeError('Invalid weights');
    if (!Number.isInteger(limit) || limit < 0) throw new RangeError('Invalid result limit');
    if (limit === 0) return [];
    const scores = new Map();
    indices.forEach((index, group) => {
      if (!weights[group]) return;
      for (const tag of seed.tags[group]) {
        const docs = index.get(tag);
        const factor = docs.get(seed) * weights[group] / sum;
        for (const [track, value] of docs) {
          if (track.artist === seed.artist) continue;
          scores.set(track, (scores.get(track) || 0) + factor * value);
        }
      }
    });
    const artists = new Set();
    const results = [];
    for (const [track, score] of [...scores].sort((a,b) => b[1] - a[1] || a[0].id - b[0].id)) {
      if (artists.has(track.artist)) continue;
      artists.add(track.artist);
      const shared = track.tags.map((tags, i) =>
        tags.filter(tag => weights[i] && seed.tags[i].includes(tag)));
      results.push({track, score: Math.min(1, score), shared});
      if (results.length === limit) break;
    }
    return results;
  };
}
if (typeof module !== 'undefined') module.exports = createModel;
