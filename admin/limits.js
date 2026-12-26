import { api } from './api.js';
import { busy, el, field, megabytes, message } from './dom.js';

const MB = 1048576;
const LIMITS = [
  { name: 'maxProjectsPerUser', label: 'Projects per user', unit: 1 },
  { name: 'maxUserStorageBytes', label: 'Storage per user (MB)', unit: MB },
  { name: 'maxAssetBytes', label: 'Largest file (MB)', unit: MB },
];

export function limitsPage() {
  const status = message();
  const save = el('button', { className: 'primary', disabled: true }, 'Save');
  const inputs = LIMITS.map(() => el('input', { type: 'number', min: '1', step: '1' }));
  const fields = el('div', { className: 'fields' });
  const form = el('form', {}, fields, el('div', { className: 'actions' }, save), status.node);

  const fill = ({ limits, uploadLimitBytes }) => {
    fields.replaceChildren(...LIMITS.map(({ name, label, unit }, i) => {
      const { value, serverValue, custom } = limits[name];
      const shown = (bytes) => (unit === 1 ? String(bytes) : String(Math.round((bytes / unit) * 100) / 100));
      inputs[i].step = unit === 1 ? '1' : 'any';
      inputs[i].min = unit === 1 ? '1' : '0.01';
      inputs[i].value = custom ? shown(value) : '';
      inputs[i].placeholder = shown(serverValue);
      const note = name === 'maxAssetBytes' ? ` The server takes uploads up to ${megabytes(uploadLimitBytes)}.` : '';
      return field(label, inputs[i], `Empty: the server's value, ${shown(serverValue)}.${note}`);
    }));
    save.disabled = false;
  };

  form.onsubmit = (event) => {
    event.preventDefault();
    busy(save, status, async () => {
      const values = LIMITS.map(({ name, unit }, i) => [name, inputs[i].value === '' ? null : Math.round(Number(inputs[i].value) * unit)]);
      fill(await api.saveLimits(Object.fromEntries(values)));
      status.show('Saved. The new limits are already in use.', 'good');
    });
  };
  api.limits().then(fill, (error) => status.show(error.message, 'bad'));

  return el('section', { className: 'panel' },
    el('h2', {}, 'Limits'),
    el('p', { className: 'dim' }, 'What each account may use. An account already above a new limit keeps what it has, and cannot add more.'),
    form);
}
