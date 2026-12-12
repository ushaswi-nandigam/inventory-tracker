import { describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../app.js';
import { describeUri } from '../config/db.js';

const app = createApp();

describe('GET /api/health', () => {
  it('reports ok without needing a database connection', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toHaveProperty('readyState');
  });

  it('reports whether secrets are configured without revealing them', async () => {
    const res = await request(app).get('/api/health');
    const body = JSON.stringify(res.body);

    expect(typeof res.body.config.geminiKeyConfigured).toBe('boolean');
    expect(body).not.toContain(process.env.GEMINI_API_KEY ?? '__unset__');
    expect(body).not.toContain('mongodb+srv://');
  });
});

describe('unknown routes', () => {
  it('returns a 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/not-a-real-route');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
  });
});

describe('describeUri', () => {
  it('exposes host and database but never credentials', () => {
    const described = describeUri('mongodb+srv://user:secretpw@cluster0.abc.mongodb.net/intellistock');

    expect(described).toBe('cluster0.abc.mongodb.net/intellistock');
    expect(described).not.toContain('secretpw');
    expect(described).not.toContain('user');
  });
});
