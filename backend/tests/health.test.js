import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';

describe('API Foundation', () => {
  it('GET / returns service metadata', async () => {
    const res = await request(app).get('/');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.name, 'TraceBack API');
    assert.equal(res.body.version, 'v1');
  });

  it('GET /api/v1/health returns status payload', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.ok([200, 503].includes(res.status));
    assert.equal(res.body.service, 'traceback-api');
    assert.ok('database' in res.body);
  });

  it('returns 404 JSON on unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});
