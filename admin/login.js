import { api, session } from './api.js';
import { busy, el, field, message } from './dom.js';

export function loginPage(onSignedIn, note) {
  const status = message();
  const username = el('input', { required: true, autocomplete: 'username', autofocus: true });
  const password = el('input', { type: 'password', required: true, autocomplete: 'current-password' });
  const submit = el('button', { className: 'primary' }, 'Sign in');
  const form = el('form', {}, field('Username', username), field('Password', password), el('div', { className: 'actions' }, submit), status.node);
  form.onsubmit = (event) => {
    event.preventDefault();
    busy(submit, status, async () => {
      session.open((await api.login(username.value.trim(), password.value)).token);
      await onSignedIn();
    });
  };
  if (note) status.show(note);
  return el('main', { className: 'login' }, el('section', { className: 'panel' }, el('h1', {}, 'Omega admin'), form));
}
