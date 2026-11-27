import { router, Stack, useLocalSearchParams } from 'expo-router';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { Alert, Text, View } from 'react-native';
import { useResident } from '@/lib/auth';
import { db } from '@/lib/firebase';
import { errorMessage, formatDate } from '@/lib/format';
import { useLiveDoc } from '@/lib/hooks';
import { IDEA_STATUSES, POLL_STATUSES, Suggestion, SUGGESTION_STATUS, SuggestionStatus } from '@/lib/types';
import { Body, Button, Card, Chip, Empty, Loading, s, Screen, Title } from '@/ui/components';
import { PollOptions } from '@/ui/poll';
import { VoteButtons } from '@/ui/vote-button';
import { space } from '@/ui/theme';

export default function IdeiaDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useResident();
  const item = useLiveDoc<Suggestion>(() => doc(db, 'suggestions', id), [id]);

  if (item === undefined) return <Loading />;
  if (item === null) return <Empty icon="bulb-outline" text="Sugestão removida." />;

  const isPoll = item.type === 'enquete';
  const isAdmin = me.role === 'admin';
  const isAuthor = item.authorId === me.id;
  const canDelete = isAdmin || isAuthor;

  const setStatus = (status: SuggestionStatus) =>
    updateDoc(doc(db, 'suggestions', id), { status }).catch((e) => Alert.alert('Erro', errorMessage(e)));

  const excluir = () =>
    Alert.alert(isPoll ? 'Excluir enquete?' : 'Excluir sugestão?', item.title, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'suggestions', id));
            router.back();
          } catch (e) {
            Alert.alert('Erro', errorMessage(e));
          }
        },
      },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: isPoll ? 'Enquete' : 'Sugestão' }} />
      <Title>{item.title}</Title>
      {isPoll ? (
        <View style={{ marginBottom: space(2) }}>
          <PollOptions poll={item} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), marginBottom: space(2) }}>
          <VoteButtons suggestion={item} large direction="row" />
          <Body muted style={{ flex: 1 }}>
            Toque para votar. Tocar de novo retira o voto.
          </Body>
        </View>
      )}
      <Body muted>
        {SUGGESTION_STATUS[item.status]} · por {item.authorName} em {formatDate(item.createdAt, false)}
      </Body>
      {!!item.description && (
        <Card style={{ marginTop: space(2) }}>
          <Body>{item.description}</Body>
        </Card>
      )}

      {isAdmin && (
        <Card>
          <Text style={s.cardTitle}>Situação (administração)</Text>
          <View style={s.row}>
            {(isPoll ? POLL_STATUSES : IDEA_STATUSES).map((st) => (
              <Chip key={st} label={SUGGESTION_STATUS[st]} selected={item.status === st} onPress={() => setStatus(st)} />
            ))}
          </View>
        </Card>
      )}
      {isPoll && isAuthor && !isAdmin && (
        <Button
          label={item.status === 'aberta' ? 'Encerrar enquete' : 'Reabrir enquete'}
          icon={item.status === 'aberta' ? 'lock-closed-outline' : 'lock-open-outline'}
          variant="secondary"
          onPress={() => setStatus(item.status === 'aberta' ? 'encerrada' : 'aberta')}
        />
      )}
      {canDelete && <Button label={isPoll ? 'Excluir enquete' : 'Excluir sugestão'} variant="danger" onPress={excluir} />}
    </Screen>
  );
}
