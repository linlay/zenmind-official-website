import { apiRequest } from '../../../shared/api';

const BASE = '/admin/desktop-errors';
const PAGE_SIZE = 20;
const FILTERS = ['brand', 'module', 'version', 'platform', 'severity', 'status', 'eventId'];
const EVENT_ID = /^[0-9a-f]{32}$/;
export const EDITABLE_STATUSES = ['open', 'investigating', 'resolved'];
export const BRANDS = { zenmind: 'ZenMind', cutej: 'CuteJ' };
export const PLATFORMS = { darwin: 'macOS', win32: 'Windows' };
export const MODULES = [
  'startup',
  'shell',
  'identity',
  'services',
  'agent-platform',
  'agent-webclient',
  'work-panel',
  'browser-use',
  'plugins',
  'marketplace',
  'kanban',
  'tunnel',
  'updates',
  'conversation-share',
  'pet',
  'unknown'
];

export function validEventId(value) {
  return typeof value === 'string' && EVENT_ID.test(value);
}

function check(valid) {
  if (!valid) throw new Error('Invalid desktop error response');
}

const count = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const coordinate = (value) => count(value) && value > 0;
const timestamp = (value) => count(value) && Number.isFinite(new Date(value).getTime());
const text = (value) => typeof value === 'string' && value.length > 0;

function validReport(item) {
  return (
    item &&
    text(item.brand) && Object.hasOwn(BRANDS, item.brand) &&
    text(item.platform) && Object.hasOwn(PLATFORMS, item.platform) &&
    ['warning', 'error', 'fatal'].includes(item.severity) &&
    [item.module, item.action, item.code, item.errorType, item.version].every(text)
  );
}

function validIssue(item) {
  return (
    validReport(item) &&
    text(item.id) &&
    timestamp(item.firstSeen) &&
    timestamp(item.lastSeen) &&
    count(item.devices) &&
    count(item.events) &&
    (item.status === 'regressed' || EDITABLE_STATUSES.includes(item.status))
  );
}

function validEvent(event) {
  return (
    validReport(event) &&
    event.schemaVersion === 1 &&
    validEventId(event.eventId) &&
    timestamp(event.occurredAt) &&
    [event.buildId, event.process, event.arch].every(text) &&
    (event.webclientBuildId == null || typeof event.webclientBuildId === 'string') &&
    Array.isArray(event.breadcrumbs) &&
    event.breadcrumbs.length <= 20 && event.breadcrumbs.every(text) &&
    Array.isArray(event.frames) &&
    event.frames.length <= 20 &&
    event.frames.every((frame) => text(frame?.file) && coordinate(frame.line) && coordinate(frame.column))
  );
}

export function hasSource(frame) {
  return text(frame.sourceFile) && coordinate(frame.sourceLine) && coordinate(frame.sourceColumn);
}

export function accessDenied(error) {
  return error.status === 401 || (error.status === 403 && !['csrf_failed', 'https_required'].includes(error.code));
}

function requestOptions(signal) {
  if (window.location.protocol !== 'https:') throw Object.assign(new Error(), { code: 'https_required' });
  return {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
  };
}

function filterParams(filters, pagination) {
  const params = new URLSearchParams(pagination);
  for (const key of FILTERS) {
    if (filters[key]) params.set(key, filters[key]);
  }
  return params.toString();
}

export async function listIssues({ filters, page }, signal) {
  const params = filterParams(filters, { page, pageSize: PAGE_SIZE });
  const data = await apiRequest(`${BASE}?${params}`, requestOptions(signal));
  check(
    Array.isArray(data?.items) &&
      data.items.every(validIssue) &&
      count(data.total) &&
      data.page === page &&
      coordinate(data.pageSize) &&
      data.summary &&
      ['events', 'devices', 'issues', 'fatal'].every((key) => count(data.summary[key])) &&
      Array.isArray(data.trend) &&
      data.trend.every((point) => text(point?.day) && /^\d{4}-\d{2}-\d{2}$/.test(point.day) && count(point.events))
  );
  return data;
}

function issuePath(id) {
  check(text(id) && id !== '.' && id !== '..');
  return `${BASE}/${encodeURIComponent(id)}`;
}

export async function readIssue({ id, filters = {} }, signal) {
  const params = filterParams(filters);
  const data = await apiRequest(issuePath(id) + (params ? `?${params}` : ''), requestOptions(signal));
  const { eventId } = filters;
  check(
    validIssue(data?.issue) &&
      data.issue.id === id &&
      Array.isArray(data.events) &&
      data.events.length <= 20 &&
      data.events.every(validEvent)
  );
  if (eventId && !data.events.some((event) => event.eventId === eventId)) {
    throw Object.assign(new Error(), { status: 404 });
  }
  return data;
}

export async function changeStatus(id, status, signal) {
  if (!EDITABLE_STATUSES.includes(status)) throw new Error('Invalid issue status');
  const result = await apiRequest(issuePath(id), {
    ...requestOptions(signal),
    method: 'PUT',
    csrf: true,
    body: JSON.stringify({ status }),
  });
  check(result?.status === status);
}
