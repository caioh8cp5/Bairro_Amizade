/**
 * Testes das Firebase Security Rules (firestore.rules): a whitelist aplicada no servidor.
 * Cada teste simula o app logado como um tipo de usuário e confere o que é permitido.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, setLogLevel, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
  // As negações de permissão são esperadas aqui; sem isso o SDK imprime um aviso para cada uma
  setLogLevel('error');
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  env = await initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT,
    firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8'), host, port: Number(port) },
  });
});

afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    await setDoc(doc(fs, 'residents/morador'), { name: 'Morador', unit: 'Rua 1', role: 'resident', active: true });
    await setDoc(doc(fs, 'residents/admin'), { name: 'Admin', unit: 'Rua 2', role: 'admin', active: true });
    await setDoc(doc(fs, 'residents/bloqueado'), { name: 'Bloq', unit: 'Rua 3', role: 'resident', active: false });
    await setDoc(doc(fs, 'residents/vizinha'), { name: 'Vizinha', unit: 'Rua 4', role: 'resident', active: true });
    await setDoc(doc(fs, 'billing/morador'), { delinquent: true });
    await setDoc(doc(fs, 'suggestions/s1/votes/admin'), { value: 1 });
    await setDoc(doc(fs, 'suggestions/e1'), { type: 'enquete', title: 'Dia', status: 'aberta', voteCount: 0, authorId: 'morador', options: ['Sáb', 'Dom', 'Feriado'], multiple: false, optionCounts: [0, 0, 0] });
    await setDoc(doc(fs, 'suggestions/e2'), { type: 'enquete', title: 'Temas', status: 'aberta', voteCount: 0, authorId: 'morador', options: ['A', 'B', 'C'], multiple: true, optionCounts: [0, 0, 0] });
    await setDoc(doc(fs, 'suggestions/e3'), { type: 'enquete', title: 'Velha', status: 'encerrada', voteCount: 0, authorId: 'morador', options: ['A', 'B'], multiple: false, optionCounts: [0, 0] });
    await setDoc(doc(fs, 'announcements/a1'), { title: 'Aviso', body: 'Texto' });
    await setDoc(doc(fs, 'invites/CE-ABCD-EFGH'), { role: 'resident', used: false });
    await setDoc(doc(fs, 'suggestions/s1'), { title: 'Ideia', status: 'aberta', voteCount: 0, authorId: 'morador' });
    await setDoc(doc(fs, 'lostFound/l1'), { title: 'Chave', status: 'aberto', authorId: 'morador' });
  });
});

const as = (uid: string | null) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

describe('whitelist', () => {
  it('morador ativo lê o mural', async () => {
    await assertSucceeds(getDoc(doc(as('morador'), 'announcements/a1')));
  });

  it('visitante, conta fora da lista e morador bloqueado não leem nada', async () => {
    await assertFails(getDoc(doc(as(null), 'announcements/a1')));
    await assertFails(getDoc(doc(as('estranho'), 'announcements/a1')));
    await assertFails(getDoc(doc(as('bloqueado'), 'announcements/a1')));
  });

  it('convites nunca são acessíveis pelo app, nem para admin', async () => {
    await assertFails(getDoc(doc(as('admin'), 'invites/CE-ABCD-EFGH')));
  });
});

describe('perfil (residents)', () => {
  it('morador edita nome, endereço e telefone do próprio perfil', async () => {
    await assertSucceeds(updateDoc(doc(as('morador'), 'residents/morador'), { name: 'Novo Nome', phone: '999' }));
  });

  it('morador não pode se promover a admin nem editar outro perfil', async () => {
    await assertFails(updateDoc(doc(as('morador'), 'residents/morador'), { role: 'admin' }));
    await assertFails(updateDoc(doc(as('morador'), 'residents/admin'), { name: 'Hacker' }));
  });

  it('ninguém cria perfil pelo app (só via convite na API)', async () => {
    await assertFails(setDoc(doc(as('estranho'), 'residents/estranho'), { name: 'X', role: 'resident', active: true }));
  });
});

describe('comunicados', () => {
  const novo = (authorId: string) => ({
    title: 'Falta de água',
    body: 'Amanhã das 8h às 12h',
    urgent: true,
    authorId,
    authorName: 'Admin',
    createdAt: serverTimestamp(),
  });

  it('só administrador publica', async () => {
    await assertSucceeds(setDoc(doc(as('admin'), 'announcements/novo'), novo('admin')));
    await assertFails(setDoc(doc(as('morador'), 'announcements/novo'), novo('morador')));
  });

  it('admin não pode publicar em nome de outra pessoa', async () => {
    await assertFails(setDoc(doc(as('admin'), 'announcements/novo'), novo('morador')));
  });
});

describe('achados e perdidos', () => {
  const item = (over: Record<string, unknown> = {}) => ({
    title: 'Molho de chaves',
    description: 'Perto da praça',
    category: 'chaves',
    kind: 'encontrado',
    status: 'aberto',
    photoUrl: null,
    photoPath: null,
    authorId: 'morador',
    authorName: 'Morador',
    createdAt: serverTimestamp(),
    ...over,
  });

  it('morador publica um item válido', async () => {
    await assertSucceeds(setDoc(doc(as('morador'), 'lostFound/novo'), item()));
  });

  it('recusa categoria inválida, palavras-chave enviadas pelo app e status inicial errado', async () => {
    await assertFails(setDoc(doc(as('morador'), 'lostFound/novo'), item({ category: 'carros' })));
    await assertFails(setDoc(doc(as('morador'), 'lostFound/novo'), item({ keywords: ['x'] })));
    await assertFails(setDoc(doc(as('morador'), 'lostFound/novo'), item({ status: 'devolvido' })));
  });

  it('só o autor ou admin marca como devolvido, e só o status pode mudar', async () => {
    await assertSucceeds(updateDoc(doc(as('morador'), 'lostFound/l1'), { status: 'devolvido' }));
    await assertSucceeds(updateDoc(doc(as('admin'), 'lostFound/l1'), { status: 'aberto' }));
    await assertFails(updateDoc(doc(as('morador'), 'lostFound/l1'), { title: 'Outro' }));
  });

  it('outro morador não apaga o item', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'residents/vizinho'), { name: 'V', unit: 'Rua 4', role: 'resident', active: true }),
    );
    await assertFails(deleteDoc(doc(as('vizinho'), 'lostFound/l1')));
    await assertSucceeds(deleteDoc(doc(as('admin'), 'lostFound/l1')));
  });
});

describe('votos nas sugestões', () => {
  it('morador vota "gostei" ou "não gostei" com o próprio id', async () => {
    await assertSucceeds(
      setDoc(doc(as('morador'), 'suggestions/s1/votes/morador'), { value: -1, createdAt: serverTimestamp() }),
    );
  });

  it('não pode votar por outra pessoa nem com valor inválido', async () => {
    await assertFails(setDoc(doc(as('morador'), 'suggestions/s1/votes/admin'), { value: 1, createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as('morador'), 'suggestions/s1/votes/morador'), { value: 5, createdAt: serverTimestamp() }));
  });

  it('o app não altera o total de votos diretamente', async () => {
    await assertFails(updateDoc(doc(as('morador'), 'suggestions/s1'), { voteCount: 100 }));
  });
});

describe('privacidade dos moradores', () => {
  it('morador lê só o próprio perfil; a diretoria lê todos', async () => {
    await assertSucceeds(getDoc(doc(as('morador'), 'residents/morador')));
    await assertFails(getDoc(doc(as('morador'), 'residents/vizinha')));
    await assertSucceeds(getDoc(doc(as('admin'), 'residents/vizinha')));
  });

  it('pendência: só o próprio morador e a diretoria veem, e ninguém grava pelo app', async () => {
    await assertSucceeds(getDoc(doc(as('morador'), 'billing/morador')));
    await assertSucceeds(getDoc(doc(as('admin'), 'billing/morador')));
    await assertFails(getDoc(doc(as('vizinha'), 'billing/morador')));
    await assertFails(setDoc(doc(as('admin'), 'billing/vizinha'), { delinquent: true }));
    await assertFails(deleteDoc(doc(as('morador'), 'billing/morador')));
  });

  it('cada morador lê só o próprio voto (voto anônimo)', async () => {
    await assertFails(getDoc(doc(as('morador'), 'suggestions/s1/votes/admin')));
    await assertSucceeds(getDoc(doc(as('admin'), 'suggestions/s1/votes/admin')));
  });
});

describe('enquetes', () => {
  const nova = (extra: Record<string, unknown> = {}) => ({
    type: 'enquete',
    title: 'Qual o melhor dia para o mutirão?',
    description: '',
    status: 'aberta',
    voteCount: 0,
    downCount: 0,
    options: ['Sábado', 'Domingo'],
    multiple: false,
    optionCounts: [0, 0],
    authorId: 'morador',
    authorName: 'Morador',
    createdAt: serverTimestamp(),
    ...extra,
  });
  let seq = 0;
  const criar = (data: Record<string, unknown>) => setDoc(doc(as('morador'), `suggestions/nova${++seq}`), data);

  it('morador cria uma enquete válida', async () => {
    await assertSucceeds(criar(nova()));
    await assertSucceeds(criar(nova({ options: Array.from({ length: 10 }, (_, i) => `Opção ${i}`), optionCounts: Array(10).fill(0), multiple: true })));
  });

  it('recusa enquete com opções de menos, de mais, vazias ou totais adulterados', async () => {
    await assertFails(criar(nova({ options: ['Só uma'], optionCounts: [0] })));
    await assertFails(criar(nova({ options: Array.from({ length: 11 }, (_, i) => `${i}`), optionCounts: Array(11).fill(0) })));
    await assertFails(criar(nova({ options: ['Sábado', ''] })));
    await assertFails(criar(nova({ optionCounts: [5, 0] })));
    await assertFails(criar(nova({ multiple: 'sim' })));
    await assertFails(criar(nova({ type: 'outro' })));
  });

  it('sugestão comum não pode levar opções de enquete', async () => {
    await assertFails(criar(nova({ type: 'sugestao' })));
    const { options: _o, multiple: _m, optionCounts: _c, ...sugestao } = nova({ type: 'sugestao' });
    await assertSucceeds(criar(sugestao));
  });

  it('vota em uma opção, ou em várias quando a enquete permite', async () => {
    const votar = (id: string, choices: unknown) =>
      setDoc(doc(as('morador'), `suggestions/${id}/votes/morador`), { choices, createdAt: serverTimestamp() });
    await assertSucceeds(votar('e1', [1]));
    await assertFails(votar('e1', [0, 1]));
    await assertSucceeds(votar('e2', [0, 2]));
    await assertFails(votar('e2', [0, 0]));
    await assertFails(votar('e2', []));
    await assertFails(votar('e2', ['a']));
    await assertFails(votar('e3', [0])); // encerrada
    await assertFails(
      setDoc(doc(as('morador'), 'suggestions/e1/votes/morador'), { value: 1, createdAt: serverTimestamp() }),
    );
    await assertFails(
      setDoc(doc(as('morador'), 'suggestions/s1/votes/morador'), { choices: [0], createdAt: serverTimestamp() }),
    );
  });

  it('o autor ou a diretoria encerram a enquete; outros não', async () => {
    await assertFails(updateDoc(doc(as('vizinha'), 'suggestions/e1'), { status: 'encerrada' }));
    await assertSucceeds(updateDoc(doc(as('morador'), 'suggestions/e1'), { status: 'encerrada' }));
    await assertSucceeds(updateDoc(doc(as('admin'), 'suggestions/e1'), { status: 'aberta' }));
    await assertFails(updateDoc(doc(as('admin'), 'suggestions/e1'), { status: 'aprovada' }));
    await assertFails(updateDoc(doc(as('morador'), 'suggestions/e1'), { optionCounts: [9, 9, 9] }));
  });
});
