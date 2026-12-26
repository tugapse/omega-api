import { api, session } from './api.js';
import { el } from './dom.js';
import { limitsPage } from './limits.js';
import { loginPage } from './login.js';
import { templatesPage } from './templates.js';

const PAGES = { templates: ['Templates', templatesPage], limits: ['Limits', limitsPage] };
const app = document.getElementById('app');

function signedOut(note = '') {
  app.replaceChildren(loginPage(start, note));
}

function signedIn(user) {
  const main = el('main');
  const tabs = Object.entries(PAGES).map(([id, [title]]) => el('button', { type: 'button', onclick: () => { location.hash = id; } }, title));
  const open = () => {
    const id = location.hash.slice(1) in PAGES ? location.hash.slice(1) : 'templates';
    Object.keys(PAGES).forEach((page, i) => (page === id ? tabs[i].setAttribute('aria-current', 'page') : tabs[i].removeAttribute('aria-current')));
    main.replaceChildren(PAGES[id][1]());
  };
  window.onhashchange = open;
  const leave = () => {
    session.close();
    window.onhashchange = null;
    signedOut();
  };
  app.replaceChildren(
    el('header', {}, el('h1', {}, 'Omega admin'), el('nav', {}, ...tabs), el('span', { className: 'who' }, user.username), el('button', { type: 'button', onclick: leave }, 'Sign out')),
    main,
  );
  open();
}

async function start() {
  try {
    signedIn(await api.me());
  } catch (error) {
    if (session.token) signedOut(error.message);
  }
}

session.whenLost(() => {
  window.onhashchange = null;
  signedOut('Your session ended. Sign in again.');
});
if (session.token) start();
else signedOut();
