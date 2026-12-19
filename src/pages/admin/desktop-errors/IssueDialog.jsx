import { useLayoutEffect, useRef, useState } from 'react';
import { languages } from '../../../content';
import { Icon } from '../../../shared/components/Icon';
import { accessDenied, BRANDS, EDITABLE_STATUSES, PLATFORMS, changeStatus, hasSource, readIssue } from './desktopErrors';
import { useDesktopQuery } from './useDesktopQuery';

function Stack({ copy, frames }) {
  if (!frames.length) return <p>{copy.noFrames}</p>;
  return (
    <ol className="monitor-stack">
      {frames.map((frame, index) => {
        const mapped = hasSource(frame);
        return (
          <li key={index}>
            <div>
              <span data-tone={mapped ? 'resolved' : 'warning'}>{mapped ? copy.mapped : copy.unmapped}</span>
              {mapped && (
                <code>
                  {frame.sourceFile}:{frame.sourceLine}:{frame.sourceColumn}
                </code>
              )}
            </div>
            <span>
              {copy.bundle}{' '}
              <code>
                {frame.file}:{frame.line}:{frame.column}
              </code>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Events({
  lang,
  events,
  eventId
}) {
  const copy = languages[lang].desktopErrors;
  const [selected, setSelected] = useState(eventId || events[0]?.eventId);
  const event = events.find((item) => item.eventId === selected);
  if (!event) return <p>{copy.noEvents}</p>;
  return (
    <section className="monitor-events">
      <h3>{copy.event}</h3>
      <label>
        {copy.recent}
        <select name="event" value={selected} onChange={(e) => setSelected(e.target.value)}>
          {events.map((item) => (
            <option key={item.eventId} value={item.eventId}>
              {new Date(item.occurredAt).toLocaleString(lang)} · {item.version} · {item.eventId}
            </option>
          ))}
        </select>
      </label>
      <dl className="monitor-info">
        <div className="monitor-wide">
          <dt>{copy.eventId}</dt>
          <dd>
            <code>{event.eventId}</code>
          </dd>
        </div>
        <div className="monitor-wide">
          <dt>{copy.occurred}</dt>
          <dd>{new Date(event.occurredAt).toLocaleString(lang)}</dd>
        </div>
        <div>
          <dt>{copy.severity}</dt>
          <dd data-tone={event.severity}>{copy.severities[event.severity]}</dd>
        </div>
        <div>
          <dt>{copy.process}</dt>
          <dd>{event.process}</dd>
        </div>
        <div>
          <dt>{copy.platform}</dt>
          <dd>
            {PLATFORMS[event.platform]} · {event.arch}
          </dd>
        </div>
        <div>
          <dt>{copy.version}</dt>
          <dd>
            {BRANDS[event.brand]} {event.version}
          </dd>
        </div>
        <div className="monitor-wide">
          <dt>{copy.build}</dt>
          <dd>
            <code>{event.buildId}</code>
          </dd>
        </div>
        {event.webclientBuildId && (
          <div className="monitor-wide">
            <dt>{copy.webBuild}</dt>
            <dd>
              <code>{event.webclientBuildId}</code>
            </dd>
          </div>
        )}
      </dl>
      <h3>{copy.stack}</h3>
      <Stack copy={copy} frames={event.frames} />
      <h3>{copy.trail}</h3>
      {event.breadcrumbs.length ? (
        <ol className="monitor-trail">
          {event.breadcrumbs.map((step, index) => (
            <li key={index}>
              <code>{step}</code>
            </li>
          ))}
        </ol>
      ) : (
        <p>{copy.noTrail}</p>
      )}
    </section>
  );
}

function Issue({
  issue,
  lang,
  filtered,
  onSave,
  saving,
  error
}) {
  const copy = languages[lang].desktopErrors;
  const [status, setStatus] = useState(issue.status);
  return (
    <>
      <div className="monitor-tags">
        <span data-tone={issue.severity}>{copy.severities[issue.severity]}</span>
        <span data-tone={issue.status}>{copy.statuses[issue.status]}</span>
      </div>
      <h3 className="monitor-code">{issue.code}</h3>
      <p>
        {issue.errorType} · {BRANDS[issue.brand]} · {issue.module} / {issue.action}
      </p>
      {issue.status === 'regressed' && <p data-tone="regressed">{copy.regression}</p>}
      <h4>{filtered ? copy.filteredTotals : copy.issueTotals}</h4>
      <dl className="monitor-info">
        <div>
          <dt>{copy.metrics.events}</dt>
          <dd>{issue.events.toLocaleString(lang)}</dd>
        </div>
        <div>
          <dt>{copy.metrics.devices}</dt>
          <dd>{issue.devices.toLocaleString(lang)}</dd>
        </div>
        <div>
          <dt>{copy.firstSeen}</dt>
          <dd>{new Date(issue.firstSeen).toLocaleString(lang)}</dd>
        </div>
        <div>
          <dt>{copy.lastSeen}</dt>
          <dd>{new Date(issue.lastSeen).toLocaleString(lang)}</dd>
        </div>
      </dl>
      <p>{copy.statusScope}</p>
      <form
        className="monitor-edit"
        onSubmit={(e) => {
          e.preventDefault();
          if (status !== 'regressed') onSave(status);
        }}
      >
        <label>
          {copy.change}
          <select name="status" value={status} disabled={saving} onChange={(e) => setStatus(e.target.value)}>
            {issue.status === 'regressed' && (
              <option value="regressed" disabled>
                {copy.statuses.regressed}
              </option>
            )}
            {EDITABLE_STATUSES.map((key) => (
              <option key={key} value={key}>
                {copy.statuses[key]}
              </option>
            ))}
          </select>
        </label>
        <button
          className="button button-primary"
          type="submit"
          disabled={saving || status === issue.status}
        >
          {saving ? copy.saving : copy.save}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function IssueDialog({
  lang,
  selection,
  notice,
  onClose,
  onDenied,
  onSaved
}) {
  const copy = languages[lang].desktopErrors;
  const dialog = useRef(null);
  const write = useRef(null);
  const [query, setQuery] = useState(selection);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const filtered = Object.values(query.filters).some(Boolean);
  const { data, error } = useDesktopQuery(readIssue, query, onDenied);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    return () => {
      write.current?.abort();
      node.close();
    };
  }, []);

  async function save(status) {
    if (!data || write.current || status === data.issue.status) return;
    const controller = new AbortController();
    write.current = controller;
    setSaving(true);
    setSaveError('');
    try {
      await changeStatus(query.id, status, controller.signal);
      if (!controller.signal.aborted) {
        onSaved(data.issue, status);
        setQuery({ ...query });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (accessDenied(err)) onDenied(err.status);
      else if (err.code === 'https_required') setSaveError(copy.httpsRequired);
      else if (err.code === 'csrf_failed') setSaveError(languages[lang].updates.errors.csrf_failed);
      else setSaveError(err.status === 404 ? copy.notFound : copy.saveFailed);
    } finally {
      write.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <dialog
      className="monitor-dialog"
      ref={dialog}
      aria-labelledby="issue-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <header>
        <h2 id="issue-heading">{copy.detail}</h2>
        <button
          type="button"
          className="button button-secondary"
          aria-label={copy.close}
          onClick={onClose}
          disabled={saving}
        >
          <Icon type="close" />
        </button>
      </header>
      <div className="monitor-body">
        {notice && <p className="monitor-notice" role="status">{notice}</p>}
        {Object.values(selection.filters).some(Boolean) && (
          <button
            className="button button-secondary"
            disabled={saving}
            onClick={() => {
              setSaveError('');
              setQuery(filtered ? { id: selection.id, filters: {} } : { ...selection });
            }}
          >
            {filtered ? copy.allHistory : copy.filteredHistory}
          </button>
        )}
        {error ? (
          <div className="monitor-message" role="alert">
            {error.status === 404 ? copy.notFound : error.code === 'https_required' ? copy.httpsRequired : copy.failed}
            <button
              className="button button-secondary"
              onClick={() => setQuery({ ...query })}
            >
              {copy.retry}
            </button>
          </div>
        ) : !data ? (
          <p role="status">{copy.loading}</p>
        ) : (
          <>
            <Issue filtered={filtered} issue={data.issue} lang={lang} onSave={save} saving={saving} error={saveError} />
            <Events lang={lang} events={data.events} eventId={query.filters.eventId} />
          </>
        )}
      </div>
    </dialog>
  );
}
