// The pixel page: the same radio, drawn in pixels, with a little radio on a journey that follows the music.
// skin.js must come first so the app draws pixel icons from its very first render.
import './skin.js';
import { dalga } from '../app.js';
import { labelOf } from '../icons.js';
import { t, getLang } from '../i18n.js';
import { startScene, ITEMS, previewItem } from './journey.js';
import { outfitFor } from './pixkit.js';
import { icon } from './sprites.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const fmt = n => new Intl.NumberFormat(getLang()).format(n);
const itemName = id => t('item_' + id);

// notes collected on the way, and what the radio wears, are kept in the browser
const store = {
  get() { try { return Number(JSON.parse(localStorage.getItem('dalga:notes') || '0')) || 0; } catch { return 0; } },
  set(n) { try { localStorage.setItem('dalga:notes', JSON.stringify(n)); } catch {} },
  outfit() { try { return JSON.parse(localStorage.getItem('dalga:outfit') || '{}') || {}; } catch { return {}; } },
  setOutfit(o) { try { localStorage.setItem('dalga:outfit', JSON.stringify(o)); } catch {} },
};

// ---- the caption card in the scene's corner: one at a time, a few seconds each
const cap = { el: $('sceneCap'), queue: [], timer: 0, showing: false };
const CAP_ICON = { song: 'note', show: 'antenna', place: 'globe', unlock: 'star', story: 'star' };
const CAP_LABEL = { song: 'capSong', show: 'capShow', place: 'capPlace', unlock: 'capUnlock', story: 'capStory' };
function showNext() {
  const next = cap.queue.shift();
  if (!next) { cap.showing = false; cap.el.classList.add('out'); setTimeout(() => { if (!cap.showing) cap.el.hidden = true; }, 300); return; }
  cap.showing = true;
  $('capIcon').innerHTML = icon(CAP_ICON[next.kind] || 'note', 18);
  $('capLabel').textContent = t(CAP_LABEL[next.kind]);
  $('capText').textContent = next.text;
  $('capWhy').textContent = next.why ? t('capBecause', { word: next.why }) : '';
  cap.el.hidden = false;
  requestAnimationFrame(() => cap.el.classList.remove('out'));
  clearTimeout(cap.timer);
  cap.timer = setTimeout(showNext, next.kind === 'song' || next.kind === 'show' ? 6000 : next.kind === 'story' ? 5200 : 4200);
}
function caption(kind, text, why = null) {
  if (!text) return;
  if (kind !== 'unlock') cap.queue = cap.queue.filter(c => c.kind !== kind);
  cap.queue = cap.queue.slice(-3);
  cap.queue.push({ kind, text, why });
  if (!cap.showing) showNext();
}

// ---- the notes counter and the wardrobe
const wardrobe = $('wardrobe');
$('notesIcon').innerHTML = icon('note', 14);
let lastCount = null;
function renderNotes(count) {
  const next = ITEMS.find(i => count < i.at);
  $('notesCount').textContent = next ? `${fmt(count)} / ${fmt(next.at)}` : fmt(count);
  if (lastCount != null && count > lastCount) { const b = $('notesBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  lastCount = count;
  if (wardrobe.open) renderWardrobe();
}
function renderWardrobe() {
  const count = store.get(), wear = outfitFor(count, store.outfit());
  const next = ITEMS.find(i => count < i.at);
  const prev = [...ITEMS].reverse().find(i => count >= i.at);
  $('wardrobeStatus').textContent = t('notesHave', { n: fmt(count) }) + ' ' + (next ? t('notesNext', { item: itemName(next.id), n: fmt(next.at) }) : t('notesAll'));
  $('wardrobeFill').style.width = (next ? Math.max(2, (count - (prev?.at || 0)) / (next.at - (prev?.at || 0)) * 100) : 100) + '%';
  const grid = $('wardrobeGrid');
  grid.textContent = '';
  for (const it of ITEMS) {
    const locked = count < it.at, worn = wear[it.slot] === it.id;
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'item';
    btn.dataset.id = it.id;
    btn.disabled = locked;
    btn.setAttribute('aria-pressed', String(worn));
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    previewItem(cv, it, locked);
    const name = document.createElement('span');
    name.className = 'item-name';
    name.textContent = locked && it !== next ? '???' : itemName(it.id);
    const meta = document.createElement('span');
    meta.className = 'item-meta';
    meta.textContent = locked ? t('itemLocked', { n: fmt(it.at) }) : worn ? t('wearing') : t('tapWear');
    btn.append(cv, name, meta);
    li.append(btn);
    grid.append(li);
  }
}
$('wardrobeGrid').addEventListener('click', e => {
  const id = e.target.closest('.item:not(:disabled)')?.dataset.id;
  const it = ITEMS.find(i => i.id === id);
  if (!it) return;
  const wear = outfitFor(store.get(), store.outfit());
  store.setOutfit({ ...store.outfit(), [it.slot]: wear[it.slot] === it.id ? 'none' : it.id });
  scene.refresh();
  renderWardrobe();
});
$('notesBtn').addEventListener('click', () => {
  renderWardrobe();
  wardrobe.showModal();
  wardrobe.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
});

let regions = null;
const words = {
  get onAir() { return t('pxOnAir'); },
  get live() { return t('pxLive'); },
  get goal() { return t('pxGoal'); },
  unlocked: id => t('pxNew', { item: itemName(id) }),
  story: (key, vars) => t('story_' + key, vars),
  country(code) {
    if (!code) return '';
    try { if (!regions || regions.lang !== getLang()) regions = { lang: getLang(), names: new Intl.DisplayNames([getLang()], { type: 'region' }) }; return regions.names.of(code) || code; } catch { return code; }
  },
};

const scene = startScene({
  canvas,
  wrap: $('sceneWrap'),
  discCanvas: $('discCanvas'),
  getNow: dalga.now,
  player: dalga.player,
  labelOf,
  store,
  hooks: { caption, words, count: renderNotes },
  describe: name => {
    canvas.title = t('sceneHint');
    return t('sceneLabel', { scene: t('scene_' + name) });
  },
});
renderNotes(store.get());
document.getElementById('langBtn').addEventListener('click', () => { renderNotes(store.get()); });
