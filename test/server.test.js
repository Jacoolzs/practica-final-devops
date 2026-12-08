'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer, resolvePort, parseRequestPath } = require('../server');

test('resolvePort validates bounds and defaults to 3000', () => {
  assert.equal(resolvePort(undefined), 3000);
  assert.equal(resolvePort(''), 3000);
  assert.equal(resolvePort('abc'), 3000);
  assert.equal(resolvePort('0'), 3000);
  assert.equal(resolvePort('70000'), 3000);
  assert.equal(resolvePort('8080'), 8080);
});

test('parseRequestPath strips control characters and query strings', () => {
  const result = parseRequestPath('/health?foo=1');
  assert.equal(result.path, '/health');
  const crlf = parseRequestPath('/test\r\nInjected:true');
  assert.equal(crlf.safeLogPath.includes('\r'), false);
  assert.equal(crlf.safeLogPath.includes('\n'), false);
});

test('HTTP endpoints respond with expected status, body, and security headers', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    assert.match(homeRes.headers.get('content-type') || '', /text\/html/);
    assert.equal(homeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(homeRes.headers.get('x-frame-options'), 'DENY');
    const html = await homeRes.text();
    assert.match(html, /Hola Mundo/);

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok' });

    const notFoundRes = await fetch(`${baseUrl}/no-existe`);
    assert.equal(notFoundRes.status, 404);

    const methodNotAllowedRes = await fetch(`${baseUrl}/`, { method: 'POST', body: 'test' });
    assert.equal(methodNotAllowedRes.status, 405);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
