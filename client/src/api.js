export async function request(path, options = {}) {
  const response = await fetch(`/api/releases${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers }
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  list: () => request(''),
  create: data => request('', { method: 'POST', body: JSON.stringify(data) }),
  updateCheck: (id, checkId, data) => request(`/${id}/checks/${checkId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  addCheck: (id, label) => request(`/${id}/checks`, { method: 'POST', body: JSON.stringify({ label }) }),
  remove: id => request(`/${id}`, { method: 'DELETE' })
};
