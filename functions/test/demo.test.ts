import request from 'supertest';
import { app } from '../src/api';
import { createResident, db, idToken, resetEmulators } from './helpers';

beforeEach(resetEmulators);
afterEach(() => {
  delete process.env.APP_DEMO;
});

describe('DELETE /me na versão de demonstração', () => {
  it('fica desativado para as contas prontas da banca não sumirem', async () => {
    process.env.APP_DEMO = 'true';
    await createResident('banca1@exemplo.com');
    const token = await idToken('banca1@exemplo.com');
    const res = await request(app).delete('/me').set('Authorization', `Bearer ${token}`).expect(403);
    expect(res.body.error).toMatch('demonstração');
    expect((await db().collection('residents').get()).size).toBe(1);
  });
});
