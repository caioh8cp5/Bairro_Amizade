import { router, useFocusEffect } from 'expo-router';
import { collection, orderBy, query } from 'firebase/firestore';
import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Alert, Pressable, Text, View } from 'react-native';
import { api, Invite } from '@/lib/api';
import { shareInvite } from '@/lib/share';
import { useResident } from '@/lib/auth';
import { db } from '@/lib/firebase';
import { errorMessage } from '@/lib/format';
import { useLiveQuery } from '@/lib/hooks';
import type { Billing, Resident } from '@/lib/types';
import { Badge, Body, Button, Card, Chip, Empty, ErrorBox, IconText, Loading, s, Screen } from '@/ui/components';
import { colors, space } from '@/ui/theme';

/** Gestão da whitelist (RF01): convites pendentes e moradores cadastrados. */
export default function Admin() {
  const me = useResident();
  const [tab, setTab] = useState<'convites' | 'moradores'>('convites');
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const residents = useLiveQuery<Resident>(() => query(collection(db, 'residents'), orderBy('name')), []);
  const billing = useLiveQuery<Billing>(() => collection(db, 'billing'), []);
  const delinquent = new Set(billing.items.filter((b) => b.delinquent).map((b) => b.id));
  const [onlyPending, setOnlyPending] = useState(false);
  const shown = onlyPending ? residents.items.filter((r) => delinquent.has(r.id)) : residents.items;
  const iAmPresident = me.president === true;

  const loadInvites = useCallback(() => {
    setError(null);
    api
      .listInvites()
      .then(setInvites)
      .catch((e) => {
        setInvites([]);
        setError(errorMessage(e));
      });
  }, []);
  useFocusEffect(loadInvites);

  function cancelar(inv: Invite) {
    Alert.alert('Cancelar convite?', inv.code, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Cancelar convite',
        style: 'destructive',
        onPress: () =>
          api
            .deleteInvite(inv.code)
            .then(loadInvites)
            .catch((e) => Alert.alert('Erro', errorMessage(e))),
      },
    ]);
  }

  function passar(r: Resident) {
    Alert.alert(
      'Passar a presidência?',
      `${r.name} vira a presidência (e administrador). Você continua como administrador, mas deixa de poder promover ou remover administradores.`,
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Passar',
          style: 'destructive',
          onPress: () => api.transferPresidency(r.id).catch((e) => Alert.alert('Erro', errorMessage(e))),
        },
      ],
    );
  }

  function alterar(
    r: Resident,
    change: { active?: boolean; role?: 'resident' | 'admin'; delinquent?: boolean },
    msg: string,
  ) {
    Alert.alert(msg, r.name, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Confirmar',
        onPress: () => api.updateResident(r.id, change).catch((e) => Alert.alert('Erro', errorMessage(e))),
      },
    ]);
  }

  const pending = (invites ?? []).filter((i) => !i.used);

  return (
    <Screen>
      <View style={s.row}>
        <Chip label={`Convites pendentes (${pending.length})`} selected={tab === 'convites'} onPress={() => setTab('convites')} />
        <Chip
          label={`Moradores (${residents.items.length})`}
          selected={tab === 'moradores'}
          onPress={() => setTab('moradores')}
        />
      </View>
      <ErrorBox text={error ?? residents.error ?? billing.error} />

      {tab === 'convites' && (
        <>
          <Button label="Gerar convite" icon="ticket-outline" onPress={() => router.push('/admin/convite-novo')} />
          {invites === null && <Loading />}
          {invites !== null && pending.length === 0 && <Empty icon="ticket-outline" text="Nenhum convite pendente." />}
          {pending.map((inv) => (
            <Card key={inv.code}>
              {inv.role === 'admin' && (
                <Badge label="ADMIN" icon="shield-checkmark" color={colors.primary} bg={colors.primaryLight} />
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text selectable style={{ fontSize: 24, fontWeight: '800', letterSpacing: 2 }}>
                  {inv.code}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copiar código"
                  hitSlop={12}
                  onPress={async () => {
                    await Clipboard.setStringAsync(inv.code);
                    Alert.alert('Copiado', `${inv.code} copiado. Cole numa mensagem para o morador.`);
                  }}>
                  <Ionicons name="copy-outline" size={26} color={colors.primary} />
                </Pressable>
              </View>
              {!!inv.note && <IconText icon="document-text-outline">{inv.note}</IconText>}
              <View style={{ flexDirection: 'row', gap: space(1), marginTop: space(1) }}>
                <Button
                  label="Enviar"
                  icon="share-social-outline"
                  variant="secondary"
                  onPress={() => shareInvite(inv.code)}
                  style={{ flex: 1 }}
                />
                <Button label="Cancelar" variant="ghost" onPress={() => cancelar(inv)} style={{ flex: 1 }} />
              </View>
            </Card>
          ))}
        </>
      )}

      {tab === 'moradores' && (
        <>
          <Body muted>
            {iAmPresident
              ? 'Você é a presidência: só você promove ou remove administradores.'
              : 'Administradores cuidam dos moradores. Promover ou remover administradores é com a presidência.'}
          </Body>
          <View style={s.row}>
            <Chip label="Todos" selected={!onlyPending} onPress={() => setOnlyPending(false)} />
            <Chip
              label={`Com pendência (${delinquent.size})`}
              icon="alert-circle-outline"
              color={colors.accent}
              selected={onlyPending}
              onPress={() => setOnlyPending(true)}
            />
          </View>
          {residents.loading ? (
            <Loading />
          ) : (
            shown.map((r) => {
              const pending = delinquent.has(r.id);
              const canManageAccess = !r.president && (r.role !== 'admin' || iAmPresident);
              return (
                <Card key={r.id} style={!r.active && { opacity: 0.65 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                    {r.president ? (
                      <Badge label="PRESIDÊNCIA" icon="star" color={colors.primary} bg={colors.primaryLight} />
                    ) : (
                      r.role === 'admin' && (
                        <Badge label="ADMIN" icon="shield-checkmark" color={colors.primary} bg={colors.primaryLight} />
                      )
                    )}
                    {!r.active && <Badge label="BLOQUEADO" icon="lock-closed" color={colors.danger} bg={colors.dangerLight} />}
                    {pending && <Badge label="INADIMPLENTE" icon="alert-circle" color={colors.accent} bg="#FFF4E0" />}
                  </View>
                  <Text style={s.cardTitle}>{r.name}</Text>
                  <IconText icon="home-outline">{r.unit}</IconText>
                  <IconText icon="mail-outline">{r.email}</IconText>
                  {r.id !== me.id && (
                    <>
                      <Button
                        label={pending ? 'Marcar como adimplente' : 'Marcar como inadimplente'}
                        icon={pending ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                        variant="secondary"
                        style={{ marginTop: space(1) }}
                        onPress={() =>
                          alterar(
                            r,
                            { delinquent: !pending },
                            pending
                              ? 'Marcar como adimplente? O morador recebe uma notificação de que está em dia.'
                              : 'Marcar como inadimplente? O morador recebe uma notificação discreta e vê um aviso no app. Só a diretoria sabe.',
                          )
                        }
                      />
                      {(canManageAccess || (iAmPresident && !r.president)) && (
                        <View style={{ flexDirection: 'row', gap: space(1) }}>
                          {canManageAccess &&
                            (r.active ? (
                              <Button
                                label="Bloquear"
                                variant="danger"
                                style={{ flex: 1 }}
                                onPress={() => alterar(r, { active: false }, 'Bloquear acesso deste morador?')}
                              />
                            ) : (
                              <Button
                                label="Reativar"
                                style={{ flex: 1 }}
                                onPress={() => alterar(r, { active: true }, 'Reativar acesso deste morador?')}
                              />
                            ))}
                          {iAmPresident && !r.president && (
                            <Button
                              label={r.role === 'admin' ? 'Tirar admin' : 'Tornar admin'}
                              variant="ghost"
                              style={{ flex: 1 }}
                              onPress={() =>
                                alterar(
                                  r,
                                  { role: r.role === 'admin' ? 'resident' : 'admin' },
                                  r.role === 'admin'
                                    ? 'Remover permissão de administrador?'
                                    : 'Dar permissão de administrador?',
                                )
                              }
                            />
                          )}
                        </View>
                      )}
                      {iAmPresident && r.active && (
                        <Button label="Passar a presidência" icon="star-outline" variant="ghost" onPress={() => passar(r)} />
                      )}
                    </>
                  )}
                </Card>
              );
            })
          )}
          {!residents.loading && shown.length === 0 && (
            <Empty icon="checkmark-done-outline" text="Nenhum morador com pendência." />
          )}
        </>
      )}
    </Screen>
  );
}
