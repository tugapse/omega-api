/** An element with its properties and children. Text goes in as text, never as HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

/** A line that tells how something went. Read aloud by screen readers. */
export function message() {
  const node = el('p', { className: 'message', role: 'status', hidden: true });
  return {
    node,
    show(text, kind = '') {
      node.textContent = text;
      node.className = `message ${kind}`;
      node.hidden = !text;
    },
  };
}

export function field(label, input, hint = '', wide = false) {
  return el('label', { className: wide ? 'field wide' : 'field' }, el('span', {}, label), input, hint ? el('span', { className: 'dim' }, hint) : null);
}

export function check(label, input) {
  return el('label', { className: 'check' }, input, el('span', {}, label));
}

/** Runs `work` with the button off, and shows what fails. */
export async function busy(button, status, work) {
  button.disabled = true;
  status.show('');
  try {
    await work();
  } catch (error) {
    status.show(error.message, 'bad');
  } finally {
    button.disabled = false;
  }
}

export function megabytes(bytes) {
  return `${(bytes / 1048576).toLocaleString('en', { maximumFractionDigits: 1 })} MB`;
}
