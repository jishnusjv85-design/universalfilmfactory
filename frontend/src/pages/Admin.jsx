import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { STATUS, TYPE_LABEL, inr, longDate } from '../lib/format.js';
import { Loading } from '../components/ui.jsx';

/* ---------- Field schemas for each editable collection ---------- */
const FILM_FIELDS = [
  ['title', 'Title'], ['tagline', 'Tagline'], ['synopsis', 'Synopsis', 'textarea'],
  ['director', 'Director'], ['cast', 'Cast (comma separated)', 'list'], ['genre', 'Genre (comma separated)', 'list'],
  ['language', 'Language'], ['status', 'Stage', 'select', Object.keys(STATUS)], ['releaseDate', 'Release date', 'date'],
  ['prebookOpen', 'Pre-booking open', 'check'], ['prebookLimit', 'Booking limit (0 = no limit)', 'number'],
  ['featured', 'Show in the home page hero', 'check'], ['order', 'Sort order', 'number'],
  ['palette', 'Poster colours', 'colors'], ['poster', 'Poster image URL'], ['backdrop', 'Backdrop image URL'],
  ['promos', 'Promo videos, one per line: title | video URL | thumbnail URL', 'lines', ['title', 'videoUrl', 'thumbnail']],
];
const CONTENT_FIELDS = [
  ['title', 'Title'], ['type', 'Type', 'select', ['short', 'film', 'series']], ['synopsis', 'Synopsis', 'textarea'],
  ['genre', 'Genre (comma separated)', 'list'], ['duration', 'Length, e.g. 14 min or 6 episodes'], ['year', 'Year', 'number'],
  ['palette', 'Poster colours', 'colors'], ['thumbnail', 'Thumbnail URL'], ['trailerUrl', 'Free trailer URL'],
  ['videoUrl', 'Paid video URL (shorts and films)'],
  ['episodes', 'Episodes (series), one per line: title | length | video URL', 'lines', ['title', 'duration', 'videoUrl']],
  ['published', 'Published', 'check'], ['order', 'Sort order', 'number'],
];
const GALLERY_FIELDS = [
  ['title', 'Title'], ['caption', 'Caption', 'textarea'], ['year', 'Year', 'number'],
  ['category', 'Category', 'select', ['on-set', 'premiere', 'awards', 'behind-the-scenes', 'history']], ['image', 'Image URL'],
];

const toForm = (doc, fields) => {
  const f = {};
  for (const [k, , type, extra] of fields) {
    const v = doc?.[k];
    if (type === 'list') f[k] = (v || []).join(', ');
    else if (type === 'lines') f[k] = (v || []).map((r) => extra.map((x) => r[x] ?? '').join(' | ')).join('\n');
    else if (type === 'date') f[k] = v ? String(v).slice(0, 10) : '';
    else if (type === 'check') f[k] = v ?? (k === 'published' || k === 'prebookOpen');
    else if (type === 'colors') f[k] = v?.length === 2 ? v : ['#3A0D1C', '#F2C14E'];
    else f[k] = v ?? '';
  }
  return f;
};
const fromForm = (form, fields) => {
  const out = {};
  for (const [k, , type, extra] of fields) {
    const v = form[k];
    if (type === 'list') out[k] = v.split(',').map((s) => s.trim()).filter(Boolean);
    else if (type === 'lines') {
      out[k] = v.split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
        const parts = l.split('|').map((s) => s.trim());
        const row = Object.fromEntries(extra.map((x, j) => [x, parts[j] || '']));
        if (k === 'episodes') row.number = i + 1;
        return row;
      });
      if (k === 'episodes') out.episodeCount = out[k].length;
    } else if (type === 'number') out[k] = Number(v) || 0;
    else if (type === 'date') out[k] = v ? new Date(v).toISOString() : null;
    else out[k] = v;
  }
  return out;
};

function Editor({ fields, doc, onSave, onCancel, title }) {
  const [form, setForm] = useState(() => toForm(doc, fields));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSave(fromForm(form, fields));
    setBusy(false);
  };
  return (
    <form className="editor form" onSubmit={submit} style={{ marginTop: 0 }}>
      <h3>{title}</h3>
      <div className="form-grid">
        {fields.map(([k, label, type, extra]) => {
          const wide = type === 'textarea' || type === 'lines';
          const id = `f-${k}`;
          return (
            <div className="field" key={k} style={wide ? { gridColumn: '1 / -1' } : undefined}>
              {type === 'check' ? (
                <label className="check" htmlFor={id}><input id={id} type="checkbox" checked={!!form[k]} onChange={(e) => set(k, e.target.checked)} /> {label}</label>
              ) : (
                <>
                  <label htmlFor={id}>{label}</label>
                  {type === 'textarea' || type === 'lines' ? (
                    <textarea id={id} value={form[k]} onChange={(e) => set(k, e.target.value)} rows={type === 'lines' ? 4 : 3} />
                  ) : type === 'select' ? (
                    <select id={id} value={form[k]} onChange={(e) => set(k, e.target.value)}>
                      {extra.map((o) => <option key={o} value={o}>{STATUS[o]?.label || TYPE_LABEL[o] || o}</option>)}
                    </select>
                  ) : type === 'colors' ? (
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      {[0, 1].map((i) => (
                        <input key={i} id={i === 0 ? id : undefined} aria-label={`${label} ${i + 1}`} type="color" value={form[k][i]} style={{ padding: '0.25rem', minHeight: '3rem' }}
                          onChange={(e) => set(k, i === 0 ? [e.target.value, form[k][1]] : [form[k][0], e.target.value])} />
                      ))}
                    </div>
                  ) : (
                    <input id={id} type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'} value={form[k]} onChange={(e) => set(k, e.target.value)} required={k === 'title'} />
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="row-actions">
        <button className="btn btn--bulb" disabled={busy}>Save</button>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Collection({ entity, fields, columns, label, extraActions }) {
  const { toast } = useApp();
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | doc
  const load = () => api.admin.list(entity).then(setRows).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [entity]);

  const save = async (body) => {
    try {
      if (editing === 'new') await api.admin.create(entity, body);
      else await api.admin.update(entity, editing.id, body);
      toast(`${label} saved.`, 'success');
      setEditing(null);
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const remove = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    await api.admin.remove(entity, doc.id);
    toast(`${label} deleted.`);
    load();
  };

  if (!rows) return <Loading />;
  return (
    <>
      {editing ? (
        <Editor key={editing.id || 'new'} fields={fields} doc={editing === 'new' ? null : editing} onSave={save} onCancel={() => setEditing(null)} title={editing === 'new' ? `New ${label.toLowerCase()}` : `Edit ${editing.title}`} />
      ) : (
        <button className="btn btn--bulb" style={{ marginBottom: '1.5rem' }} onClick={() => setEditing('new')}>Add {label.toLowerCase()}</button>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr>{columns.map(([, h]) => <th key={h}>{h}</th>)}<th>Actions</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {columns.map(([fn, h]) => <td key={h}>{fn(r)}</td>)}
                <td>
                  <div className="row-actions">
                    <button className="btn btn--sm" onClick={() => setEditing(r)}>Edit</button>
                    {extraActions?.(r, load)}
                    <button className="btn btn--sm btn--ghost" onClick={() => remove(r)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ConfirmRelease({ film, onDone }) {
  const { toast } = useApp();
  const [date, setDate] = useState('');
  const [open, setOpen] = useState(false);
  if (film.status === 'release_confirmed' || film.status === 'released') return null;
  if (!open) return <button className="btn btn--sm" onClick={() => setOpen(true)}>Set release date</button>;
  const go = async () => {
    if (!date) return;
    try {
      const r = await api.admin.confirmRelease(film.id, date);
      toast(`Release date set. ${r.awaitingBalance} reserved bookings can now pay the balance.`, 'success');
      setOpen(false);
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  return (
    <span className="row-actions">
      <input type="date" aria-label="Release date" value={date} onChange={(e) => setDate(e.target.value)} style={{ background: 'var(--velvet-deep)', color: 'var(--light)', border: '1px solid var(--light-faint)', borderRadius: 6, padding: '0.3rem 0.5rem' }} />
      <button className="btn btn--sm btn--bulb" onClick={go}>Confirm</button>
    </span>
  );
}

function Overview() {
  const [s, setS] = useState(null);
  useEffect(() => { api.admin.stats().then(setS); }, []);
  if (!s) return <Loading />;
  const rev = (p) => s.revenue.find((r) => r._id === p)?.total || 0;
  const total = s.revenue.reduce((a, r) => a + r.total, 0);
  return (
    <div className="stat-row">
      <div className="stat"><b>{inr(total)}</b><span>Collected in total</span></div>
      <div className="stat"><b>{s.reserved}</b><span>Bookings waiting for the balance</span></div>
      <div className="stat"><b>{s.confirmed}</b><span>Fully paid bookings ({s.confirmed * 12} tickets)</span></div>
      <div className="stat"><b>{inr(rev('reservation') + rev('balance') + rev('full'))}</b><span>From pre-bookings</span></div>
      <div className="stat"><b>{inr(rev('content'))}</b><span>From UCF Play ({s.purchases} unlocks)</span></div>
      <div className="stat"><b>{s.users}</b><span>Registered accounts</span></div>
    </div>
  );
}

function Bookings() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.admin.bookings().then(setRows); }, []);
  if (!rows) return <Loading />;
  if (!rows.length) return <div className="empty"><p>No paid bookings yet.</p></div>;
  const csv = () => {
    const lines = [['Reference', 'Film', 'Name', 'Email', 'Phone', 'City', 'Status', 'Paid', 'Tickets used'].join(',')].concat(
      rows.map((b) => [b.reference, b.film?.title, b.user?.name, b.user?.email, b.user?.phone || '', b.user?.city || '', b.status, b.amountPaid, `${b.tickets.filter((t) => t.redeemedAt).length}/${b.tickets.length}`].map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(','))
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = 'ucf-bookings.csv';
    a.click();
  };
  return (
    <>
      <button className="btn" style={{ marginBottom: '1.5rem' }} onClick={csv}>Download as CSV</button>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Reference</th><th>Film</th><th>Customer</th><th>Status</th><th>Paid</th><th>Tickets used</th></tr></thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td>{b.reference}</td><td>{b.film?.title}</td>
                <td>{b.user?.name}<br /><span className="muted">{b.user?.email}</span></td>
                <td>{b.status === 'confirmed' ? 'Fully paid' : 'Reserved'}</td><td>{inr(b.amountPaid)}</td>
                <td>{b.tickets.filter((t) => t.redeemedAt).length} of {b.tickets.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Redeem() {
  const [code, setCode] = useState('');
  const [theatre, setTheatre] = useState('');
  const [result, setResult] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await api.admin.redeem(code, theatre);
      setResult({ ok: true, text: `Admit one. ${r.holder}, ${r.film}. ${r.remaining} tickets left on this booking.` });
      setCode('');
    } catch (err) {
      setResult({ ok: false, text: err.message });
    }
  };
  return (
    <form className="form" onSubmit={submit} style={{ maxWidth: 520, marginTop: 0 }}>
      <p className="muted">Theatre staff type or scan the ticket code. Each code works once.</p>
      <div className="field"><label htmlFor="code">Ticket code</label><input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="UCF-XXXX-XXXX" required /></div>
      <div className="field"><label htmlFor="th">Theatre</label><input id="th" value={theatre} onChange={(e) => setTheatre(e.target.value)} placeholder="e.g. Crown Theatre, Kozhikode" /></div>
      <button className="btn btn--bulb">Admit ticket</button>
      {result && <p className={result.ok ? 'toast toast--success' : 'form-error'} role="status">{result.text}</p>}
    </form>
  );
}

const TABS = ['Overview', 'Films', 'UCF Play', 'Gallery', 'Bookings', 'Admit tickets'];

export default function AdminPage() {
  const { user, ready } = useApp();
  const [tab, setTab] = useState('Overview');
  if (!ready) return <div className="page-top wrap"><Loading /></div>;
  if (!user) return <Navigate to="/signin" state={{ from: '/admin' }} replace />;
  if (user.role !== 'admin') return <div className="page-top section wrap"><h1 className="page-title">Staff only</h1><p>This area is for Universal Cinema Factory staff.</p></div>;

  return (
    <div className="page-top section">
      <div className="wrap">
        <h1 className="page-title">Studio admin</h1>
        <div className="admin-tabs" role="tablist">
          {TABS.map((t) => <button key={t} role="tab" className="tab" aria-pressed={tab === t} aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        {tab === 'Overview' && <Overview />}
        {tab === 'Films' && (
          <Collection entity="films" label="Film" fields={FILM_FIELDS}
            columns={[[(r) => <strong>{r.title}</strong>, 'Title'], [(r) => STATUS[r.status]?.label, 'Stage'], [(r) => (r.releaseDate ? longDate(r.releaseDate) : 'Not set'), 'Release'], [(r) => (r.prebookOpen ? 'Open' : 'Closed'), 'Pre-booking']]}
            extraActions={(r, reload) => <ConfirmRelease film={r} onDone={reload} />} />
        )}
        {tab === 'UCF Play' && (
          <Collection entity="content" label="Title" fields={CONTENT_FIELDS}
            columns={[[(r) => <strong>{r.title}</strong>, 'Title'], [(r) => TYPE_LABEL[r.type], 'Type'], [(r) => r.duration, 'Length'], [(r) => (r.published ? 'Live' : 'Hidden'), 'Visibility']]} />
        )}
        {tab === 'Gallery' && (
          <Collection entity="gallery" label="Photo" fields={GALLERY_FIELDS}
            columns={[[(r) => <strong>{r.title}</strong>, 'Title'], [(r) => r.year, 'Year'], [(r) => r.category, 'Category']]} />
        )}
        {tab === 'Bookings' && <Bookings />}
        {tab === 'Admit tickets' && <Redeem />}
      </div>
    </div>
  );
}
