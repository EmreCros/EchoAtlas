const test = require('node:test');
const assert = require('node:assert/strict');
const createModel = require('./model');
const tracks = require('./catalog');
const recommend = createModel(tracks);

test('personalized scores average similarities, exclude likes and explain matches', () => {
  const items = ['jazz','folk','rock','blues'].map((genre,id) => ({
    id, artist:id, tags:[[genre], [id % 2 ? 'piano' : 'bass'], ['warm']]
  }));
  const rank = createModel(items);
  assert.deepEqual(rank([]), []);
  const both = rank(items.slice(0,2));
  assert.deepEqual(both.map(r => r.track.id), [2,3]);
  assert.deepEqual(both[0].shared, [[], ['bass'], ['warm']]);
  assert.ok(Math.abs(both[0].score - 0.5) < 1e-10);
  assert.deepEqual(rank([items[0],items[0],items[1]]), both);
  assert.equal(rank([items[1]])[0].track.id, 3);
  assert.deepEqual(rank(items), []);
});

test('limits are respected and invalid weights fail early', () => {
  assert.deepEqual(recommend(tracks[0], undefined, 0), []);
  assert.equal(recommend(tracks[0], undefined, 2).length, 2);
  for (const limit of [-1, 0.5, NaN]) {
    assert.throws(() => recommend(tracks[0], undefined, limit), RangeError);
  }
  assert.throws(() => recommend(tracks[0], [1e308,1e308,0]), RangeError);
});

test('ties use the lowest track ID and exclude alternate tracks by the same artist', () => {
  const tags = [['folk'], ['guitar'], ['calm']];
  const data = [5,4,3,2,1].map(id => ({id, artist: Math.floor(id/2), tags}));
  const rows = createModel(data)(data[0]);
  assert.deepEqual(rows.map(row => row.track.id), [1,2]);
});

test('catalog has unique tracks and complete tag groups', () => {
  assert.equal(new Set(tracks.map(t => t.id)).size, tracks.length);
  assert.ok(tracks.every(t => t.tags.length === 3 &&
    t.tags.every(group => group.length && new Set(group).size === group.length)));
});

test('recommendations are ordered, explained and from distinct other artists', () => {
  for (const seed of tracks.filter((_, i) => i % 317 === 0)) {
    const rows = recommend(seed);
    assert.equal(rows.length, 5);
    assert.equal(new Set(rows.map(r => r.track.artist)).size, 5);
    rows.forEach(({track,score,shared}, i) => {
      assert.notEqual(track.artist, seed.artist);
      assert.ok(score > 0 && score <= 1);
      if (i) assert.ok(score <= rows[i-1].score);
      assert.ok(shared.flat().length > 0);
      shared.forEach((tags,g) => assert.ok(tags.every(tag =>
        seed.tags[g].includes(tag) && track.tags[g].includes(tag))));
    });
  }
});

test('weights change ordering, and hidden moods do not affect ranking', () => {
  const data = [
    [['jazz'],['bass'],['cool']],
    [['rock'],['piano'],['cool']],
    [['jazz'],['drums'],['dark']]
  ].map((tags,id) => ({id,artist:id,tags}));
  const rank = createModel(data);
  assert.equal(rank(data[0],[1,1,3])[0].track.id,1);
  assert.equal(rank(data[0],[3,1,1])[0].track.id,2);
  assert.deepEqual(rank(data[0],[1,1,0]).map(r=>r.track.id),[2]);
  assert.throws(()=>rank(data[0],[0,0,0]),RangeError);
});
