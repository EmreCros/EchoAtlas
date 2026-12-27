// Offline proxy experiment. Mood tags are reserved exclusively for scoring.
const tracks = require('./catalog');
const createModel = require('./model');
const recommend = createModel(tracks);
let state = 42;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}
const pool = tracks.slice();
function sampleQueries() {
  return Array.from({length: 500}, () => pool.splice(Math.floor(random()*pool.length), 1)[0]);
}
function baseline(seed) {
  const artists = new Set([seed.artist]);
  const picks = [];
  while (picks.length < 5) {
    const track = tracks[Math.floor(random()*tracks.length)];
    if (artists.has(track.artist)) continue;
    picks.push(track);
    artists.add(track.artist);
  }
  return picks;
}
const rank = (genre, instrument) => seed =>
  recommend(seed, [genre, instrument, 0]).map(row => row.track);

function evaluate(seeds, name, method) {
  let hits = 0, matches = 0, shortLists = 0;
  for (const seed of seeds) {
    const picks = method(seed);
    if (picks.length < 5) shortLists++;
    const count = picks.filter(t => t.tags[2].some(tag => seed.tags[2].includes(tag))).length;
    if (count) hits++;
    matches += count;
  }
  return {name, hits, matches, shortLists, hitRate: hits/seeds.length, precision: matches/(5*seeds.length)};
}

const candidates = [
  ['Genre only', rank(1, 0)],
  ['Equal', rank(1, 1)],
  ['Genre x2', rank(2, 1)],
  ['Instrument x2', rank(1, 2)]
];
const development = sampleQueries();
const randomResult = evaluate(development, 'Random', baseline);
const scores = candidates.map(([name, method]) => evaluate(development, name, method));
console.log('Development sample');
console.table([randomResult, ...scores]);

// Select by Hit@5, breaking ties by the order in candidates.
const best = scores.reduce((a, b) => b.hits > a.hits ? b : a);
const holdout = sampleQueries();
const comparisons = candidates.filter(([name]) =>
  name === 'Genre only' || name === 'Equal' || name === best.name);
console.log('Disjoint query sample. Selected on development:', best.name);
console.table([evaluate(holdout, 'Random', baseline),
  ...comparisons.map(([name, method]) => evaluate(holdout, name, method))]);
