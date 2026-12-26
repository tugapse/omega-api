import { api } from './api.js';
import { busy, el, message } from './dom.js';
import { templateFields } from './template-fields.js';
import { importPanel } from './template-import.js';

const KINDS = { '2d': '2D', '3d': '3D', both: '2D and 3D' };

export function templatesPage() {
  const status = message();
  const list = el('ul', { className: 'templates' });
  const load = async () => {
    try {
      list.replaceChildren(...(await api.templates()).map((template) => row(template, load)));
    } catch (error) {
      status.show(error.message, 'bad');
    }
  };
  load();
  const page = document.createDocumentFragment();
  page.append(importPanel(load), el('h2', {}, 'Templates and examples'), status.node, list);
  return page;
}

function row(template, reload) {
  const status = message();
  const tags = [template.category, KINDS[template.dimension], template.custom ? 'imported' : null, template.hidden ? 'hidden' : null].filter(Boolean);
  const about = el('div', { className: 'about' },
    el('strong', {}, template.name), ...tags.map((tag) => el('span', { className: 'tag' }, tag)),
    el('p', {}, template.description ?? ''),
    el('p', { className: 'dim' }, `${template.id}, order ${template.order}`),
    status.node);
  const item = el('li', { className: template.hidden ? 'template off' : 'template' }, picture(template), about);

  const button = (label, work, className = '') => {
    const node = el('button', { type: 'button', className }, label);
    node.onclick = () => busy(node, status, () => work(node));
    return node;
  };
  const actions = el('div', { className: 'actions' }, button('Edit', () => toggleEditor(item, template, reload)));
  // A project starts with this one when none is chosen.
  if (template.id !== 'empty' || template.hidden) {
    actions.append(button(template.hidden ? 'Show' : 'Hide', async () => {
      await api.updateTemplate(template.id, { hidden: !template.hidden });
      await reload();
    }));
  }
  if (template.custom) actions.append(deleteButton(template, button, reload));
  item.append(actions);
  return item;
}

/** Asks in the button itself: the second click deletes. */
function deleteButton(template, button, reload) {
  let sure = false;
  return button('Delete', async (node) => {
    if (!sure) {
      sure = true;
      node.textContent = template.replacesShipped ? 'Delete and restore the original?' : 'Delete for good?';
      setTimeout(() => { sure = false; node.textContent = 'Delete'; }, 4000);
      return;
    }
    await api.deleteTemplate(template.id);
    await reload();
  }, 'danger');
}

function toggleEditor(item, template, reload) {
  const open = item.querySelector('form');
  if (open) {
    open.remove();
    return;
  }
  const status = message();
  const fields = templateFields(template);
  const save = el('button', { className: 'primary' }, 'Save');
  const form = el('form', {}, el('div', { className: 'fields' }, ...fields.nodes),
    el('div', { className: 'actions' }, save, el('button', { type: 'button', onclick: () => form.remove() }, 'Cancel')), status.node);
  form.onsubmit = (event) => {
    event.preventDefault();
    busy(save, status, async () => {
      await api.updateTemplate(template.id, fields.read());
      await reload();
    });
  };
  item.append(form);
}

/** The preview needs the session, so an <img> cannot ask for it itself. */
function picture(template) {
  const box = el('div', { className: 'picture' });
  if (template.preview) {
    api.preview(template.id).then((blob) => {
      const url = URL.createObjectURL(blob);
      box.append(el('img', { src: url, alt: '', onload: () => URL.revokeObjectURL(url) }));
    }, () => {});
  }
  return box;
}
