import { Ionicons } from '@expo/vector-icons';
import { doc } from 'firebase/firestore';
import { Text, View } from 'react-native';
import { useResident } from '@/lib/auth';
import { db } from '@/lib/firebase';
import { useLiveDoc } from '@/lib/hooks';
import type { Billing } from '@/lib/types';
import { colors, font, space } from './theme';

/**
 * Aviso fixo para o morador com pendência (inadimplência) com a associação.
 * Só ele e a diretoria conseguem ler billing/{uid} (regras do Firestore);
 * o aviso some sozinho quando a diretoria marca como regularizado.
 */
export function PendingNotice() {
  const me = useResident();
  const billing = useLiveDoc<Billing>(() => doc(db, 'billing', me.id), [me.id]);
  if (!billing?.delinquent) return null;

  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: 'row',
        gap: space(1.5),
        alignItems: 'center',
        backgroundColor: '#FFF4E0',
        borderColor: colors.accent,
        borderWidth: 2,
        borderRadius: 12,
        padding: space(2),
        marginBottom: space(2),
      }}>
      <Ionicons name="alert-circle" size={32} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: font.body, fontWeight: '800', color: colors.text }}>Pendência com a associação</Text>
        <Text style={{ fontSize: font.small + 1, color: colors.text, marginTop: 2 }}>
          Consta uma pendência no seu cadastro. Procure a diretoria para regularizar. Você continua usando o app
          normalmente.
        </Text>
      </View>
    </View>
  );
}
