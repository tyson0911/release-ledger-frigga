export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function stringField(value, label, min, max) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new HttpError(400, `${label} must be ${min}–${max} characters.`);
  }
  return value.trim();
}

export function releaseInput(body = {}) {
  const name = stringField(body?.name, 'Name', 2, 80);
  const version = stringField(body?.version, 'Version', 1, 40).toLowerCase();
  if (!/^[a-z0-9][a-z0-9._+-]*$/.test(version)) throw new HttpError(400, 'Version must start with a letter or number and contain only letters, numbers, dots, underscores, plus or hyphens.');
  return { name, version };
}

export function checkInput(body = {}) {
  if (!['pending', 'passed', 'failed'].includes(body?.status)) throw new HttpError(400, 'Invalid check status.');
  const note = body.note == null ? '' : stringField(body.note, 'Note', 0, 500);
  return { status: body.status, note };
}
