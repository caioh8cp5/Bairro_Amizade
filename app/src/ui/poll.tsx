import { Ionicons } from '@expo/vector-icons';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useResident } from '@/lib/auth';
import { db } from '@/lib/firebase';
import { errorMessage } from '@/lib/format';
import { useLiveDoc } from '@/lib/hooks';
import type { Suggestion } from '@/lib/types';
import { colors, font, space } from './theme';

type Vote = { id: string; choices?: number[] };

const votersLabel = (n: number) => `${n} ${n === 1 ? 'pessoa votou' : 'pessoas votaram'}`;

/**
 * Enquete estilo WhatsApp com voto anônimo: o voto fica em
 * suggestions/{id}/votes/{uid} (choices = índices das opções), que só o próprio
 * morador consegue ler. Os totais por opção são somados no servidor
 * (Cloud Function onVoteWritten), então todos veem apenas os números.
 */
export function PollOptions({ poll }: { poll: Suggestion }) {
  const me = useResident();
  const vote = useLiveDoc<Vote>(() => doc(db, 'suggestions', poll.id, 'votes', me.id), [poll.id, me.id]);
  const [busy, setBusy] = useState(false);
  const mine = vote?.choices ?? [];
  const open = poll.status === 'aberta';
  const options = poll.options ?? [];
  const counts = poll.optionCounts ?? [];
  const total = poll.voteCount ?? 0;

  async function toggle(i: number) {
    if (!open || busy || vote === undefined) return;
    const next = poll.multiple
      ? mine.includes(i)
        ? mine.filter((x) => x !== i)
        : [...mine, i].sort((a, b) => a - b)
      : mine.includes(i)
        ? []
        : [i];
    setBusy(true);
    try {
      const ref = doc(db, 'suggestions', poll.id, 'votes', me.id);
      if (next.length === 0) await deleteDoc(ref);
      else await setDoc(ref, { choices: next, createdAt: serverTimestamp() });
    } catch (e) {
      Alert.alert('Erro', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space(1.5) }}>
      <Text style={{ fontSize: font.small + 1, color: colors.muted }}>
        {open
          ? `${poll.multiple ? 'Escolha uma ou mais opções' : 'Escolha uma opção'}. Toque de novo para desmarcar.`
          : 'Enquete encerrada. Veja o resultado:'}
      </Text>
      {options.map((label, i) => {
        const selected = mine.includes(i);
        const count = counts[i] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const icon = poll.multiple
          ? selected
            ? 'checkbox'
            : 'square-outline'
          : selected
            ? 'radio-button-on'
            : 'radio-button-off';
        return (
          <Pressable
            key={i}
            onPress={() => toggle(i)}
            disabled={!open || busy || vote === undefined}
            accessibilityRole={poll.multiple ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: selected, disabled: !open }}
            accessibilityLabel={`${label}: ${count} votos, ${pct} por cento${selected ? ', seu voto' : ''}`}
            style={({ pressed }) => ({
              borderWidth: 2,
              borderColor: selected ? colors.primary : colors.border,
              borderRadius: 12,
              backgroundColor: '#fff',
              padding: space(1.5),
              opacity: pressed || busy ? 0.75 : 1,
            })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
              <Ionicons name={icon} size={28} color={open || selected ? colors.primary : colors.muted} />
              <Text style={{ flex: 1, fontSize: font.body, color: colors.text, fontWeight: selected ? '700' : '400' }}>
                {label}
              </Text>
              <Text style={{ fontSize: font.body, fontWeight: '800', color: colors.primary }}>{count}</Text>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.primaryLight, marginTop: space(1) }}>
              <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
            </View>
          </Pressable>
        );
      })}
      <Text style={{ fontSize: font.small, color: colors.muted }}>
        {votersLabel(total)} · voto anônimo: ninguém vê em quem você votou
      </Text>
    </View>
  );
}

/** Quadrado usado na lista da aba Ideias para identificar uma enquete. */
export function PollBadge({ poll }: { poll: Suggestion }) {
  return (
    <View
      accessibilityLabel={`Enquete, ${votersLabel(poll.voteCount ?? 0)}`}
      style={{
        width: 58,
        minHeight: 58,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 4,
      }}>
      <Ionicons name="stats-chart" size={20} color={colors.primary} />
      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.primary }}>{poll.voteCount ?? 0}</Text>
    </View>
  );
}
