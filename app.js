const byId = id => document.getElementById(id);
const recommend = createModel(catalog);
const filters = [...document.querySelectorAll('.filters button')];
const query = byId('query'), matches = byId('matches');
const historyStack = [];
const tracksById = new Map(catalog.map(t => [t.id,t]));
const likes = new Set();
let language = 'tr', personal = false, persistent = true;
const storageKey = 'echoatlas.v2';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  if (saved?.language === 'en') language = 'en';
  if (Array.isArray(saved?.ids)) {
    for (const id of saved.ids) if (tracksById.has(id)) likes.add(tracksById.get(id));
  }
} catch { persistent = false; }
const t = key => messages[language][key];
const number = n => n.toLocaleString(language);
const dialog = byId('likes');

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({language, ids:[...likes].map(r => r.id)}));
    persistent = true;
  } catch { persistent = false; }
}

function heart(track, button = element('button', '', 'heart')) {
  const liked = likes.has(track);
  button.textContent = liked ? '♥' : '♡';
  button.title = t(liked ? 'unlike' : 'like');
  button.setAttribute('aria-label', button.title + ' · ' + track.title + ' — ' + track.name);
  button.setAttribute('aria-pressed', String(liked));
  button.onclick = () => {
    const row = button.closest('li');
    const position = row ? [...row.parentElement.children].indexOf(row) : -1;
    if (liked) likes.delete(track);
    else likes.add(track);
    save();
    if (!likes.size) personal = false;
    render();
    if (dialog.open) renderLibrary();
    if (row) {
      const buttons = [...document.querySelectorAll(dialog.open ? '#saved-list .heart' : '#list .heart')];
      (buttons[Math.min(position, buttons.length-1)] || byId(dialog.open ? 'close' : 'like')).focus({preventScroll:true});
    }
  };
  return button;
}

function renderLibrary() {
  byId('privacy').textContent = t(persistent ? 'privacy' : 'temporary');
  byId('discover').hidden = !likes.size;
  const rows = [...likes].reverse().map(track => {
    const row = document.createElement('li');
    const open = element('button', track.title + ' — ' + track.name);
    open.onclick = () => { dialog.close(); choose(track); };
    row.append(open, heart(track));
    return row;
  });
  byId('saved-list').replaceChildren(...(rows.length ? rows : [element('li',t('empty'))]));
}

function showProfile(value) {
  if (value && !likes.size) {
    byId('library').click();
    return;
  }
  personal = value;
  render();
}
byId('personal').onclick = () => showProfile(!personal);
byId('library').onclick = () => { renderLibrary(); dialog.showModal(); };
byId('close').onclick = () => dialog.close();
byId('discover').onclick = () => { dialog.close(); showProfile(true); byId('personal').focus(); };

const clean = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı','i');
const keys = catalog.map(t => clean(t.title + ' ' + t.name));
let seed = catalog.find(t => t.id === 625208);
let mode = 0;
const files = new Map();
const player = byId('player');
let objectURL;
function listen(track,compact=false) {
  const link = element('a',compact ? '↗' : t('listen'),'jamendo');
  link.href = 'https://www.jamendo.com/track/' + track.id;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.title = t('listen') + ' · ' + track.title;
  link.setAttribute('aria-label',link.title);
  return link;
}
function loadClip() {
  player.pause();
  player.removeAttribute('src');
  if (objectURL) URL.revokeObjectURL(objectURL);
  const file = files.get(seed.id);
  player.hidden = !file;
  if (file) {
    objectURL = URL.createObjectURL(file);
    player.src = objectURL + '#t=0,30';
    document.querySelector('.local-audio').open = true;
  }
  player.load();
}
player.onerror = () => {
  if (player.hasAttribute('src')) byId('file-status').textContent = t('playError');
};
player.ontimeupdate = () => {
  if (player.currentTime >= 30) { player.pause(); player.currentTime = 0; }
};
byId('pick').onclick = () => byId('audio-files').click();
byId('audio-files').onchange = e => {
  const chosen = [...e.target.files];
  if (!chosen.length) return;
  const matched = new Set();
  for (const file of chosen) {
    const id = chosen.length === 1 ? seed.id : Number(file.name.match(/^(?:track_)?(\d+)\.[^.]+$/i)?.[1]);
    if (!tracksById.has(id)) continue;
    files.set(id,file);
    matched.add(id);
  }
  e.target.value = '';
  loadClip();
  byId('file-status').textContent = matched.size + ' / ' + chosen.length + ' · ' + t('added');
};

function element(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

function choose(track, remember = true) {
  if (remember && track !== seed) historyStack.push(seed);
  personal = false;
  seed = track;
  byId('file-status').textContent = '';
  loadClip();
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
  byId('listen').replaceChildren(listen(seed));
  heart(seed,byId('like'));
  byId('count').textContent = number(likes.size);
  byId('library').title = t('saved');
  byId('library').setAttribute('aria-label', t('saved') + ' · ' + likes.size);
  byId('heading').textContent = t(personal ? 'personal' : 'similar');
  byId('personal').textContent = personal ? '← ' + t('similar') : '♥ ' + t('personal');
  byId('guide').textContent = personal ? t('profileGuide').replace('{n}',number(likes.size)) : t('guide');
  const weights = [1,2,3].map(i => i === mode ? 3 : 1);
  const rows = recommend(personal ? [...likes] : seed, weights).map(({track, score, shared}, i) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    const cover = element('span', '', 'cover');
    cover.style.setProperty('--angle', (track.id % 180) + 'deg');
    cover.setAttribute('aria-hidden', 'true');
    const info = element('span', '', 'info');
    info.append(element('strong', track.title), element('span', track.name),
      element('small', shared.flat().join(' · ')));
    const percent = Math.round(score*100);
    const badge = element('span', (percent / 100).toLocaleString(language,{style:'percent'}), 'percent');
    badge.style.setProperty('--score', percent + '%');
    badge.setAttribute('aria-label', t('score') + ' ' + badge.textContent);
    button.append(element('span','0'+(i+1),'rank'), cover, info, badge);
    button.onclick = () => {
      choose(track);
      if (matchMedia('(max-width: 800px)').matches) byId('title').scrollIntoView({block:'center'});
      filters[mode].focus({preventScroll:true});
    };
    li.append(button, listen(track,true), heart(track));
    return li;
  });
  byId('list').replaceChildren(...(rows.length ? rows : [element('li',t('none'))]));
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
  if (!matches.childElementCount) matches.append(element('p',t('noResults')));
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

function translate() {
  byId('file-status').textContent = '';
  document.documentElement.lang = language;
  document.title = 'EchoAtlas — ' + t('page');
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  query.placeholder = t('search') + '…';
  query.setAttribute('aria-label', t('search'));
  byId('close').setAttribute('aria-label',t('close'));
  byId('shuffle').setAttribute('aria-label',t('shuffle'));
  document.querySelector('.filters').setAttribute('aria-label',t('priority'));
  const lang = byId('lang');
  lang.lang = language === 'tr' ? 'en' : 'tr';
  lang.textContent = lang.lang.toUpperCase();
  lang.title = lang.lang === 'tr' ? 'Türkçe' : 'English';
  byId('size').textContent = number(catalog.length) + ' ' + t('tracks') + ' / ' +
    number(new Set(catalog.map(track => track.artist)).size) + ' ' + t('artists');
}
byId('lang').onclick = () => {
  language = language === 'tr' ? 'en' : 'tr';
  save();
  translate();
  render();
};
translate();
choose(seed);
