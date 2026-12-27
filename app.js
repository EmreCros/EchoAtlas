const byId = id => document.getElementById(id);
const recommend = createModel(catalog);
const filters = [...document.querySelectorAll('.filters button')];
const query = byId('query'), matches = byId('matches');
const historyStack = [];
const number = n => n.toLocaleString('tr-TR');
const clean = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı','i');
const keys = catalog.map(t => clean(t.title + ' ' + t.name));
let seed = catalog.find(t => t.id === 625208);
let mode = 0;

function element(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function choose(track, remember = true) {
  if (remember && track !== seed) historyStack.push(seed);
  seed = track;
  matches.hidden = true;
  query.value = '';
  byId('back').hidden = !historyStack.length;
  byId('serial').textContent = '№ ' + track.id;
  byId('title').textContent = track.title;
  byId('artist').textContent = track.name;
  byId('tags').replaceChildren(...track.tags.flat().map(tag => element('span', tag)));
  document.querySelector('.disc').style.setProperty('--turn', (track.id % 360) + 'deg');
  render();
}

function render() {
  const weights = [1,2,3].map(i => i === mode ? 3 : 1);
  const rows = recommend(seed, weights).map(({track, score, shared}, i) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    const cover = element('span', '', 'cover');
    cover.style.setProperty('--angle', (track.id % 180) + 'deg');
    cover.setAttribute('aria-hidden', 'true');
    const info = element('span', '', 'info');
    info.append(element('strong', track.title), element('span', track.name),
      element('small', shared.flat().join(' · ')));
    const percent = Math.round(score*100);
    const badge = element('span', '%' + percent, 'percent');
    badge.style.setProperty('--score', percent + '%');
    badge.setAttribute('aria-label', 'Benzerlik yüzde ' + percent);
    button.append(element('span','0'+(i+1),'rank'), cover, info, badge, element('span','↗','arrow'));
    button.onclick = () => {
      choose(track);
      if (matchMedia('(max-width: 800px)').matches) byId('title').scrollIntoView({block:'center'});
      filters[mode].focus({preventScroll:true});
    };
    li.append(button);
    return li;
  });
  byId('list').replaceChildren(...rows);
}
filters.forEach((button, i) => button.onclick = () => {
  mode = i;
  filters.forEach((el, n) => el.setAttribute('aria-pressed', String(n === i)));
  render();
});
byId('back').onclick = () => { if (historyStack.length) choose(historyStack.pop(), false); };
byId('shuffle').onclick = () => {
  const offset = 1 + Math.floor(Math.random()*(catalog.length-1));
  choose(catalog[(catalog.indexOf(seed)+offset)%catalog.length]);
};
query.oninput = () => {
  const term = clean(query.value.trim());
  matches.hidden = !term;
  matches.replaceChildren();
  if (!term) return;
  for (let i=0; i<keys.length && matches.childElementCount<7; i++) {
    if (!keys[i].includes(term)) continue;
    const track = catalog[i];
    const button = element('button', track.title + ' — ' + track.name);
    button.onclick = () => { choose(track); query.focus(); };
    matches.append(button);
  }
  if (!matches.childElementCount) matches.append(element('p','Bu seçkide eşleşme yok. Başka bir ad dene.'));
};
query.onfocus = query.oninput;
query.onkeydown = event => {
  if (!matches.hidden && event.key === 'Enter') matches.querySelector('button')?.click();
  if (event.key === 'ArrowDown' && !matches.hidden) {
    event.preventDefault();
    matches.querySelector('button')?.focus();
  }
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (matches.contains(document.activeElement)) query.focus(); matches.hidden = true; }
});
for (const event of ['click','focusin']) document.addEventListener(event, e => {
  if (!e.target.closest('.search')) matches.hidden = true;
});
byId('size').textContent = number(catalog.length) + ' parça  /  ' + number(new Set(catalog.map(t => t.artist)).size) + ' sanatçı';
choose(seed);
