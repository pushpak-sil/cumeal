'use strict';
const { campusDay, cachedMenu, refreshMenu, regular, weekend } = (() => { const module = {};
const months = 'January February March April May June July August September October November December'.split(' ');
const weekdays = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const fields = ['breakfast','lunch','snacksBoys','snacksGirls','dinner','dinnerSouth'];
const regular = ['7:30 – 9:00 AM', '12:00 – 1:45 PM', '4:30 – 5:15 PM', '7:30 – 9:00 PM'];
const weekend = ['8:00 – 9:30 AM', '12:30 – 2:00 PM', ...regular.slice(2)];
const bundled = {"2026-12-23": {"breakfast": "Aloo Chana, Poori, Pickle, Tea", "lunch": "Chana Dal Tadka, Mix Veg, Boondi Raita, Rice, Green Salad, Chapati, Pickle", "snacksBoys": "Muffin, Coffee", "snacksGirls": "Mathi, Tea", "dinner": "Butter Chicken, Paneer Aangara Masala, Lobiya Dal, Rice, Sirka Onion, Chapati, Pickle", "dinnerSouth": "Regular Menu"}, "2026-12-24": {"breakfast": "Namkeen Sewaiyan, Coleslaw Sandwich, Tea, Milk, (Idli - NC1 & NC2)", "lunch": "Kadhi Pakora, Nutri Matar, Jeera Rice, Chapati, Fryums, Pickle", "snacksBoys": "Patty, Tea", "snacksGirls": "Muffin, Coffee", "dinner": "Dal Makhani, Mushroom Do Pyaza, Steamed Rice, Green Salad, Chapati, Pickle, Shahi Tukda with Rabri", "dinnerSouth": "Palak Dal, Potato Onion Samesh, Pudina Rice"}};

// Campus time stays UTC+05:30 year-round, even when the phone travels.
function campusDay(now, offset = 0) {
  const date = new Date(now + (330 + offset * 1440) * 60000);
  const year = date.getUTCFullYear();
  const month = months[date.getUTCMonth()];
  const day = date.getUTCDate();
  const dow = date.getUTCDay();
  return {
    key: date.toISOString().slice(0, 10),
    title: weekdays[dow] + ', ' + day + ' ' + month,
    times: dow === 0 || dow === 6 ? weekend : regular,
    url: 'https://cumeal-4090b-default-rtdb.firebaseio.com/menu/' + year + '/' + month + '/' + day + '.json',
  };
}

function normalize(data) {
  if (!data || typeof data !== 'object') return null;
  const entries = fields.filter(k => typeof data[k] === 'string' && data[k].trim());
  return entries.length ? Object.fromEntries(entries.map(k => [k, data[k].trim()])) : null;
}

function cacheKey(day) {
  // Each slot is reused weekly. Check the exact date before displaying it.
  return 'cumeal.day.' + new Date(day.key + 'T00:00:00Z').getUTCDay();
}

async function cachedMenu(day, store) {
  try {
    const saved = JSON.parse(await store.getItem(cacheKey(day)));
    if (saved?.date === day.key && saved.empty) return null;
    if (saved?.date === day.key && normalize(saved.data)) return normalize(saved.data);
  } catch { /* The bundled copy still works if device storage is unavailable. */ }
  return normalize(bundled[day.key]);
}

async function refreshMenu(day, store, request, signal) {
  const response = await request(day.url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Menu service unavailable');
  const raw = await response.json();
  const data = normalize(raw);
  if (raw !== null && !data) throw new Error('Unexpected menu format');
  if (signal?.aborted) throw new Error('Cancelled');
  try {
    await store.setItem(cacheKey(day), JSON.stringify({ date: day.key, data, empty: !data }));
  } catch { /* A full disk should not hide a live menu. */ }
  return data;
}

module.exports = { campusDay, normalize, cachedMenu, refreshMenu, regular, weekend };

return module.exports; })();
const { newGame, turn } = (() => { const module = {};
function shuffled(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function newGame() {
  const pairs = shuffled(Array.from({length: 20}, (_, i) => i)).slice(0, 10);
  return { deck: shuffled([...pairs, ...pairs]), open: [], matched: [], moves: 0, hint: false };
}

function turn(state, action) {
  const { open, matched, deck, moves, hint } = state;
  if (action === 'restart') return newGame();
  if (action === 'hide') return { ...state, open: [], hint: false };
  if (hint || open.length === 2 || matched.length === 10) return state;
  if (action === 'hint') return { ...state, hint: true };
  if (open.includes(action) || matched.includes(deck[action])) return state;
  if (open.length === 0) return { ...state, open: [action] };
  if (deck[open[0]] === deck[action]) {
    return { ...state, moves: moves + 1, open: [], matched: [...matched, deck[action]] };
  }
  return { ...state, moves: moves + 1, open: [...open, action] };
}
module.exports = { newGame, turn };

return module.exports; })();
const { mascotReaction } = (() => { const module = {};
function mascotReaction(entry, todayKey, meals) {
  const { day, data, status } = entry;
  const label = day.key === todayKey ? "Today’s" : "Tomorrow’s";
  if (status === 'loading') {
    return { mood:'curious', text:'Sniffing out ' + label.toLowerCase() + ' menu…' };
  }
  if (status === 'empty' || status === 'error') {
    return { mood:'curious', text:'No menu yet? I’ll keep my nose on it!' };
  }
  if (status === 'saved') {
    return { mood:'snoozy', text:'I’ll keep this menu safe till the next meal.' };
  }
  if (status !== 'live' || !data) {
    return { mood:'curious', text:'I wonder what’s cooking today!' };
  }
  const treats = Object.entries(data).find(([, food]) =>
    /(?:gulab jamun|shahi tukda|rabri|halwa|jalebi|kheer|rasmalai|ice ?cream|brownie|cake|laddu|ladoo)/i.test(food));
  const firstDish = meals.map(([key]) => data[key]).find(food =>
    typeof food === 'string' && food.trim() && !/^regular menu$/i.test(food.trim()));
  if (treats) return { mood:'happy', text:'A sweet treat! My tail won’t stop wagging!' };
  if (firstDish) {
    const dish = firstDish.split(/[,;(]/,1)[0].trim().slice(0,28).replace(/[.!?]+$/,'');
    return { mood:'happy', text:label + ' menu has ' + dish + '? Two paws up!' };
  }
  return { mood:'happy', text:label + ' menu is here. Let’s find a favourite!' };
}

module.exports = { mascotReaction };

return module.exports; })();
const { whatsappLink } = (() => { const module = {};
function whatsappLink({day, data, status}, todayKey, meals) {
  if (day.key !== todayKey || !data || !['live','saved'].includes(status)) return '';
  const sections = meals.map(([field, label, , slot]) =>
    '*' + label + '* · ' + day.times[slot] + '\n' + (data[field] || 'Not listed'));
  const title = '*CuMeal · CU mess menu*\n' + day.title + ' ' + day.key.slice(0,4) + ' (IST)';
  const saved = status === 'saved' ? '\nSaved copy · Menu may have changed' : '';
  const message = [title + saved, ...sections, 'Holidays follow weekend hours.'].join('\n\n');
  return 'https://wa.me/?text=' + encodeURIComponent(message);
}
module.exports = { whatsappLink };

return module.exports; })();
const $ = id => document.getElementById(id);
const meals = [
  ['breakfast','Breakfast','breakfast',0],
  ['lunch','Lunch','lunch',1],
  ['snacksBoys','Snacks · Boys','boy',2],
  ['snacksGirls','Snacks · Girls','girl',2],
  ['dinner','Dinner','dinner',3],
  ['dinnerSouth','Dinner · South Indian','dinnersouth',3]
];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
}
function picture(name) {
  const img = element('img');
  img.alt = '';
  img.src = './assets/' + name + '.png';
  return img;
}

const store = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value)
};
let selected = 0;
let days = [];
let lastCheck = 0;
const switches = document.querySelectorAll('.switch button');
function renderMenu() {
  const { day, status, data } = days[selected];
  const reaction = mascotReaction(days[selected], campusDay(Date.now()).key, meals);
  $('mascot').dataset.mood = reaction.mood;
  $('mascot-line').textContent = reaction.text;
  const share = $('share');
  const link = whatsappLink(days[selected], campusDay(Date.now()).key, meals);
  share.hidden = !link;
  if (link) share.href = link;
  else share.removeAttribute('href');
  $('date').textContent = day.title;
  $('refresh').dataset.status = status;
  $('refresh').disabled = status === 'loading';
  $('state').textContent = {loading:'Checking', live:'Live', empty:'Retry', saved:'Saved', error:'Retry'}[status];
  const note = {
    saved:'Couldn’t refresh. Showing the saved menu for this date.',
    empty:'The menu for this date hasn’t been published yet.',
    error:'No saved menu for this date. Check your connection and tap Retry.'
  }[status];
  $('note').hidden = !note;
  $('note').textContent = note || '';
  $('meals').replaceChildren();
  if (!data) return;
  for (const [field, label, img, slot] of meals) {
    const card = element('article');
    const body = element('div');
    body.append(element('h2',label),element('small',day.times[slot]),element('p',data[field] || 'Not listed'));
    card.append(picture(img),body);
    $('meals').append(card);
  }
}
async function loadDay(entry) {
  const signal = entry.controller.signal;
  const cached = await cachedMenu(entry.day, store);
  if (signal.aborted) return;
  entry.data ??= cached;
  if (days[selected] === entry && entry.data) renderMenu();
  const timeout = setTimeout(() => entry.controller.abort(), 10000);
  try {
    entry.data = await refreshMenu(entry.day, store, fetch, signal);
    entry.status = entry.data ? 'live' : 'empty';
  } catch {
    entry.status = entry.data ? 'saved' : 'error';
  } finally {
    clearTimeout(timeout);
    if (days[selected] === entry) renderMenu();
  }
}
function sync(force = false) {
  const now = Date.now();
  if (!force && days[0]?.day.key === campusDay(now).key && Math.abs(now - lastCheck) < 300000) return;
  lastCheck = now;
  days.forEach(entry => entry.controller.abort());
  days = [0,1].map(offset => {
    const day = campusDay(now, offset);
    const data = days.find(item => item.day.key === day.key)?.data;
    return { day, data, status:'loading', controller:new AbortController() };
  });
  renderMenu();
  days.forEach(loadDay);
}
switches.forEach((button, i) => button.onclick = () => {
  switches[selected].setAttribute('aria-pressed','false');
  button.setAttribute('aria-pressed','true');
  selected = i;
  sync();
  renderMenu();
});
$('share').onclick = event => {
  // The campus date can change between the last render and a tap.
  if (days[selected].day.key !== campusDay(Date.now()).key) {
    event.preventDefault();
    sync(true);
  }
};
$('refresh').onclick = () => sync(true);
window.addEventListener('online', () => sync(true));
window.addEventListener('offline', () => sync(true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sync(true);
});
window.addEventListener('pageshow', () => sync());
window.addEventListener('focus', () => sync());
setInterval(() => { if (!document.hidden) sync(); }, 10000);
sync(true);

[regular,weekend].forEach((times,index) => {
  const block = element('div');
  block.className = 'hours';
  const title = element('h2', index ? 'Weekends & holidays' : 'Monday to Friday');
  const icon = picture('time');
  icon.width = icon.height = 32;
  title.prepend(icon);
  block.append(title);
  times.forEach((time,i) => {
    const row = element('div');
    row.className = 'row';
    row.append(element('span',['Breakfast','Lunch','Snacks','Dinner'][i]),element('b',time));
    block.append(row);
  });
  $('schedule').append(block);
});

let game = newGame();
let hideTimer;
function play(action) {
  clearTimeout(hideTimer);
  game = turn(game, action);
  const {deck, open, matched, moves, hint} = game;
  const won = matched.length === 10;
  const locked = hint || open.length === 2;
  $('score').textContent = won ? 'All ten pairs in ' + moves + ' moves!' :
    hint ? 'Remember the pairs…' : moves + (moves === 1 ? ' move · ' : ' moves · ') + matched.length + '/10 pairs';
  $('hint').disabled = locked || won;
  $('restart').textContent = won ? 'Play again' : 'Restart game';
  deck.forEach((face, i) => {
    const card = $('board').children[i];
    const done = matched.includes(face);
    const shown = hint || done || open.includes(i);
    card.disabled = locked || shown;
    card.classList.toggle('matched', done);
    card.setAttribute('aria-label','Card ' + (i+1) + (shown ? ', picture ' + (face+1) : ', face down') + (done ? ', matched' : ''));
    card.replaceChildren(picture(shown ? 'img' + (face+1) : 'card_back'));
  });
  if (locked) hideTimer = setTimeout(() => play('hide'), hint ? 1700 : 850);
}
game.deck.forEach((_,i) => {
  const card = element('button');
  card.onclick = () => play(i);
  $('board').append(card);
});
play('hide');
$('hint').onclick = () => play('hint');
$('restart').onclick = () => play('restart');

const nav = document.querySelectorAll('nav button');
nav.forEach(button => button.onclick = () => {
  nav.forEach(item => {
    $(item.getAttribute('aria-controls')).hidden = item !== button;
    item.removeAttribute('aria-current');
  });
  button.setAttribute('aria-current','page');
  window.scrollTo(0,0);
  sync();
});
$('help').onclick = () => $('about').parentElement.showModal();
$('install').hidden = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('offline').textContent = 'Offline access unavailable in this browser.';
if ('serviceWorker' in navigator) {
  $('offline').textContent = 'Preparing offline access…';
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(async registration => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !registration.active) $('offline').textContent = 'Offline setup failed. Reload while online.';
    });
    await navigator.serviceWorker.ready;
    $('offline').textContent = 'App ready offline. Only menus saved for the selected date can appear offline.';
  }).catch(() => { $('offline').textContent = 'Offline setup failed. Reload while online.'; });
}
