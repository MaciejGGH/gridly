import { games } from './games/index.js';
import { createScores } from './scores.js';
import { watchForUpdate } from './update.js';
import { menuActions } from './menu.js';

const view = document.getElementById('view');
const title = document.getElementById('title');
const back = document.getElementById('back');
const updates = watchForUpdate(document.getElementById('update'));
let running = null;

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function home() {
  const list = document.createElement('ul');
  list.className = 'cards';
  for (const game of games) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `#/${game.id}`;
    link.style.setProperty('--card', game.color);
    link.innerHTML = game.icon;
    const name = document.createElement('strong');
    name.textContent = game.name;
    const text = document.createElement('span');
    text.textContent = game.description;
    link.append(name, text);
    item.append(link);
    list.append(item);
  }
  view.append(list, menuActions());
}

function route() {
  running?.stop();
  running = null;
  view.replaceChildren();

  const game = games.find((g) => location.hash === `#/${g.id}`);
  title.textContent = game ? game.name : 'Gridly';
  document.title = game ? `${game.name} - Gridly` : 'Gridly';
  back.hidden = !game;
  updates.screen(!game);

  if (game) {
    game.start(view, { scores: createScores(game.id, storage()) });
    running = game;
  } else {
    home();
  }
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Offline play unavailable:', error));
}
