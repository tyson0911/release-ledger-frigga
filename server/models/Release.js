import mongoose from 'mongoose';

const checkSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  status: { type: String, enum: ['pending', 'passed', 'failed'], default: 'pending', required: true },
  note: { type: String, trim: true, maxlength: 500, default: '' }
});

const releaseSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  version: { type: String, required: true, trim: true, lowercase: true, maxlength: 40 },
  checks: { type: [checkSchema], required: true, validate: v => v.length > 0 && v.length <= 30 }
}, { timestamps: true, versionKey: false });
releaseSchema.index({ version: 1 }, { unique: true });
export const Release = mongoose.model('Release', releaseSchema);

export function presentRelease(doc) {
  const release = doc.toObject();
  const counts = { pending: 0, passed: 0, failed: 0 };
  for (const check of release.checks) counts[check.status]++;
  const readiness = counts.failed ? 'blocked' : counts.pending ? 'in progress' : 'ready';
  return { ...release, counts, readiness };
}
