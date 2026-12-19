import { Link } from 'react-router-dom';
import { PageHeader } from '../../../shared/components/PageHeader';
import { pathFor } from '../../../shared/routing';
import { isAdminUser } from '../../../shared/auth';
import '../../../styles/pages/desktop-errors.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { languages } from '../../../content';
import { Icon } from '../../../shared/components/Icon';
import { BRANDS, MODULES, PLATFORMS, listIssues, validEventId } from './desktopErrors';
import { IssueDialog } from './IssueDialog';
import { useDesktopQuery } from './useDesktopQuery';

const EMPTY = { brand: '', module: '', version: '', platform: '', severity: '', status: '', eventId: '' };

function Filters({
  copy,
  applied,
  onApply
}) {
  const [draft, setDraft] = useState(EMPTY);
  const [invalid, setInvalid] = useState('');
  const changed = Object.keys(EMPTY).some((key) => draft[key] !== applied[key]);
  const choices = {
    brand: BRANDS,
    module: Object.fromEntries(MODULES.map((name) => [name, name])),
    platform: PLATFORMS,
    severity: copy.severities,
    status: copy.statuses
  };

  function edit(event) {
    const { name, value } = event.target;
    setDraft({ ...draft, [name]: value });
    if (name === invalid) setInvalid('');
  }

  function apply(event) {
    event.preventDefault();
    const eventId = draft.eventId.trim().toLowerCase();
    const version = draft.version.trim();
    if (eventId && !validEventId(eventId)) {
      setInvalid('eventId');
      event.currentTarget.querySelector('[name="eventId"]')?.focus();
      return;
    }
    if (version && !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version)) {
      setInvalid('version');
      event.currentTarget.querySelector('[name="version"]')?.focus();
      return;
    }
    const filters = { ...draft, eventId, version };
    setDraft(filters);
    onApply(filters);
  }

  function reset() {
    setDraft(EMPTY);
    setInvalid('');
    onApply(EMPTY);
  }

  return (
    <form
      className="monitor-filters content-card"
      aria-label={copy.filters}
      onSubmit={apply}
      autoComplete="off"
    >
      {Object.entries(choices).map(([key, options]) => (
        <label key={key}>
          {copy[key]}
          <select name={key} value={draft[key]} onChange={edit}>
            <option value="">{copy.all}</option>
            {Object.entries(options).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label>
        {copy.version}
        <input
          name="version"
          value={draft.version}
          onChange={edit}
          placeholder={copy.exactVersion}
          aria-invalid={invalid === 'version'}
          aria-describedby={invalid === 'version' ? 'filter-error' : undefined}
        />
      </label>
      <label className="monitor-search">
        {copy.eventId}
        <input
          name="eventId"
          value={draft.eventId}
          onChange={edit}
          spellCheck="false"
          autoCapitalize="none"
          placeholder={copy.eventHint}
          aria-invalid={invalid === 'eventId'}
          aria-describedby={invalid === 'eventId' ? 'filter-error' : undefined}
        />
      </label>
      <div className="monitor-actions">
        <button type="submit" className="button button-primary">
          {copy.apply}
        </button>
        <button type="button" className="button button-secondary" onClick={reset}>
          {copy.reset}
        </button>
      </div>
      {invalid ? (
        <p id="filter-error" role="alert">
          {invalid === 'version' ? copy.invalidVersion : copy.invalidId}
        </p>
      ) : (
        changed && <p role="status">{copy.pending}</p>
      )}
    </form>
  );
}

function Overview({ copy, data, lang }) {
  const days = [...data.trend].sort((a, b) => a.day.localeCompare(b.day)).slice(-7);
  const peak = Math.max(1, ...days.map((point) => point.events));
  return (
    <div className="monitor-overview content-card">
      <dl className="monitor-metrics">
        {Object.entries(copy.metrics).map(([key, label]) => (
          <div key={key} data-tone={key}>
            <dt>{label}</dt>
            <dd>{data.summary[key].toLocaleString(lang)}</dd>
          </div>
        ))}
      </dl>
      <figure className="monitor-trend">
        <figcaption>
          <strong>{copy.trend}</strong>
          <span>{copy.trendRange}</span>
        </figcaption>
        {days.length ? (
          <ol>
            {days.map(({ day, events }) => (
              <li key={day} title={day}>
                <strong>{events.toLocaleString(lang)}</strong>
                <span aria-hidden="true" style={{ '--bar': `${(events / peak) * 100}%` }} />
                <time dateTime={day}>
                  <span className="sr-only">{day.slice(0, 5)}</span>
                  {day.slice(5)}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p>{copy.noTrend}</p>
        )}
      </figure>
    </div>
  );
}

function IssueList({
  copy,
  lang,
  data,
  filtered,
  onSelect,
  onPage
}) {
  const { total, items, page, pageSize } = data;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <article className="monitor-list content-card">
      <header>
        <h2 aria-live="polite">
          {copy.issues} <span>({total.toLocaleString(lang)})</span>
        </h2>
        <p>{copy.scope}</p>
      </header>
      {items.length === 0 && (
        <p className="monitor-empty" role="status">
          {filtered ? copy.noMatch : copy.empty}
        </p>
      )}
      {items.map((item) => (
        <button
          type="button"
          className="monitor-row"
          key={item.id}
          aria-haspopup="dialog"
          onClick={() => onSelect(item.id)}
        >
          <span className="monitor-name">
            <strong>{item.code}</strong>
            <span>
              {BRANDS[item.brand]} · {item.module} / {item.action} · {item.errorType}
            </span>
          </span>
          <span className="monitor-tags">
            <span data-tone={item.severity}>{copy.severities[item.severity]}</span>
            <span data-tone={item.status}>{copy.statuses[item.status]}</span>
          </span>
          <span className="monitor-counts">
            <span>
              {copy.metrics.events} <b>{item.events.toLocaleString(lang)}</b>
            </span>
            <span>
              {copy.metrics.devices} <b>{item.devices.toLocaleString(lang)}</b>
            </span>
          </span>
          <span className="monitor-meta">
            <span>
              <span className="sr-only">{copy.latest}</span>
              {item.version} · {PLATFORMS[item.platform]}
            </span>
            <time dateTime={new Date(item.lastSeen).toISOString()}>
              <span className="sr-only">{copy.lastSeen}</span>
              {new Date(item.lastSeen).toLocaleString(lang)}
            </time>
          </span>
          <Icon type="arrow" />
        </button>
      ))}
      {pages > 1 && (
        <nav aria-label={copy.page}>
          <button
            className="button button-secondary"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            {copy.prev}
          </button>
          <span>
            {page} / {pages}
          </span>
          <button
            className="button button-secondary"
            disabled={page >= pages}
            onClick={() => onPage(page + 1)}
          >
            {copy.next}
          </button>
        </nav>
      )}
    </article>
  );
}

function Monitor({ lang, onDenied }) {
  const copy = languages[lang].desktopErrors;
  const [query, setQuery] = useState({ filters: EMPTY, page: 1 });
  const [selection, setSelection] = useState(null);
  const [savedIssue, setSavedIssue] = useState(null);
  const notice = savedIssue && `${copy.saved} · ${savedIssue.code} · ${copy.statuses[savedIssue.status]}`;
  const results = useRef(null);
  const { data, error } = useDesktopQuery(listIssues, query, onDenied);

  // A concurrent status change can remove the last page of a filtered result.
  useEffect(() => {
    if (!data) return;
    const last = Math.max(1, Math.ceil(data.total / data.pageSize));
    if (data.page > last) setQuery({ ...query, page: last });
    if (!data.total) setSelection(null);
  }, [data, query]);

  useEffect(() => {
    if (notice && !selection) results.current?.focus();
  }, [notice, selection]);

  function search(filters, page = 1) {
    setSelection(null);
    setSavedIssue(null);
    setQuery({ filters, page });
  }

  function move(page) {
    search(query.filters, page);
    results.current?.focus();
  }

  function saved(issue, status) {
    const excluded = query.filters.status && query.filters.status !== status;
    const leftPage = excluded && data?.items.length === 1 && query.page * data.pageSize >= data.total;
    if (excluded) setSelection(null);
    setQuery({ ...query, page: leftPage ? Math.max(1, query.page - 1) : query.page });
    setSavedIssue({ code: issue.code, status });
  }

  return (
    <>
      <div className="monitor-heading">
        <PageHeader
          reveal={false}
          eyebrow={languages[lang].admin.title}
          title={languages[lang].nav.desktopErrors}
          intro={copy.intro}
        />
        <button
          className="button button-secondary"
          onClick={() => search(query.filters, query.page)}
        >
          {copy.refresh}
        </button>
      </div>
      <Filters copy={copy} applied={query.filters} onApply={search} />
      <section ref={results} className="monitor-results" tabIndex={-1} aria-label={copy.issues}>
        {notice && !selection && (
          <p className="monitor-notice" role="status">
            {notice}
          </p>
        )}
        {error ? (
          <div className="monitor-message content-card" role="alert">
            {error.code === 'https_required' ? copy.httpsRequired : error.status === 400 ? copy.invalid : copy.failed}
            <button
              className="button button-secondary"
              onClick={() => setQuery({ ...query })}
            >
              {copy.retry}
            </button>
          </div>
        ) : !data ? (
          <p className="monitor-empty" role="status">
            {copy.loading}
          </p>
        ) : (
          <>
            <Overview copy={copy} data={data} lang={lang} />
            <IssueList
              copy={copy}
              data={data}
              lang={lang}
              filtered={Object.values(query.filters).some(Boolean)}
              onSelect={(id) => {
                setSavedIssue(null);
                setSelection({ id, filters: query.filters });
              }}
              onPage={move}
            />
          </>
        )}
      </section>
      {selection && (
        <IssueDialog
          key={selection.id}
          lang={lang}
          selection={selection}
          notice={notice}
          onClose={() => setSelection(null)}
          onDenied={onDenied}
          onSaved={saved}
        />
      )}
    </>
  );
}

export default function DesktopErrorsPage({ auth, lang }) {
  const copy = languages[lang];
  const { user, setUser, recheck } = auth;
  const [denied, setDenied] = useState(null);
  const secure = window.location.protocol === 'https:';
  const onDenied = useCallback((status) => {
    setDenied({ user, status });
    if (status === 401) setUser(null);
  }, [user, setUser]);

  useEffect(() => {
    if (!secure || !recheck) return;
    const restore = (event) => {
      if (event.persisted) recheck();
    };
    window.addEventListener('focus', recheck);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('focus', recheck);
      window.removeEventListener('pageshow', restore);
    };
  }, [secure, recheck]);

  if (!secure) return <p role="alert">{copy.desktopErrors.httpsRequired}</p>;
  if (auth.loading) return <p role="status">{copy.login.checking}</p>;
  const rejected = denied && (denied.user === user || !user);
  if (rejected || !isAdminUser(user) || user.enabled !== true || !Number.isSafeInteger(user.id) || user.id <= 0) {
    const forbidden = rejected ? denied.status === 403 : Boolean(user);
    return (
      <section className="page-section admin-page" role="alert">
        <PageHeader
          reveal={false}
          eyebrow={copy.nav.desktopErrors}
          title={forbidden ? copy.admin.noPermissionTitle : copy.admin.loginRequiredTitle}
          intro={forbidden ? copy.admin.noPermissionBody : rejected ? copy.updates.errors.unauthorized : copy.admin.loginRequiredBody}
        />
        <Link className="button button-primary" to={pathFor(lang, 'adminLogin')}>
          {copy.admin.loginCta}
          <Icon type="arrow" />
        </Link>
      </section>
    );
  }

  return (
    <section className="page-section error-monitor">
      <Link className="monitor-back" to={pathFor(lang, 'admin')}>
        <Icon type="arrow" />
        {copy.admin.title}
      </Link>
      <Monitor key={user.id} lang={lang} onDenied={onDenied} />
    </section>
  );
}
