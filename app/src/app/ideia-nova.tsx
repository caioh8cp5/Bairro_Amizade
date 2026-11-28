import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useResident } from '@/lib/auth';
import { db } from '@/lib/firebase';
import { errorMessage } from '@/lib/format';
import { POLL_MAX_OPTIONS } from '@/lib/types';
import { Body, Button, Chip, ErrorBox, Field, s, Screen } from '@/ui/components';
import { colors, font, space } from '@/ui/theme';

type Kind = 'sugestao' | 'enquete';

export default function NovaIdeia() {
  const me = useResident();
  const [kind, setKind] = useState<Kind>('sugestao');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multiple, setMultiple] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPoll = kind === 'enquete';
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const duplicated = new Set(filled.map((o) => o.toLowerCase())).size !== filled.length;
  const valid = title.trim().length >= 3 && (!isPoll || (filled.length >= 2 && !duplicated));

  // Igual ao WhatsApp: ao preencher a última opção, aparece um campo novo
  function setOption(i: number, text: string) {
    const next = [...options];
    next[i] = text;
    if (i === next.length - 1 && text.trim() && next.length < POLL_MAX_OPTIONS) next.push('');
    setOptions(next);
  }
  const removeOption = (i: number) => setOptions(options.filter((_, j) => j !== i));

  async function enviar() {
    setLoading(true);
    setError(null);
    try {
      const base = {
        type: kind,
        title: title.trim(),
        description: description.trim(),
        status: 'aberta',
        voteCount: 0,
        downCount: 0,
        authorId: me.id,
        authorName: me.name,
        createdAt: serverTimestamp(),
      };
      await addDoc(
        collection(db, 'suggestions'),
        isPoll ? { ...base, options: filled, multiple, optionCounts: filled.map(() => 0) } : base,
      );
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: isPoll ? 'Nova enquete' : 'Nova sugestão' }} />
      <View style={[s.row, { marginBottom: space(2) }]}>
        <Chip label="Sugestão" icon="bulb-outline" selected={!isPoll} onPress={() => setKind('sugestao')} />
        <Chip label="Enquete" icon="stats-chart-outline" selected={isPoll} onPress={() => setKind('enquete')} />
      </View>
      <Body muted style={{ marginBottom: space(2) }}>
        {isPoll
          ? 'Faça uma pergunta e dê opções para os vizinhos escolherem. O voto é anônimo: todos veem só os totais.'
          : 'Ex.: instalar lixeiras na praça, trocar lâmpadas da rua, mutirão de limpeza...'}
      </Body>
      <ErrorBox text={error} />
      <Field
        label={isPoll ? 'Pergunta' : 'Sua ideia (resumo)'}
        placeholder={isPoll ? 'Ex.: Qual o melhor dia para o mutirão?' : undefined}
        value={title}
        onChangeText={setTitle}
        maxLength={isPoll ? 200 : 120}
      />

      {isPoll && (
        <>
          <Text style={s.label}>Opções</Text>
          {options.map((opt, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(1) }}>
              <View style={{ flex: 1 }}>
                <Field label={`Opção ${i + 1}`} value={opt} onChangeText={(t) => setOption(i, t)} maxLength={100} />
              </View>
              {options.length > 2 && (
                <Pressable
                  onPress={() => removeOption(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remover opção ${i + 1}`}
                  hitSlop={8}
                  style={{ marginTop: 40 }}>
                  <Ionicons name="close-circle-outline" size={30} color={colors.muted} />
                </Pressable>
              )}
            </View>
          ))}
          {duplicated && <Text style={{ color: colors.danger, marginBottom: space(1) }}>Há opções repetidas.</Text>}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: space(2),
            }}>
            <Text style={{ fontSize: font.body, color: colors.text, flex: 1 }}>Permitir várias respostas</Text>
            <Switch
              value={multiple}
              onValueChange={setMultiple}
              accessibilityLabel="Permitir várias respostas"
              trackColor={{ true: colors.primary }}
            />
          </View>
        </>
      )}

      <Field
        label="Explique melhor (opcional)"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={2000}
      />
      <Button
        label={isPoll ? 'Criar enquete' : 'Enviar sugestão'}
        onPress={enviar}
        loading={loading}
        disabled={!valid}
      />
    </Screen>
  );
}
