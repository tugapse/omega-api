// The page is /api/admin, perhaps below a path: what is relative to it starts at /api/.
const KEY = 'omega.admin.token';
let onSignedOut = () => {};

/** This tab only: closing it signs out. */
export const session = {
  get token() { return sessionStorage.getItem(KEY); },
  open(token) { sessionStorage.setItem(KEY, token); },
  close() { sessionStorage.removeItem(KEY); },
  whenLost(callback) { onSignedOut = callback; },
};

async function send(method, path, body) {
  const headers = {};
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, { method, headers, body, cache: 'no-cache' });
  } catch {
    throw new Error('The server did not answer. Try again in a moment.');
  }
  if (response.ok) return response;

  if (response.status === 401 && session.token) {
    session.close();
    onSignedOut();
  }
  if (response.status === 413) throw new Error('The file is larger than the server takes.');
  const problem = await response.json().catch(() => null);
  const details = Object.values(problem?.errors ?? {}).flat();
  throw new Error(details.join('\n') || problem?.detail || `The server answered ${response.status}.`);
}

const json = async (...args) => (await send(...args)).json();

function upload(file, options) {
  const form = new FormData();
  form.append('file', file);
  if (options) form.append('options', JSON.stringify(options));
  return form;
}

export const api = {
  login: (username, password) => json('POST', 'admin/login', { username, password }),
  me: () => json('GET', 'admin/me'),
  limits: () => json('GET', 'admin/limits'),
  saveLimits: (limits) => json('PUT', 'admin/limits', limits),
  templates: () => json('GET', 'admin/templates'),
  inspect: (file) => json('POST', 'admin/templates/inspect', upload(file)),
  importTemplate: (file, options) => json('POST', 'admin/templates', upload(file, options)),
  updateTemplate: (id, changes) => json('PATCH', `admin/templates/${id}`, changes),
  deleteTemplate: (id) => json('DELETE', `admin/templates/${id}`),
  preview: async (id) => (await send('GET', `project-templates/${id}/preview`)).blob(),
};
