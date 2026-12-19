import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';
import './styles.css';

function Icon({ name, size = 20 }) {
  const paths = {
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    arrow: <path d="m9 18 6-6-6-6"/>,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 10v7M14 10v7"/></>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Badge({ value }) { return <span className={`badge ${value.replace(' ', '-')}`}><i/>{value}</span>; }
function CheckRow({ check, busy, onSave }) {
  const [status, setStatus] = useState(check.status);
  const [note, setNote] = useState(check.note);
  useEffect(() => { setStatus(check.status); setNote(check.note); }, [check.status, check.note]);
  const dirty = status !== check.status || note !== check.note;
  return <form className="check-row" onSubmit={e => { e.preventDefault(); onSave(check._id, { status, note }); }}>
    <div className="check-title"><span className={`check-mark ${check.status}`}>{check.status === 'passed' ? <Icon name="check" size={16}/> : '·'}</span><strong>{check.label}</strong></div>
    <div className="check-fields">
      <label className="sr-only" htmlFor={`status-${check._id}`}>Status for {check.label}</label>
      <select id={`status-${check._id}`} value={status} onChange={e => setStatus(e.target.value)} disabled={busy}>
        <option value="pending">Pending</option><option value="passed">Passed</option><option value="failed">Failed</option>
      </select>
      <label className="sr-only" htmlFor={`note-${check._id}`}>Evidence note for {check.label}</label>
      <input id={`note-${check._id}`} placeholder="Evidence or note (optional)" maxLength={500} value={note} onChange={e => setNote(e.target.value)} disabled={busy}/>
      <button className="secondary small" disabled={!dirty || busy}>Save</button>
    </div>
  </form>;
}

function CreateDialog({ onClose, onCreate, onEdit, busy, error }) {
  const [name, setName] = useState(''); const [version, setVersion] = useState('');
  const versionRef = useRef(null);
  const duplicate = error.startsWith('That version already exists.');
  useEffect(() => { if (duplicate) versionRef.current?.focus(); }, [duplicate]);
  useEffect(() => { const handler = e => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler); }, [onClose]);
  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <div className="eyebrow">NEW RELEASE</div><h2 id="dialog-title">Create a release</h2>
      <p>Start with three standard verification checks.</p>
      {error && !duplicate && <div className="error" role="alert">{error}</div>}
      <form onSubmit={e => { e.preventDefault(); onCreate({ name, version }); }}>
        <label>Release name<input autoFocus required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Checkout service"/></label>
        <label>Version tag<input ref={versionRef} required maxLength={40} value={version} onChange={e => { setVersion(e.target.value); onEdit(); }} placeholder="v1.2.0" aria-invalid={duplicate || undefined} aria-describedby={duplicate ? 'version-error' : undefined}/></label>
        {duplicate && <div className="field-error" id="version-error" role="alert">{error}</div>}
        <div className="actions"><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="primary" disabled={busy}>Create release</button></div>
      </form>
    </section>
  </div>;
}

function App() {
  const [items, setItems] = useState([]); const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [dialog, setDialog] = useState(false); const [label, setLabel] = useState('');
  async function load() {
    setLoading(true); setError('');
    try { const data = await api.list(); setItems(data); setSelected(id => data.some(r => r._id === id) ? id : data[0]?._id ?? null); }
    catch (e) { setError(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  const current = items.find(r => r._id === selected);
  function replace(doc) { setItems(old => old.map(r => r._id === doc._id ? doc : r)); }
  async function mutate(fn) {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function create(data) { mutate(async () => { const doc = await api.create(data); setItems(old => [doc, ...old]); setSelected(doc._id); setDialog(false); }); }
  function saveCheck(id, data) { mutate(async () => replace(await api.updateCheck(current._id, id, data))); }
  function add(e) { e.preventDefault(); mutate(async () => { replace(await api.addCheck(current._id, label)); setLabel(''); }); }
  function remove() {
    if (!window.confirm(`Delete ${current.name} and all its checks?`)) return;
    mutate(async () => { await api.remove(current._id); const remaining = items.filter(r => r._id !== current._id); setItems(remaining); setSelected(remaining[0]?._id ?? null); });
  }
  const ready = items.filter(r => r.readiness === 'ready').length;
  const blocked = items.filter(r => r.readiness === 'blocked').length;
  return <>
    <header className="topbar"><div className="brand"><span className="brand-icon"><Icon name="layers" size={24}/></span>ReleaseLedger</div><span className="top-label">ENGINEERING WORKSPACE</span></header>
    <main className="shell">
      <div className="heading"><div><div className="eyebrow">RELEASE OPERATIONS</div><h1>Release readiness</h1><p>Track verification evidence before shipping.</p></div>
        <button className="primary" onClick={() => { setError(''); setDialog(true); }}><Icon name="plus" size={18}/> New release</button></div>
      <div className="stats">
        {[['Total releases', items.length, 'All tracked releases'], ['Ready to ship', ready, 'All checks passed'], ['Blocked', blocked, 'At least one failed check']].map(([title, value, hint]) =>
          <div className="stat" key={title}><span>{title}</span><strong>{value}</strong><small>{hint}</small></div>)}
      </div>
      {error && <div className="error" role="alert">{error} <button onClick={load}>Reload</button></div>}
      {loading ? <div className="empty">Loading releases…</div> : <div className="workspace">
        <aside className="sidebar"><div className="side-head"><Icon name="grid" size={16}/> Releases <span>{items.length}</span></div>
          {items.length === 0 && <p className="side-empty">No releases yet.</p>}
          {items.map(r => <button key={r._id} className={`release-link ${selected === r._id ? 'active' : ''}`} onClick={() => { setSelected(r._id); setLabel(''); }}>
            <span><strong>{r.name}</strong><small>{r.version}</small></span><Icon name="arrow" size={16}/></button>)}
        </aside>
        <section className="detail">{current ? <>
          <div className="detail-head"><div><div className="eyebrow">RELEASE · {current.version}</div><h2>{current.name}</h2></div><Badge value={current.readiness}/></div>
          <div className="progress-head"><strong>Verification progress</strong><span>{current.counts.passed} / {current.checks.length} passed</span></div>
          <div className="progress" role="progressbar" aria-label="Checks passed" aria-valuenow={current.counts.passed} aria-valuemin={0} aria-valuemax={current.checks.length}><div style={{ width: `${100 * current.counts.passed / current.checks.length}%` }}/></div>
          <h3>Verification checklist</h3><p className="muted">Update each check and record supporting evidence.</p>
          {current.checks.map(check => <CheckRow key={check._id} check={check} busy={busy} onSave={saveCheck}/>)}
          <form className="add-check" onSubmit={add}><label className="sr-only" htmlFor="new-check">New check label</label><input id="new-check" placeholder="Add a custom check" minLength={2} maxLength={80} required value={label} onChange={e => setLabel(e.target.value)}/><button className="secondary" disabled={busy || current.checks.length >= 30}><Icon name="plus" size={16}/> Add</button></form>
          <button className="delete" disabled={busy} onClick={remove}><Icon name="trash" size={15}/> Delete release</button>
        </> : <div className="empty"><span className="empty-icon"><Icon name="layers" size={28}/></span><h2>No release selected</h2><p>Create a release to start tracking its checks.</p><button className="primary" onClick={() => setDialog(true)}>Create release</button></div>}</section>
      </div>}
    </main>
    {dialog && <CreateDialog onClose={() => !busy && setDialog(false)} onCreate={create} onEdit={() => setError('')} busy={busy} error={error}/>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
