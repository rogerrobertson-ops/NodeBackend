import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { MAX_TITLE_LENGTH } from '../src/validation.js';

describe('tasks API', () => {
  let app;

  beforeEach(() => {
    app = createApp();
  });

  it('starts with no tasks', async () => {
    const res = await request(app).get('/api/tasks').expect(200);
    assert.deepEqual(res.body, []);
  });

  it('creates a task and returns its location', async () => {
    const res = await request(app).post('/api/tasks').send({ title: '  Write the README  ' }).expect(201);

    assert.equal(res.body.title, 'Write the README');
    assert.equal(res.body.done, false);
    assert.match(res.body.id, /^[0-9a-f-]{36}$/);
    assert.equal(res.headers.location, `/api/tasks/${res.body.id}`);

    const list = await request(app).get('/api/tasks').expect(200);
    assert.equal(list.body.length, 1);
  });

  it('lists tasks in creation order', async () => {
    await request(app).post('/api/tasks').send({ title: 'first' });
    await request(app).post('/api/tasks').send({ title: 'second' });

    const res = await request(app).get('/api/tasks').expect(200);
    assert.deepEqual(res.body.map((t) => t.title), ['first', 'second']);
  });

  it('marks a task done and renames it', async () => {
    const { body: task } = await request(app).post('/api/tasks').send({ title: 'Ship it' });

    const done = await request(app).patch(`/api/tasks/${task.id}`).send({ done: true }).expect(200);
    assert.equal(done.body.done, true);
    assert.equal(done.body.title, 'Ship it');

    const renamed = await request(app).patch(`/api/tasks/${task.id}`).send({ title: 'Shipped' }).expect(200);
    assert.equal(renamed.body.title, 'Shipped');
    assert.equal(renamed.body.done, true);
  });

  it('deletes a task', async () => {
    const { body: task } = await request(app).post('/api/tasks').send({ title: 'Temporary' });

    await request(app).delete(`/api/tasks/${task.id}`).expect(204);
    await request(app).get(`/api/tasks/${task.id}`).expect(404);
  });

  it('rejects a missing or blank title', async () => {
    const res = await request(app).post('/api/tasks').send({ title: '   ' }).expect(400);
    assert.equal(res.body.errors.title, 'is required');
    await request(app).post('/api/tasks').send({}).expect(400);
  });

  it('rejects an over-long title', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'x'.repeat(MAX_TITLE_LENGTH + 1) })
      .expect(400);
    assert.match(res.body.errors.title, /at most/);
  });

  it('rejects a non-boolean done', async () => {
    const { body: task } = await request(app).post('/api/tasks').send({ title: 'Check types' });
    const res = await request(app).patch(`/api/tasks/${task.id}`).send({ done: 'yes' }).expect(400);
    assert.equal(res.body.errors.done, 'must be true or false');
  });

  it('rejects an empty update', async () => {
    const { body: task } = await request(app).post('/api/tasks').send({ title: 'Nothing to change' });
    await request(app).patch(`/api/tasks/${task.id}`).send({ colour: 'blue' }).expect(400);
  });

  it('ignores fields it does not know', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Safe', id: 'chosen-by-client', done: true }).expect(201);
    assert.notEqual(res.body.id, 'chosen-by-client');
    assert.equal(res.body.done, true);
  });

  it('returns 404 for unknown tasks', async () => {
    await request(app).get('/api/tasks/does-not-exist').expect(404);
    await request(app).patch('/api/tasks/does-not-exist').send({ done: true }).expect(404);
    await request(app).delete('/api/tasks/does-not-exist').expect(404);
  });

  it('answers malformed JSON with 400, not 500', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Content-Type', 'application/json')
      .send('{"title": ')
      .expect(400);
    assert.equal(res.body.message, 'Body is not valid JSON');
  });
});

describe('service endpoints', () => {
  it('reports health', async () => {
    const res = await request(createApp()).get('/health').expect(200);
    assert.equal(res.body.status, 'ok');
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(createApp()).get('/nope').expect(404);
    assert.equal(res.body.error, 'Not found');
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(createApp()).get('/health');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['content-security-policy']);
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('allows only configured CORS origins', async () => {
    const app = createApp({ corsOrigins: ['https://app.example.com'] });

    const allowed = await request(app).get('/health').set('Origin', 'https://app.example.com');
    assert.equal(allowed.headers['access-control-allow-origin'], 'https://app.example.com');

    const other = await request(app).get('/health').set('Origin', 'https://evil.example.com');
    assert.equal(other.headers['access-control-allow-origin'], undefined);
  });
});
