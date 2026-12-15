import { connect } from 'virtual:server';
import { createApp } from '../server/app.js';
import { requireApiKey, requestTracer } from '../server/middleware.js';
import { parsePagination, validateIssueInput } from '../server/validate.js';

export function testIssueValidation() {
  const bad = validateIssueInput({ title: 'ab', severity: 'critical' });
  const good = validateIssueInput({ title: '  Fix cache key  ' });
  const partial = validateIssueInput({ status: 'closed' }, { partial: true });
  return {
    badValid: bad.valid,
    goodTitle: good.data.title,
    goodStatus: good.data.status,
    partialValid: partial.valid,
    partialStatus: partial.data.status,
  };
}

export function testPagination() {
  return {
    clamped: parsePagination({ page: '-3', limit: '200' }),
    normal: parsePagination({ page: '2', limit: '5' }),
  };
}

export function testMiddlewareDirect() {
  const traces = [];
  const tracer = requestTracer(traces);
  const headers = {};
  let nextCalled = false;
  tracer({ method: 'GET', path: '/api/issues' }, { set: (k, v) => { headers[k] = v; } }, () => { nextCalled = true; });

  const guard = requireApiKey('secret-1');
  let blockedStatus = null;
  let passedNext = false;
  guard({ headers: {} }, { status: (c) => ({ json: () => { blockedStatus = c; } }) }, () => { passedNext = true; });
  guard({ headers: { 'x-api-key': 'secret-1' } }, { status: () => ({ json: () => {} }) }, () => { passedNext = true; });

  return {
    nextCalled,
    reqId: headers['x-request-id'],
    traceCount: traces.length,
    blockedStatus,
    passedNext,
  };
}

export async function testMiddlewareAuthAndTrace() {
  const traces = [];
  const app = createApp(undefined, { traces, apiKey: 'secret-1' });
  connect(app, { log: false });

  const unauth = await fetch('/api/issues', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Blocked' }),
  });
  return {
    unauthStatus: unauth.status,
    reqIdHeader: unauth.headers.get('x-request-id'),
    traceCount: traces.length,
  };
}

export async function testRestCrudLifecycle() {
  const app = createApp();
  connect(app, { log: false });
  const headers = { 'content-type': 'application/json', 'x-api-key': 'dev-key-1' };

  const listOpen = await (await fetch('/api/issues?status=open&limit=1')).json();
  const createdRes = await fetch('/api/issues', {
    method: 'POST',
    headers,
    body: JSON.stringify({ title: 'Verify rate limit', severity: 'high' }),
  });
  const created = await createdRes.json();

  const patchRes = await fetch(`/api/issues/${created.issue.id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status: 'closed' }),
  });
  const patched = await patchRes.json();

  const invalidRes = await fetch('/api/issues', {
    method: 'POST',
    headers,
    body: JSON.stringify({ title: 'x' }),
  });

  const delRes = await fetch(`/api/issues/${created.issue.id}`, { method: 'DELETE', headers });
  const missingRes = await fetch(`/api/issues/${created.issue.id}`);

  return {
    openTotal: listOpen.total,
    openPageSize: listOpen.issues.length,
    createdStatus: createdRes.status,
    patchedStatus: patched.issue.status,
    invalidStatus: invalidRes.status,
    deletedStatus: delRes.status,
    missingAfterDelete: missingRes.status,
  };
}
