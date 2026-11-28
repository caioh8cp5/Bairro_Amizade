import { Timestamp } from 'firebase-admin/firestore';
import * as push from '../src/push';
import {
  applyRsvpChange,
  applyVoteChange,
  keywordsToUpdate,
  notifyAnnouncement,
  notifyBillingChange,
  notifyMeeting,
  pollChoices,
  pollDelta,
  voteDelta,
  voteValue,
} from '../src/triggers';
import { db, resetEmulators } from './helpers';

beforeEach(resetEmulators);

const snap = (data?: Record<string, unknown>) =>
  data ? { exists: true, get: (f: string) => data[f] } : { exists: false, get: () => undefined };

describe('votos', () => {
  it('voteValue: sem voto = 0, "não gostei" = -1, o resto = 1', () => {
    expect(voteValue(undefined)).toBe(0);
    expect(voteValue(snap())).toBe(0);
    expect(voteValue(snap({ value: -1 }))).toBe(-1);
    expect(voteValue(snap({ value: 1 }))).toBe(1);
    expect(voteValue(snap({}))).toBe(1); // votos antigos, de antes do "não gostei"
  });

  it('voteDelta: cada transição move os contadores certos', () => {
    expect(voteDelta(0, 1)).toEqual({ up: 1, down: 0 });
    expect(voteDelta(0, -1)).toEqual({ up: 0, down: 1 });
    expect(voteDelta(1, -1)).toEqual({ up: -1, down: 1 });
    expect(voteDelta(-1, 0)).toEqual({ up: 0, down: -1 });
  });

  it('applyVoteChange atualiza a sugestão no banco', async () => {
    const ref = db().doc('suggestions/s1');
    await ref.set({ voteCount: 0, downCount: 0 });

    expect(await applyVoteChange('s1', snap(), snap({ value: 1 }))).toBe(true);
    expect(await applyVoteChange('s1', snap({ value: 1 }), snap({ value: -1 }))).toBe(true);
    expect((await ref.get()).data()).toMatchObject({ voteCount: 0, downCount: 1 });
  });

  it('applyVoteChange não grava quando o voto não mudou', async () => {
    expect(await applyVoteChange('s1', snap({ value: 1 }), snap({ value: 1 }))).toBe(false);
  });

  it('applyVoteChange não quebra se a sugestão foi apagada', async () => {
    await expect(applyVoteChange('nao-existe', snap(), snap({ value: 1 }))).resolves.toBe(true);
  });
});

describe('presenças', () => {
  it('soma e subtrai confirmações', async () => {
    const ref = db().doc('meetings/m1');
    await ref.set({ goingCount: 0 });
    await applyRsvpChange('m1', 1);
    await applyRsvpChange('m1', 1);
    await applyRsvpChange('m1', -1);
    expect((await ref.get()).get('goingCount')).toBe(1);
  });

  it('não quebra se a reunião foi apagada', async () => {
    await expect(applyRsvpChange('nao-existe', 1)).resolves.toBeUndefined();
  });
});

describe('keywordsToUpdate', () => {
  it('gera as palavras-chave de um item novo', () => {
    expect(keywordsToUpdate({ title: 'Gato', description: '' })).toEqual(['gat', 'gato']);
  });

  it('retorna null quando já estão corretas (evita loop de gravação)', () => {
    expect(keywordsToUpdate({ title: 'Gato', keywords: ['gat', 'gato'] })).toBeNull();
  });

  it('recalcula quando o título muda', () => {
    expect(keywordsToUpdate({ title: 'Cão', keywords: ['gat', 'gato'] })).toEqual(['cao']);
  });

  it('aceita item sem título ou descrição', () => {
    expect(keywordsToUpdate({})).toEqual([]);
  });
});

describe('notificações', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest.spyOn(push, 'notifyResidents').mockResolvedValue(0);
  });
  afterEach(() => spy.mockRestore());

  it('comunicado urgente leva o prefixo URGENTE e não notifica o autor', async () => {
    await notifyAnnouncement({ title: 'Falta de água', body: 'Amanhã', urgent: true, authorId: 'adm' });
    expect(spy).toHaveBeenCalledWith({ title: 'URGENTE: Falta de água', body: 'Amanhã', url: '/', exceptUid: 'adm' });
  });

  it('comunicado comum', async () => {
    await notifyAnnouncement({ title: 'Festa', authorId: 'adm' });
    expect(spy.mock.calls[0][0]).toMatchObject({ title: 'Novo comunicado: Festa', body: '' });
  });

  it('reunião traz data e local e abre a tela da reunião', async () => {
    await notifyMeeting('m1', {
      title: 'Assembleia',
      location: 'Salão',
      date: Timestamp.fromDate(new Date('2026-12-10T23:30:00Z')),
      authorId: 'adm',
    });
    const msg = spy.mock.calls[0][0];
    expect(msg.title).toBe('Reunião marcada: Assembleia');
    expect(msg.body).toContain('20:30');
    expect(msg.body).toContain('Salão');
    expect(msg.url).toBe('/reuniao/m1');
  });

  it('reunião sem data nem local', async () => {
    await notifyMeeting('m2', { title: 'Mutirão' });
    expect(spy.mock.calls[0][0].body).toBe('');
  });
});

describe('enquetes', () => {
  it('pollChoices limpa índices inválidos, repetidos e respeita resposta única', () => {
    expect(pollChoices(snap({ choices: [2, 0, 2, 9, -1, 1.5] }), 3, true)).toEqual([0, 2]);
    expect(pollChoices(snap({ choices: [2, 0] }), 3, false)).toEqual([0]);
    expect(pollChoices(snap({ choices: 'x' }), 3, true)).toEqual([]);
    expect(pollChoices(snap(), 3, true)).toEqual([]);
    expect(pollChoices(undefined, 3, true)).toEqual([]);
  });

  it('pollDelta: votar, trocar e retirar', () => {
    expect(pollDelta([], [1], 3)).toEqual({ counts: [0, 1, 0], voters: 1 });
    expect(pollDelta([1], [0, 2], 3)).toEqual({ counts: [1, -1, 1], voters: 0 });
    expect(pollDelta([0, 2], [], 3)).toEqual({ counts: [-1, 0, -1], voters: -1 });
  });

  const poll = (extra = {}) =>
    db().doc('suggestions/e1').set({
      type: 'enquete',
      options: ['Sábado', 'Domingo', 'Feriado'],
      multiple: true,
      optionCounts: [0, 0, 0],
      voteCount: 0,
      ...extra,
    });

  it('applyVoteChange soma os votos por opção e conta os votantes', async () => {
    await poll();
    expect(await applyVoteChange('e1', snap(), snap({ choices: [0, 2] }))).toBe(true);
    await applyVoteChange('e1', snap(), snap({ choices: [2] }));
    let data = (await db().doc('suggestions/e1').get()).data();
    expect(data).toMatchObject({ optionCounts: [1, 0, 2], voteCount: 2 });

    // o primeiro morador muda de ideia e depois retira o voto
    await applyVoteChange('e1', snap({ choices: [0, 2] }), snap({ choices: [1] }));
    await applyVoteChange('e1', snap({ choices: [1] }), snap());
    data = (await db().doc('suggestions/e1').get()).data();
    expect(data).toMatchObject({ optionCounts: [0, 0, 1], voteCount: 1 });
  });

  it('enquete de resposta única só conta a primeira opção', async () => {
    await poll({ multiple: false });
    await applyVoteChange('e1', snap(), snap({ choices: [1, 2] }));
    expect((await db().doc('suggestions/e1').get()).get('optionCounts')).toEqual([0, 1, 0]);
  });

  it('não grava quando nada mudou e não quebra se a enquete sumiu ou está incompleta', async () => {
    await poll();
    expect(await applyVoteChange('e1', snap({ choices: [1] }), snap({ choices: [1] }))).toBe(false);
    await db().doc('suggestions/e2').set({ type: 'enquete' });
    expect(await applyVoteChange('e2', snap(), snap({ choices: [0] }))).toBe(false);
    await db().doc('suggestions/e3').set({ type: 'enquete', options: ['a', 'b'] });
    expect(await applyVoteChange('e3', snap(), snap({ choices: [1] }))).toBe(true);
    expect((await db().doc('suggestions/e3').get()).get('optionCounts')).toEqual([0, 1]);
  });
});

describe('pendência (inadimplência)', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest.spyOn(push, 'notifyResident').mockResolvedValue(1);
  });
  afterEach(() => spy.mockRestore());

  it('avisa só o próprio morador ao marcar e ao regularizar', async () => {
    await notifyBillingChange('m1', false, true);
    expect(spy).toHaveBeenLastCalledWith('m1', expect.objectContaining({ title: 'Aviso da associação' }));
    await notifyBillingChange('m1', true, false);
    expect(spy).toHaveBeenLastCalledWith('m1', expect.objectContaining({ title: 'Pendência regularizada' }));
  });

  it('não avisa quando nada mudou', async () => {
    expect(await notifyBillingChange('m1', true, true)).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });
});
