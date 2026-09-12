import { useEffect, useRef, useState } from 'react';
import { languages } from '../../content';
import { apiBase, apiRequest } from '../../shared/api';
import '../../styles/pages/update-feeds.css';

function template(channel = 'stable') {
  return { schemaVersion: 1, productId: '', channel, version: '', publishedAt: new Date().toISOString(), releaseNotes: { 'zh-CN': [], 'en-US': [] }, artifacts: { 'darwin-arm64': { url: '', size: 0, sha256: '' } } };
}
const format = (value) => JSON.stringify(value, null, 2);
const publicPath = (name) => `${apiBase}/updates/${encodeURIComponent(name)}`;

export function UpdateFeedsPanel({ lang }) {
  const copy = languages[lang].updates;
  const [items, setItems] = useState([]);
  const [editor, setEditor] = useState(null);
  const [history, setHistory] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const generation = useRef(0);
  const errorText = (err) => copy.errors[err.code] || copy.errors.request_failed;

  useEffect(() => {
    let live = true;
    apiRequest('/admin/updates').then((data) => { if (live) setItems(data.items); }).catch((err) => { if (live) setError(errorText(err)); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; generation.current++; };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  const canLeave = () => !dirty || window.confirm(copy.discard);
  function edit(patch) { setEditor((current) => ({ ...current, ...patch })); setDirty(true); setNotice(''); }
  async function reloadList() { const data = await apiRequest('/admin/updates'); setItems(data.items); }
  async function select(name) {
    if (!canLeave() || busy) return;
    const request = ++generation.current;
    setBusy(true); setError(''); setNotice('');
    try {
      const [item, versions] = await Promise.all([apiRequest(`/admin/updates/${encodeURIComponent(name)}`), apiRequest(`/admin/updates/${encodeURIComponent(name)}/history`)]);
      if (generation.current !== request) return;
      setEditor({ ...item, existing: true, json: format(item.manifest) }); setHistory(versions.items); setDirty(false);
    } catch (err) { if (generation.current === request) setError(errorText(err)); }
    finally { if (generation.current === request) setBusy(false); }
  }
  function create() {
    if (!canLeave() || busy) return;
    generation.current++; setEditor({ name: '', description: '', enabled: false, revision: 0, json: format(template()) }); setHistory([]); setDirty(false); setError(''); setNotice('');
  }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    let manifest;
    try { manifest = JSON.parse(editor.json); } catch { setError(copy.errors.invalid_json); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await apiRequest(`/admin/updates/${encodeURIComponent(editor.name)}`, { method: 'PUT', csrf: true, body: JSON.stringify({ description: editor.description, enabled: editor.enabled, revision: editor.revision, etag: editor.etag, manifest }) });
      setEditor({ ...result, existing: true, json: format(result.manifest) }); setDirty(false); setNotice(result.enabled ? copy.savedLive : copy.savedDisabled);
      const versions = await apiRequest(`/admin/updates/${encodeURIComponent(result.name)}/history`); setHistory(versions.items);
      await reloadList();
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  }
  function restore(version) {
    if (!canLeave()) return;
    // Keep the latest revision as the compare-and-swap base, then save as a new revision.
    edit({ description: version.description, enabled: version.enabled, json: format(version.manifest) });
    setNotice(copy.restored);
  }
  return <article className="content-card updates-panel" aria-labelledby="updates-title">
    <div className="profile-section-top updates-top"><div><h2 id="updates-title">{copy.title}</h2><p>{copy.intro}</p></div><button className="button button-primary" disabled={busy || loading} onClick={create}>{copy.add}</button></div>
    {error ? <div className="updates-feedback" role="alert">{error}<button className="button button-secondary" disabled={busy} onClick={async () => { setError(''); try { await reloadList(); } catch (err) { setError(errorText(err)); } }}>{copy.refreshList}</button></div> : null}
    {notice ? <p className="updates-notice" role="status">{notice}</p> : null}
    <div className="updates-layout">
      <div className="updates-list" aria-label={copy.list}>
        {loading ? <p>{copy.loading}</p> : !items.length ? <p className="updates-empty">{copy.empty}</p> : items.map((item) => <button key={item.name} disabled={busy} className={`updates-list-item${editor?.name === item.name && editor?.existing ? ' is-selected' : ''}`} onClick={() => select(item.name)} aria-pressed={editor?.name === item.name && editor?.existing}>
          <strong>{item.name}</strong><span>{item.description || copy.noDescription}</span><small>{item.enabled ? copy.enabled : copy.disabled} · r{item.revision}</small>
        </button>)}
      </div>
      {editor ? <form className="updates-editor" onSubmit={save} aria-label={copy.editor}>
        <fieldset disabled={busy}>
          <label>{copy.name}<input required pattern="[a-z0-9][a-z0-9-]{0,79}\.json" maxLength={85} readOnly={editor.existing} value={editor.name} placeholder="desktop-beta.json" onChange={(event) => edit({ name: event.target.value })} /></label>
          <small>{copy.nameHint}</small>
          {editor.name && /^[a-z0-9][a-z0-9-]{0,79}\.json$/.test(editor.name) ? <div className="updates-url"><span>{copy.publicURL}</span><a href={publicPath(editor.name)} target="_blank" rel="noreferrer">{publicPath(editor.name)}</a></div> : null}
          <label>{copy.description}<input maxLength={500} value={editor.description} onChange={(event) => edit({ description: event.target.value })} /></label>
          <label className="updates-toggle"><input type="checkbox" checked={editor.enabled} onChange={(event) => edit({ enabled: event.target.checked })} />{copy.enable}</label>
          <p className="updates-hint">{editor.enabled ? copy.liveHint : copy.disabledHint}</p>
          <div className="updates-json-tools"><label htmlFor="update-manifest">{copy.manifest}</label><button type="button" className="button button-secondary" onClick={() => { try { edit({ json: format(JSON.parse(editor.json)) }); } catch { setError(copy.errors.invalid_json); } }}>{copy.format}</button></div>
          <textarea id="update-manifest" required spellCheck="false" rows={20} value={editor.json} onChange={(event) => edit({ json: event.target.value })} aria-describedby="update-manifest-hint" />
          <p id="update-manifest-hint" className="updates-hint">{copy.manifestHint}</p>
          <div className="updates-buttons"><button type="submit" className="button button-primary" disabled={!dirty}>{busy ? copy.saving : editor.enabled ? copy.saveLive : copy.save}</button>{editor.existing ? <button type="button" className="button button-secondary" onClick={() => select(editor.name)}>{copy.reload}</button> : null}</div>
        </fieldset>
        {history.length ? <details className="updates-history"><summary>{copy.history}</summary><ol>{history.map((version) => <li key={version.revision}><div><strong>r{version.revision} · {version.manifest.version}</strong><span>{version.manifest.channel} · {version.enabled ? copy.enabled : copy.disabled}</span><time dateTime={version.updatedAt}>{new Date(version.updatedAt).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')}</time><small>{copy.actor} {version.updatedBy}</small></div><button type="button" className="button button-secondary" disabled={busy} onClick={() => restore(version)}>{copy.loadHistory}</button></li>)}</ol></details> : null}
      </form> : <p className="updates-empty">{copy.select}</p>}
    </div>
  </article>;
}
