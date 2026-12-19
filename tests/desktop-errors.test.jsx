import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { act } from 'react';

const dom = new JSDOM('<div id="app"></div>', { url: 'https://site.invalid/' });
const { window } = dom;
Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
// jsdom has no native modal top layer. Test the mounted content and cancel handler.
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const { createRoot } = require('react-dom/client');
const { MemoryRouter } = require('react-router-dom');
const { default: App } = require('../src/app/App');
const { routeMap, languages } = require('../src/content');
const { getPageElement, routeOrder } = require('../src/app/routes');
const { changeStatus } = require('../src/pages/admin/desktop-errors/desktopErrors');

window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
window.scrollTo = () => {};
const future = { v7_startTransition: true, v7_relativeSplatPath: true };
const renderApp = (lang, page = 'desktopErrors') =>
  act(async () => {
    root.render(
      <MemoryRouter key={lang} future={future} initialEntries={[routeMap[lang][page]]}>
        <App />
      </MemoryRouter>
    );
  });

const base = '/api/admin/desktop-errors';
const admin = { user: { id: 1, role: 'admin', enabled: true } };
const issue = {
  id: 'a'.repeat(32),
  brand: 'zenmind',
  module: 'updates',
  action: 'verify-package',
  code: 'UPDATE_CHECKSUM_MISMATCH',
  errorType: 'Error',
  severity: 'fatal',
  status: 'regressed',
  version: '0.5.83',
  platform: 'win32',
  firstSeen: 1797060720000,
  lastSeen: 1797060725000,
  events: 23,
  devices: 13
};
const summary = { events: 37, devices: 17, issues: 2, fatal: 29 };
const list = {
  items: [issue, { ...issue, id: 'b'.repeat(32), code: 'PROCESS_CRASHED', status: 'open' }],
  total: 2,
  page: 1,
  pageSize: 20,
  summary,
  trend: [
    { day: '2026-12-12', events: 28 },
    { day: '2026-12-10', events: 9 }
  ]
};
const empty = {
  ...list,
  items: [],
  total: 0,
  trend: [],
  summary: { events: 0, devices: 0, issues: 0, fatal: 0 }
};
const report = {
  schemaVersion: 1,
  eventId: '00000000000000000000000000000001',
  occurredAt: issue.lastSeen,
  brand: issue.brand,
  module: issue.module,
  action: issue.action,
  code: issue.code,
  version: issue.version,
  errorType: issue.errorType,
  severity: 'error',
  process: 'main',
  arch: 'x64',
  platform: 'win32',
  buildId: '11111111-2222-4333-8444-555555555555',
  breadcrumbs: ['check-update', 'download', 'verify-package'],
  frames: [
    {
      file: 'dist-electron/main/index.js',
      line: 1,
      column: 238,
      sourceFile: 'src/updates.ts',
      sourceLine: 42,
      sourceColumn: 17
    },
    { file: 'dist-electron/main/index.js', line: 2, column: 102, sourceFile: 'incomplete.ts', sourceLine: 1 }
  ]
};
const earlier = {
  ...report,
  eventId: 'd'.repeat(32),
  occurredAt: issue.firstSeen,
  frames: [],
  breadcrumbs: [],
  process: 'webclient',
  webclientBuildId: '22222222-2222-4333-8444-555555555555'
};
const detail = { issue, events: [report, earlier] };

let root, requests, queue;
const get = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const text = (selector = '#app') => get(selector).textContent;
const click = (selector) => act(async () => get(selector).click());
const respond = (body, status = 200) => Response.json(body, { status });
const fail = (status, code) => respond({ error: { code, message: 'PRIVATE_MESSAGE' } }, status);
const enqueue = (...bodies) => queue.push(...bodies.map((body) => respond(body)));
function enqueueRefresh(updated) {
  const response = (path) => respond(path === base ? { ...list, items: [updated] } : { ...detail, issue: updated });
  queue.push(response, response);
}

const render = (auth = admin, lang = 'zh') =>
  act(async () => {
    root.render(
      <MemoryRouter future={future}>
        {getPageElement({ auth: { setUser: () => {}, ...auth }, lang, pageKey: 'desktopErrors' })}
      </MemoryRouter>
    );
  });

async function edit(selector, value) {
  await act(async () => {
    const field = get(selector);
    const { set } = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value');
    set.call(field, value);
    field.dispatchEvent(new window.Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

beforeEach(() => {
  root = createRoot(get('#app'));
  requests = [];
  queue = [];
  globalThis.fetch = async (url, options) => {
    const request = new Request(new URL(url, window.location.href), options);
    const { pathname, search, origin } = new URL(request.url);
    assert.equal(origin, window.location.origin);

    const { method, credentials, mode, cache, signal } = request;
    const headers = { 'X-CSRF-Token': request.headers.get('X-CSRF-Token') };
    const body = method === 'PUT' ? await request.text() : undefined;
    requests.push({ url: pathname + search, method, credentials, mode, cache, redirect: request.redirect, signal, headers, body });
    const next = queue.shift();
    return typeof next === 'function' ? next(pathname) : next ?? fail(500, 'unexpected_request');
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  assert.equal(queue.length, 0);
  assert.ok(requests.every(({ url, credentials }) => url.startsWith('/api/') && credentials === 'include'));
  for (const request of requests.filter((item) => item.url.startsWith(base))) {
    assert.equal(request.mode, 'same-origin');
    assert.equal(request.cache, 'no-store');
    assert.equal(request.redirect, 'error');
  }
});

test('session checks and non-admin roles cannot request monitoring data', async () => {
  await render({ ...admin, loading: true });
  assert.equal(get('form'), null);
  await render({ user: null });
  assert.equal(get('a').getAttribute('href'), '/admin/login');
  await render({ user: { role: 'admin', enabled: true } });
  await render({ user: { role: 'admin', id: 1 } });
  await render({ user: { role: 'member', id: 1, enabled: true } }, 'en');
  assert.match(text(), /does not have administrator access/);
  assert.equal(requests.length, 0);
});

test('both monitor routes use the official session, link to admin and switch languages without feed requests', async () => {
  for (const lang of ['zh', 'en']) {
    assert.ok(routeOrder.includes('desktopErrors'));
    assert.equal(routeMap[lang].desktopErrors, (lang === 'zh' ? '' : '/en') + '/admin/desktop-errors');
    enqueue(admin, list);
    await renderApp(lang);
    assert.equal(get('.monitor-back').getAttribute('href'), routeMap[lang].admin);
    assert.equal(get('header .language-switch').getAttribute('href'), routeMap[lang === 'zh' ? 'en' : 'zh'].desktopErrors);
    assert.ok(get('.monitor-row'));
  }
  assert.deepEqual(
    requests.map((r) => r.url),
    Array(2)
      .fill(['/api/auth/me', base + '?page=1&pageSize=20'])
      .flat()
  );
});

test('disabled or malformed session cannot read reports, focus rechecks login and revocation', async () => {
  enqueue({ user: { ...admin.user, enabled: false } }, admin, list);
  await renderApp('zh');
  assert.equal(requests.length, 1);
  assert.equal(get('form'), null);
  assert.match(text('[role=alert]'), /没有管理员权限/);
  await act(async () => window.dispatchEvent(new window.Event('focus')));
  assert.ok(get('.monitor-row'));
  queue.push(fail(401, 'unauthorized'));
  await act(async () => window.dispatchEvent(new window.Event('focus')));
  assert.equal(get('.monitor-row'), null);
  assert.equal(get('form'), null);
  assert.match(text(), /需要管理员登录/);
});

test('English overview uses filtered totals, UTC dates, relative bars and regression status', async () => {
  enqueue(list);
  await render({ user: { id: 2, role: 'administrator', enabled: true } }, 'en');
  assert.match(text('h1'), /Desktop error monitoring/);
  assert.deepEqual(
    all('.monitor-metrics dd').map((node) => node.textContent),
    ['37', '17', '2', '29']
  );
  assert.deepEqual(
    all('.monitor-trend time').map((node) => node.dateTime),
    ['2026-12-10', '2026-12-12']
  );
  assert.equal(get('.monitor-trend li:last-child > span').style.getPropertyValue('--bar'), '100%');
  assert.match(text('.monitor-row'), /Regressed.*Affected devices 13/);
  assert.equal(requests[0].url, base + '?page=1&pageSize=20');
  assert.equal(requests[0].cache, 'no-store');
  assert.equal(requests.length, 1);
});

test('all filters are sent together, exact event takes precedence over latest', async () => {
  enqueue(list, list, detail);
  await render();
  const filters = {
    brand: 'zenmind',
    module: 'updates',
    version: '0.5.83',
    platform: 'win32',
    severity: 'fatal',
    status: 'regressed',
    eventId: earlier.eventId
  };
  for (const [key, value] of Object.entries(filters)) {
    await edit(`[name="${key}"]`, key === 'eventId' ? ' ' + value.toUpperCase() + ' ' : value);
  }
  assert.match(text(), /筛选条件已更改/);
  await click('.monitor-actions [type="submit"]');
  const params = new URL(requests[1].url, window.location.href).searchParams;
  assert.deepEqual(Object.fromEntries(params), { ...filters, page: '1', pageSize: '20' });
  await click('.monitor-row');
  const url = new URL(requests[2].url, window.location.href);
  assert.equal(url.pathname, base + '/' + issue.id);
  assert.deepEqual(Object.fromEntries(url.searchParams), filters);
  assert.match(text('dialog'), /符合当前筛选条件.*影响整个问题/);
  assert.equal(get('[name="event"]').value, earlier.eventId);
  assert.match(text('.monitor-events'), /内嵌前端构建编号.*未上报调用栈.*未记录操作轨迹/);
});

test('invalid event IDs stay local, empty results and reset are distinct', async () => {
  enqueue(empty, empty, empty);
  await render();
  assert.match(text(), /还没有收到/);
  await edit('[name="eventId"]', 'bad?id=1');
  await click('.monitor-actions [type="submit"]');
  assert.equal(requests.length, 1);
  assert.match(text('[role="alert"]'), /32 位/);
  await edit('[name="eventId"]', report.eventId);
  await click('.monitor-actions [type="submit"]');
  assert.match(text(), /没有符合条件/);
  await click('.monitor-actions [type="button"]');
  assert.equal(requests[2].url, requests[0].url);
  assert.equal(get('[name="eventId"]').value, '');
  assert.match(text(), /暂无趋势数据/);
});

test('paging retains applied filters and a new search resets the page', async () => {
  const first = { ...list, total: 21 };
  enqueue(first, first, { ...first, page: 2 }, first);
  await render();
  await edit('[name="module"]', 'updates');
  await click('.monitor-actions [type="submit"]');
  assert.ok(get('.monitor-list nav button').disabled);
  await click('.monitor-list nav button:last-child');
  assert.equal(requests[2].url, base + '?page=2&pageSize=20&module=updates');
  assert.ok(get('.monitor-list nav button:last-child').disabled);
  await edit('[name="module"]', 'shell');
  await click('.monitor-actions [type="submit"]');
  assert.equal(requests[3].url, base + '?page=1&pageSize=20&module=shell');
});

test('server errors and malformed successes are retryable without fabricated totals', async () => {
  queue.push(fail(503, 'desktop_errors_unavailable'));
  enqueue({ ...list, summary: {} }, list);
  await render();
  for (let i = 0; i < 2; i++) {
    assert.match(text('[role="alert"]'), /无法加载/);
    assert.equal(get('.monitor-metrics'), null);
    assert.doesNotMatch(text(), /PRIVATE_MESSAGE/);
    await click('[role="alert"] button');
  }
  assert.equal(all('.monitor-row').length, 2);
});

test('late search response cannot overwrite a newer result even if transport ignores abort', async () => {
  const slow = Promise.withResolvers();
  queue.push(slow.promise);
  enqueue(empty);
  await render();
  await edit('[name="platform"]', 'darwin');
  await click('.monitor-actions [type="submit"]');
  assert.ok(requests[0].signal.aborted);
  await act(async () => slow.resolve(respond(list)));
  assert.equal(get('.monitor-row'), null);
  assert.match(text(), /没有符合条件/);
});

test('closing and switching issues discards old detail, including stale failures', async () => {
  const slow = Promise.withResolvers();
  enqueue(list);
  queue.push(slow.promise);
  enqueue({ ...detail, issue: list.items[1] });
  await render();
  await click('.monitor-row');
  await act(async () => {
    get('dialog').dispatchEvent(new window.Event('cancel', { cancelable: true }));
  });
  assert.ok(requests[1].signal.aborted);
  await act(async () => all('.monitor-row')[1].click());
  await act(async () => slow.resolve(fail(403, 'forbidden')));
  assert.equal(text('.monitor-code'), list.items[1].code);
});

test('exact event lookup retries missing results instead of showing unrelated events', async () => {
  enqueue(empty, list, { issue, events: [report] });
  queue.push(fail(404, 'desktop_error_not_found'));
  enqueue({ issue, events: [earlier] });
  await render();
  await edit('[name="eventId"]', earlier.eventId);
  await click('.monitor-actions [type="submit"]');
  await click('.monitor-row');
  for (let i = 0; i < 2; i++) {
    assert.match(text('dialog'), /未找到/);
    assert.equal(get('.monitor-events'), null);
    await click('dialog [role="alert"] button');
  }
  assert.equal(get('[name="event"]').value, earlier.eventId);
  assert.equal(requests[2].url, requests[4].url);
});

test('shows mapped and original positions, ordered actions and no device identifiers or raw source', async () => {
  const deviceId = 'e'.repeat(32);
  const unsafe = { ...report, deviceId, source: 'PRIVATE_SOURCE', breadcrumbs: [...report.breadcrumbs, '<img src=x>'] };
  enqueue(list, { issue, events: [unsafe, earlier] });
  await render(admin, 'en');
  await click('.monitor-row');
  assert.match(text('dialog'), /New events were reported/);
  assert.match(text('dialog'), /All reports for this issue.*Events23.*Affected devices13/);
  assert.match(text('.monitor-stack li'), /Mapped.*src\/updates.ts:42:17.*dist-electron\/main\/index.js:1:238/);
  assert.match(text('.monitor-stack li:last-child'), /Unmapped.*index.js:2:102/);
  assert.deepEqual(
    all('.monitor-trail code').map((node) => node.textContent),
    unsafe.breadcrumbs
  );
  assert.equal(get('dialog img'), null);
  assert.doesNotMatch(get('dialog').outerHTML, /incomplete\.ts|PRIVATE_SOURCE|eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee/);
  await edit('[name="event"]', earlier.eventId);
  assert.match(text('.monitor-events'), /Web client build ID.*No stack trace.*No actions/);
  assert.equal(get('.monitor-stack'), null);
});

test('only editable statuses use PUT with a fresh CSRF token, then reload with filters intact', async () => {
  const put = Promise.withResolvers();
  enqueue(list, list, detail, { csrfToken: 'synthetic-csrf' });
  queue.push(put.promise);
  const updated = { ...issue, status: 'investigating' };
  enqueueRefresh(updated);
  await render();
  await edit('[name="module"]', 'updates');
  await click('.monitor-actions [type="submit"]');
  await click('.monitor-row');
  assert.deepEqual(
    all('dialog option:not(:disabled)')
      .filter((node) => node.parentElement.name === 'status')
      .map((node) => node.value),
    ['open', 'investigating', 'resolved']
  );
  assert.ok(get('.monitor-edit button').disabled);
  await assert.rejects(changeStatus(issue.id, 'regressed', new AbortController().signal));
  await edit('dialog [name="status"]', 'investigating');
  await click('.monitor-edit button');
  assert.ok(get('.monitor-edit button').disabled);
  assert.ok(get('dialog header button').disabled);
  assert.equal(requests[3].url, '/api/auth/csrf');
  assert.equal(requests[4].url, base + '/' + issue.id);
  assert.equal(requests[4].method, 'PUT');
  assert.equal(requests[4].headers['X-CSRF-Token'], 'synthetic-csrf');
  assert.deepEqual(JSON.parse(requests[4].body), { status: 'investigating' });
  await act(async () => put.resolve(respond({ status: 'investigating' })));
  assert.deepEqual(requests.slice(5).map((request) => request.url).sort(), [requests[1].url, requests[2].url].sort());
  assert.match(text('.monitor-notice'), /已更新问题状态.*排查中/);
  assert.match(text('.monitor-row'), /排查中/);
  assert.equal(get('dialog [name="status"]').value, 'investigating');
});

test('failed and inconsistent writes do not change the displayed status, retries recheck CSRF', async () => {
  enqueue(list, detail, { csrfToken: 'first' });
  queue.push(fail(403, 'csrf_failed'));
  const resolved = { ...issue, status: 'resolved' };
  enqueue({ csrfToken: 'second' }, { status: 'open' }, { csrfToken: 'third' }, { status: 'resolved' });
  enqueueRefresh(resolved);
  await render();
  await click('.monitor-row');
  await edit('dialog [name="status"]', 'resolved');
  await click('.monitor-edit button');
  assert.match(text('dialog [role="alert"]'), /会话校验失败/);
  await click('.monitor-edit button');
  assert.match(text('dialog [role="alert"]'), /未能确认/);
  assert.match(text('.monitor-row'), /已复发/);
  await click('.monitor-edit button');
  assert.equal(get('dialog [name="status"]').value, 'resolved');
  assert.match(text('.monitor-notice'), /已解决/);
  assert.deepEqual(
    requests.filter((item) => item.method === 'PUT').map((item) => item.headers['X-CSRF-Token']),
    ['first', 'second', 'third']
  );
});

test('CSRF session expiry suppresses PUT, clears all results and offers localized login', async () => {
  enqueue(list, detail);
  queue.push(fail(401, 'unauthorized'));
  let user = admin.user;
  await render(
    {
      user,
      setUser: (value) => {
        user = value;
      }
    },
    'en'
  );
  await click('.monitor-row');
  await edit('dialog [name="status"]', 'open');
  await click('.monitor-edit button');
  assert.equal(requests.length, 3);
  assert.equal(requests[2].url, '/api/auth/csrf');
  assert.equal(user, null);
  assert.equal(get('.monitor-results'), null);
  assert.equal(get('dialog'), null);
  assert.match(text('[role="alert"]'), /sign in|expired/i);
  assert.equal(get('[role="alert"] a').getAttribute('href'), '/en/admin/login');
});

test('a rejected detail request removes existing data and disables further queries', async () => {
  enqueue(list);
  queue.push(fail(403, 'forbidden'));
  await render();
  await click('.monitor-row');
  assert.match(text(), /没有管理员权限/);
  assert.equal(get('form'), null);
  assert.equal(get('.monitor-metrics'), null);
  assert.equal(get('dialog'), null);
  assert.equal(requests.length, 2);
});

test('unmount during a token request cancels the pending write', async () => {
  const token = Promise.withResolvers();
  enqueue(list, detail);
  queue.push(token.promise);
  await render();
  await click('.monitor-row');
  await edit('dialog [name="status"]', 'open');
  await click('.monitor-edit button');
  await render({ user: null });
  assert.equal(requests[2].signal.aborted, true);
  await act(async () => token.resolve(respond({ csrfToken: 'aborted' })));
  assert.equal(requests.length, 3);
});

test('invalid versions cannot be sent as arbitrary query text', async () => {
  enqueue(list);
  await render();
  await edit('[name="version"]', '0.5.83?x=y');
  await click('.monitor-actions [type="submit"]');
  assert.equal(requests.length, 1);
  assert.match(text('[role="alert"]'), /完整版本号/);
  assert.equal(document.activeElement.name, 'version');
});

test('an insecure page cannot send monitoring queries even with an admin session', async () => {
  dom.reconfigure({ url: 'http://site.invalid/' });
  try {
    await render();
    assert.equal(requests.length, 0);
    assert.match(text('[role="alert"]'), /HTTPS/);
  } finally {
    dom.reconfigure({ url: 'https://site.invalid/' });
  }
});

test('returns to the last available page if another admin removes results during paging', async () => {
  enqueue({ ...list, total: 21 }, { ...list, page: 2, items: [] }, list);
  await render();
  await click('.monitor-list nav button:last-child');
  assert.equal(requests[2].url, requests[0].url);
  assert.equal(all('.monitor-row').length, 2);
  assert.equal(get('.monitor-list nav'), null);
});

test('resolving the final regression on a page refreshes the previous page with the same filter', async () => {
  enqueue(
    list,
    { ...list, total: 21 },
    { ...list, page: 2, total: 21, items: [issue] },
    detail,
    { csrfToken: 'test' },
    { status: 'resolved' },
    empty
  );
  await render();
  await edit('[name="status"]', 'regressed');
  await click('.monitor-actions [type="submit"]');
  await click('.monitor-list nav button:last-child');
  await click('.monitor-row');
  await edit('dialog [name="status"]', 'resolved');
  await click('.monitor-edit button');
  assert.equal(requests[6].url, base + '?page=1&pageSize=20&status=regressed');
  assert.match(text(), /已更新问题状态.*已解决.*没有符合条件/);
  assert.equal(document.activeElement, get('.monitor-results'));
});

test('logout uses the official CSRF endpoint and clears the view only after confirmation', async () => {
  enqueue(admin, list, { csrfToken: 'first' });
  queue.push(fail(503, 'offline'));
  enqueue({ csrfToken: 'second' }, { ok: true });
  await renderApp('en');
  await click('.account-trigger');
  await click('button.account-menu-item');
  assert.ok(get('.monitor-row'));
  assert.ok(get('.account-error'));
  await click('button.account-menu-item');
  assert.equal(get('.monitor-row'), null);
  assert.equal(requests.at(-1).method, 'POST');
  assert.equal(requests.at(-1).url, '/api/auth/logout');
  assert.equal(requests.at(-1).headers['X-CSRF-Token'], 'second');
});

test('both admin pages retain the feed editor and confirm before discarding a draft', async () => {
  for (const lang of ['zh', 'en']) {
    enqueue(admin, { items: [] });
    await renderApp(lang, 'admin');
    assert.equal(get('.monitor-entry').getAttribute('href'), routeMap[lang].desktopErrors);
    await click('.updates-top button');
    await edit('.updates-editor textarea', '{"draft":true}');
    let confirmation;
    window.confirm = (message) => {
      confirmation = message;
      return false;
    };
    await click('.monitor-entry');
    assert.equal(confirmation, languages[lang].updates.discard);
    assert.equal(get('.updates-editor textarea').value, '{"draft":true}');
    window.confirm = () => true;
    enqueue(list);
    await click('.monitor-entry');
    assert.ok(get('.monitor-row'));
    assert.equal(get('.updates-panel'), null);
  }
  assert.deepEqual(requests.map((r) => r.url),
    Array(2).fill(['/api/auth/me', '/api/admin/updates', base + '?page=1&pageSize=20']).flat());
});

test('the detail uses applied filters, can clear them locally and ignores late unfiltered data', async () => {
  const late = Promise.withResolvers();
  const mac = { ...earlier, platform: 'darwin' };
  const matching = { issue: { ...issue, platform: 'darwin', events: 1 }, events: [mac] };
  enqueue(list, list, matching);
  queue.push(late.promise);
  enqueue(matching, detail);
  await render();
  await edit('[name="platform"]', 'darwin');
  await click('.monitor-actions [type="submit"]');
  await edit('[name="platform"]', 'win32');
  await click('.monitor-row');
  const path = base + '/' + issue.id;
  assert.equal(requests[2].url, path + '?platform=darwin');
  assert.match(text('.monitor-events'), /macOS/);
  await click('.monitor-body > button');
  assert.equal(requests[3].url, path);
  await click('.monitor-body > button');
  assert.equal(requests[4].url, requests[2].url);
  assert.ok(requests[3].signal.aborted);
  await act(async () => late.resolve(respond(detail)));
  assert.match(text('.monitor-events'), /macOS/);
  await click('.monitor-body > button');
  assert.match(text('dialog'), /全部记录.*Windows/);
  assert.equal(get('[name="platform"]').value, 'win32');
});

test('a forbidden token response clears all monitoring data before PUT', async () => {
  enqueue(list, detail);
  queue.push(fail(403, 'account_disabled'));
  await render();
  await click('.monitor-row');
  await edit('dialog [name="status"]', 'open');
  await click('.monitor-edit button');
  assert.equal(get('dialog, .monitor-row, .monitor-metrics'), null);
  assert.match(text(), /没有管理员权限/);
  assert.equal(requests.length, 3);
  assert.equal(requests[2].url, '/api/auth/csrf');
  assert.equal(requests[2].mode, 'same-origin');
  assert.equal(requests[2].cache, 'no-store');
  assert.equal(requests[2].redirect, 'error');
});

test('logout supersedes a pending background session check and an open detail', async () => {
  const late = Promise.withResolvers();
  enqueue(admin, list, detail);
  queue.push(late.promise);
  enqueue({ csrfToken: 'synthetic' }, { ok: true });
  await renderApp('zh');
  await click('.monitor-row');
  await act(async () => window.dispatchEvent(new window.Event('focus')));
  await click('.account-trigger');
  await click('button.account-menu-item');
  assert.ok(requests[3].signal.aborted);
  await act(async () => late.resolve(respond(admin)));
  assert.equal(get('.monitor-row, dialog'), null);
  assert.equal(requests.length, 6);
});

test('changing administrators clears the previous issue and discards its pending response', async () => {
  const late = Promise.withResolvers();
  enqueue(list);
  queue.push(late.promise);
  enqueue(empty);
  await render();
  await click('.monitor-row');
  await render({ user: { ...admin.user, id: 2 } });
  assert.ok(requests[1].signal.aborted);
  await act(async () => late.resolve(respond(detail)));
  assert.equal(get('dialog, .monitor-row'), null);
  assert.match(text(), /还没有收到/);
});

test('saving an update feed still sends the edited JSON with a fresh token and reloads history', async () => {
  const item = { name: 'test.json', description: '', enabled: false, revision: 1, manifest: { schemaVersion: 1 } };
  enqueue(admin, { items: [] }, { csrfToken: 'synthetic' }, item, { items: [] }, { items: [item] });
  await renderApp('en', 'admin');
  await click('.updates-top button');
  await edit('.updates-editor input[required]', 'test.json');
  await edit('.updates-editor textarea', JSON.stringify(item.manifest));
  await click('.updates-editor button[type="submit"]');
  assert.equal(requests[3].url, '/api/admin/updates/test.json');
  assert.equal(requests[3].headers['X-CSRF-Token'], 'synthetic');
  assert.deepEqual(JSON.parse(requests[3].body).manifest, item.manifest);
  assert.equal(requests[4].url, '/api/admin/updates/test.json/history');
  assert.equal(requests[5].url, '/api/admin/updates');
  assert.ok(get('.updates-editor button[type="submit"]').disabled);
});

test('login and download pages never load admin data', async () => {
  enqueue(admin);
  await renderApp('zh', 'login');
  assert.ok(get('.signed-in-panel'));
  const catalog = { installers: [{ key: 'windows', available: true, version: '1.2.3', href: '/test.exe' }] };
  const result = (path) => respond(path === '/api/installers' ? catalog : {});
  queue.push(result, result, result);
  await renderApp('en', 'download');
  assert.ok(get('a[href="/test.exe"]'));
  assert.deepEqual(requests.map(({ url }) => url).sort(),
    ['/api/auth/me', '/api/auth/me', '/api/downloads/stats', '/api/installers']);
});

test('nginx isolates anonymous headers and disables logging and caching on the monitor paths', () => {
  const conf = readFileSync('nginx.conf', 'utf8');
  const location = (pattern) => {
    const start = conf.indexOf('location ' + pattern + ' {');
    assert.ok(start >= 0);
    return conf.slice(start, conf.indexOf('\n  }', start));
  };
  const intake = location('= /api/desktop/errors');
  const management = location('~ ^/api/admin/desktop-errors(/|$)');
  for (const block of [intake, management, location('~ ^/(en/)?admin/desktop-errors/?$')]) {
    assert.match(block, /access_log off;/);
    assert.match(block, /Cache-Control "no-store" always;/);
  }
  for (const block of [intake, management]) {
    assert.match(block, /proxy_pass http:\/\/zenmind-official-server:8080;/);
    assert.match(block, /proxy_pass_request_headers off;/);
    assert.match(block, /proxy_set_header X-Real-IP \$remote_addr;/);
    assert.match(block, /proxy_cache off;/);
  }
  assert.doesNotMatch(intake, /cookie|authorization|csrf/i);
  assert.match(intake, /client_max_body_size 32k;/);
  assert.match(management, /Cookie \$http_cookie;/);
  assert.match(management, /Origin \$http_origin;/);
  assert.match(management, /X-CSRF-Token \$http_x_csrf_token;/);
});

test('denied and disabled accounts have no admin tools or feed requests', async () => {
  for (const user of [null, { ...admin.user, enabled: false }, { ...admin.user, role: 'member' }]) {
    await act(async () => {
      root.render(
        <MemoryRouter future={future}>
          {getPageElement({ auth: { user }, lang: 'zh', pageKey: 'admin' })}
        </MemoryRouter>
      );
    });
    assert.equal(get('.updates-panel, .monitor-entry'), null);
  }
  assert.equal(requests.length, 0);
});

test('a malformed CSRF success blocks the write without disclosing its response', async () => {
  enqueue(list, detail, { csrfToken: { raw: 'PRIVATE_TOKEN' } });
  await render();
  await click('.monitor-row');
  await edit('dialog [name="status"]', 'resolved');
  await click('.monitor-edit button');
  assert.equal(requests.length, 3);
  assert.match(text('dialog [role=alert]'), /会话校验失败/);
  assert.doesNotMatch(text(), /PRIVATE_TOKEN/);
});

test('all-history view does not change the status filter used after saving', async () => {
  enqueue(list, list, detail, detail, { csrfToken: 'test' }, { status: 'resolved' }, empty);
  await render();
  await edit('[name="status"]', 'regressed');
  await click('.monitor-actions [type="submit"]');
  await click('.monitor-row');
  await click('.monitor-body > button');
  assert.equal(requests[3].url, base + '/' + issue.id);
  await edit('dialog [name="status"]', 'resolved');
  await click('.monitor-edit button');
  assert.equal(requests[5].url, base + '/' + issue.id);
  assert.equal(requests[6].url, requests[1].url);
  assert.equal(get('dialog'), null);
  assert.match(text(), /已更新问题状态.*已解决.*没有符合条件/);
});
