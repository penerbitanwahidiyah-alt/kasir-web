import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Empty, Notice, text } from '../../components/ui';
import { fetchTransactions, type TxRow } from '../../lib/data';
import { rupiah, tanggal } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import { c, r } from '../../lib/theme';

const PAGE = 30;

export default function Riwayat() {
  const router = useRouter();
  const { profile } = useAuth();
  const showOrg = profile?.role === 'super_admin';
  const [rows, setRows] = useState<TxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const first = await fetchTransactions(PAGE);
      setRows(first); setDone(first.length < PAGE); setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memuat riwayat.'); }
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const loadMore = async () => {
    if (more || done || rows.length === 0) return;
    setMore(true);
    try {
      const next = await fetchTransactions(PAGE, rows[rows.length - 1].created_at);
      setRows(prev => [...prev, ...next.filter(n => !prev.some(p => p.id === n.id))]);
      setDone(next.length < PAGE);
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memuat.'); }
    setMore(false);
  };

  return (
    <FlatList
      data={rows}
      keyExtractor={t => t.id}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
      ListHeaderComponent={error ? <Notice>{error}</Notice> : undefined}
      ListEmptyComponent={loading ? undefined : <Empty>Belum ada transaksi.</Empty>}
      ListFooterComponent={rows.length > 0 && !done ? <Button label="Muat lebih banyak" variant="ghost" onPress={loadMore} loading={more} /> : undefined}
      renderItem={({ item: t }) => (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: t.id } })} style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={text.strong}>{rupiah(t.total_amount)}</Text>
            <Text style={text.muted}>{tanggal(t.created_at)} · #{t.id.slice(0, 8).toUpperCase()}</Text>
            {showOrg && t.org_name && <Text style={text.muted}>{t.org_name}</Text>}
          </View>
          {t.status !== 'completed' && <Text style={s.cancel}>Dibatalkan</Text>}
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: r.md, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: c.line },
  cancel: { color: c.danger, fontWeight: '600' },
});
