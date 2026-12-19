import { Router } from 'express';
import mongoose from 'mongoose';
import { Release, presentRelease } from '../models/Release.js';
import { HttpError, releaseInput, checkInput, stringField } from '../validation.js';

export const releases = Router();
const defaultChecks = ['Automated tests', 'Security review', 'Deployment plan'];
releases.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return next(new HttpError(400, 'Invalid release ID.'));
  next();
});
releases.param('checkId', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return next(new HttpError(400, 'Invalid check ID.'));
  next();
});
releases.get('/', async (req, res) => {
  const docs = await Release.find().sort({ createdAt: -1 });
  res.json(docs.map(presentRelease));
});
releases.post('/', async (req, res) => {
  const input = releaseInput(req.body);
  const doc = await Release.create({ ...input, checks: defaultChecks.map(label => ({ label })) });
  res.status(201).json(presentRelease(doc));
});
releases.get('/:id', async (req, res) => {
  const doc = await Release.findById(req.params.id);
  if (!doc) throw new HttpError(404, 'Release not found.');
  res.json(presentRelease(doc));
});
releases.patch('/:id/checks/:checkId', async (req, res) => {
  const input = checkInput(req.body);
  const doc = await Release.findOneAndUpdate(
    { _id: req.params.id, 'checks._id': req.params.checkId },
    { $set: { 'checks.$.status': input.status, 'checks.$.note': input.note } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!doc) throw new HttpError(404, 'Release or check not found.');
  res.json(presentRelease(doc));
});
releases.post('/:id/checks', async (req, res) => {
  const label = stringField(req.body?.label, 'Check label', 2, 80);
  const doc = await Release.findOneAndUpdate(
    { _id: req.params.id, 'checks.29': { $exists: false } },
    { $push: { checks: { label, status: 'pending', note: '' } } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!doc) {
    if (!(await Release.exists({ _id: req.params.id }))) throw new HttpError(404, 'Release not found.');
    throw new HttpError(409, 'A release can have at most 30 checks.');
  }
  res.status(201).json(presentRelease(doc));
});
releases.delete('/:id', async (req, res) => {
  const doc = await Release.findByIdAndDelete(req.params.id);
  if (!doc) throw new HttpError(404, 'Release not found.');
  res.status(204).end();
});
