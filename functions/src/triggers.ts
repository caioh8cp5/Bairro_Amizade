/**
 * Regras executadas pelos gatilhos do Firestore (ver index.ts).
 * Ficam separadas das funções do Firebase para poderem ser testadas
 * diretamente contra o emulador, sem depender do formato dos eventos.
 */
import { DocumentData, FieldValue, getFirestore } from 'firebase-admin/firestore';
import { buildKeywords } from './keywords';
import { formatMeetingDate, notifyResident, notifyResidents, short } from './push';

const db = () => getFirestore();

type Snap = { exists: boolean; get: (field: string) => unknown } | undefined;

/** Valor de um voto: 1 (gostei), -1 (não gostei) ou 0 (sem voto). Votos antigos sem "value" contam como 1. */
export function voteValue(snap: Snap): -1 | 0 | 1 {
  if (!snap?.exists) return 0;
  return snap.get('value') === -1 ? -1 : 1;
}

/** Quanto cada contador muda quando um voto passa de "before" para "after". */
export function voteDelta(before: -1 | 0 | 1, after: -1 | 0 | 1) {
  return {
    up: (after === 1 ? 1 : 0) - (before === 1 ? 1 : 0),
    down: (after === -1 ? 1 : 0) - (before === -1 ? 1 : 0),
  };
}

/**
 * Opções escolhidas num voto de enquete, já limpas: só índices válidos, sem
 * repetição, em ordem, e no máximo uma quando a enquete não aceita várias respostas.
 */
export function pollChoices(snap: Snap, optionCount: number, multiple: boolean): number[] {
  if (!snap?.exists) return [];
  const raw = snap.get('choices');
  if (!Array.isArray(raw)) return [];
  const valid = [...new Set(raw)]
    .filter((i): i is number => Number.isInteger(i) && i >= 0 && i < optionCount)
    .sort((x, y) => x - y);
  return multiple ? valid : valid.slice(0, 1);
}

/** Quanto cada opção muda e se o número de votantes sobe (+1), desce (-1) ou fica igual. */
export function pollDelta(before: number[], after: number[], optionCount: number) {
  const counts = Array.from(
    { length: optionCount },
    (_, i) => (after.includes(i) ? 1 : 0) - (before.includes(i) ? 1 : 0),
  );
  const voters = (after.length > 0 ? 1 : 0) - (before.length > 0 ? 1 : 0);
  return { counts, voters };
}

/** Atualiza os totais de uma enquete numa transação (o voto é anônimo: só os totais ficam visíveis). */
async function applyPollVote(id: string, before: Snap, after: Snap): Promise<boolean> {
  const ref = db().doc(`suggestions/${id}`);
  return db().runTransaction(async (tx) => {
    const poll = await tx.get(ref);
    if (!poll.exists) return false;
    const options = poll.get('options');
    const n = Array.isArray(options) ? options.length : 0;
    const multiple = poll.get('multiple') === true;
    const { counts, voters } = pollDelta(pollChoices(before, n, multiple), pollChoices(after, n, multiple), n);
    if (voters === 0 && counts.every((c) => c === 0)) return false;

    const current = poll.get('optionCounts');
    const optionCounts = counts.map((c, i) => Math.max(0, (Array.isArray(current) ? Number(current[i]) || 0 : 0) + c));
    tx.update(ref, { optionCounts, voteCount: FieldValue.increment(voters) });
    return true;
  });
}

/** Atualiza os totais da sugestão (👍/👎) ou da enquete. Retorna false se nada mudou. */
export async function applyVoteChange(suggestionId: string, before: Snap, after: Snap): Promise<boolean> {
  const suggestion = await db().doc(`suggestions/${suggestionId}`).get();
  if (suggestion.get('type') === 'enquete') return applyPollVote(suggestionId, before, after);

  const b = voteValue(before);
  const a = voteValue(after);
  if (a === b) return false;
  const { up, down } = voteDelta(b, a);
  await db()
    .doc(`suggestions/${suggestionId}`)
    .update({ voteCount: FieldValue.increment(up), downCount: FieldValue.increment(down) })
    .catch(() => null); // a sugestão pode ter sido apagada
  return true;
}

/** Soma (+1) ou subtrai (-1) uma confirmação de presença. */
export async function applyRsvpChange(meetingId: string, delta: 1 | -1): Promise<void> {
  await db()
    .doc(`meetings/${meetingId}`)
    .update({ goingCount: FieldValue.increment(delta) })
    .catch(() => null);
}

/**
 * Gera as palavras-chave da busca do mural (seção 3.2 do TCC).
 * Retorna as palavras novas, ou null se já estavam corretas (evita gravação em loop).
 */
export function keywordsToUpdate(data: DocumentData): string[] | null {
  const keywords = buildKeywords(data.title ?? '', data.description ?? '');
  const current = data.keywords;
  const same =
    Array.isArray(current) && current.length === keywords.length && keywords.every((k, i) => current[i] === k);
  return same ? null : keywords;
}

/** Monta e envia a notificação de um comunicado novo. */
export function notifyAnnouncement(data: DocumentData) {
  return notifyResidents({
    title: data.urgent ? `URGENTE: ${data.title}` : `Novo comunicado: ${data.title}`,
    body: short(String(data.body ?? '')),
    url: '/',
    exceptUid: data.authorId,
  });
}

/** Monta e envia a notificação de uma reunião nova. */
export function notifyMeeting(meetingId: string, data: DocumentData) {
  const when = data.date?.toDate ? formatMeetingDate(data.date.toDate()) : '';
  return notifyResidents({
    title: `Reunião marcada: ${data.title}`,
    body: [when, data.location].filter(Boolean).join(' · '),
    url: `/reuniao/${meetingId}`,
    exceptUid: data.authorId,
  });
}

/**
 * Avisa o próprio morador quando a diretoria marca ou retira uma pendência
 * (inadimplência). A mensagem é discreta e vai só para ele.
 */
export function notifyBillingChange(uid: string, wasDelinquent: boolean, isDelinquent: boolean) {
  if (isDelinquent === wasDelinquent) return Promise.resolve(0);
  return notifyResident(
    uid,
    isDelinquent
      ? {
          title: 'Aviso da associação',
          body: 'Consta uma pendência sua com a Associação de Moradores. Procure a diretoria para regularizar.',
          url: '/',
        }
      : {
          title: 'Pendência regularizada',
          body: 'Obrigado! Sua situação com a Associação de Moradores está em dia.',
          url: '/',
        },
  );
}
