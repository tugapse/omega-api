import { api } from './api.js';
import { busy, check, el, field, megabytes, message } from './dom.js';
import { templateFields } from './template-fields.js';

/** Picks the zip of a project, shows what is in it to change, and makes it a template. */
export function importPanel(onImported) {
  const status = message();
  const file = el('input', { type: 'file', accept: '.zip' });
  const details = el('div');

  const showForm = (zip, found) => {
    const id = el('input', { required: true, maxLength: 60, pattern: '[a-z0-9\\-]+', title: 'a-z, 0-9 and -', value: found.id });
    const fields = templateFields({ ...found, category: 'example' });
    const replace = el('input', { type: 'checkbox' });
    const allowMissing = el('input', { type: 'checkbox' });
    const submit = el('button', { className: 'primary' }, 'Import');
    const cancel = el('button', { type: 'button', onclick: () => reset() }, 'Cancel');
    const form = el('form', {},
      el('p', { className: 'dim' }, `${found.files} files, ${megabytes(found.bytes)}.${found.exists ? ` There is already a template with the id "${found.id}".` : ''}`),
      el('div', { className: 'fields' }, field('Id', id, 'a-z, 0-9 and -. It cannot change later.'), ...fields.nodes),
      check('Replace the template with this id, if there is one', replace),
      check('Import even if files refer to assets the project no longer has', allowMissing),
      el('div', { className: 'actions' }, submit, cancel));
    form.onsubmit = (event) => {
      event.preventDefault();
      busy(submit, status, async () => {
        const done = await api.importTemplate(zip, { id: id.value, ...fields.read(), replace: replace.checked, allowMissing: allowMissing.checked });
        reset();
        const notes = [`"${done.template.name}" is in the New project dialog.`];
        if (!done.template.preview) notes.push('It has no picture: open its start scene in the editor, save it and export again.');
        if (done.missing.length) notes.push('Missing assets:', ...done.missing);
        status.show(notes.join('\n'), 'good');
        onImported();
      });
    };
    details.replaceChildren(form);
  };

  function reset() {
    file.value = '';
    details.replaceChildren();
    status.show('');
  }

  file.onchange = () => {
    const zip = file.files[0];
    details.replaceChildren();
    if (!zip) return;
    busy(file, status, async () => {
      status.show('Reading the project…');
      const found = await api.inspect(zip);
      status.show('');
      showForm(zip, found);
    });
  };

  return el('section', { className: 'panel' },
    el('h2', {}, 'Import a project'),
    el('p', { className: 'dim' }, 'A project exported by the editor (.omega.zip) becomes a template or an example everyone can start from.'),
    field('Exported project', file),
    details,
    status.node);
}
