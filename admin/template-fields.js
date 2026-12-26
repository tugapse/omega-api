import { el, field } from './dom.js';

const CATEGORIES = { example: 'Example', template: 'Template' };
const DIMENSIONS = { '2d': '2D', '3d': '3D', both: '2D and 3D' };

function select(options, value) {
  const node = el('select', {}, ...Object.entries(options).map(([id, label]) => el('option', { value: id }, label)));
  node.value = value;
  return node;
}

/** The fields importing and editing share: `nodes` to show, `read()` for their values. */
export function templateFields(template) {
  const name = el('input', { required: true, maxLength: 100, value: template.name ?? '' });
  const description = el('textarea', { maxLength: 500, value: template.description ?? '' });
  const category = select(CATEGORIES, template.category ?? 'example');
  const dimension = select(DIMENSIONS, template.dimension ?? '3d');
  const order = el('input', { type: 'number', step: '1', required: true, value: String(template.order ?? 0) });
  return {
    nodes: [
      field('Name', name),
      field('Category', category, 'Example: a finished game. Template: a starting point.'),
      field('Kind of game', dimension),
      field('Order', order, 'Lower numbers come first.'),
      field('Description', description, '', true),
    ],
    read: () => ({
      name: name.value.trim(),
      description: description.value.trim(),
      category: category.value,
      dimension: dimension.value,
      order: Number(order.value),
    }),
  };
}
