import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Empty, Notice, text } from '../../components/ui';
import { addToCart, changeQty, countOf, parseAmount, quickAmounts, toRpcItems, totalOf, type Cart, type Product } from '../../lib/cart';
import { createTransaction, fetchOrganizations, fetchProducts, type Org } from '../../lib/data';
import { number, rupiah } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import { c, r } from '../../lib/theme';

export default function Pos() {
  const { profile } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Kasir/admin terikat ke satu organisasi. Super admin (tanpa organisasi) memilihnya sendiri.
  const fixedOrg = profile?.organization_id ?? null;
  const canPickOrg = fixedOrg === null && profile?.role === 'super_admin';
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const orgId = fixedOrg ?? picked;

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<Cart>([]);
  const [open, setOpen] = useState(false);
  const [paidText, setPaidText] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // Tiap pemuatan bernomor; hanya pemuatan terbaru yang boleh menulis hasilnya. Tanpa ini,
  // respons lambat organisasi A bisa menimpa produk organisasi B yang baru dipilih.
  const reqId = useRef(0);
  const load = useCallback(async () => {
    const mine = ++reqId.current;
    if (!orgId) { setLoading(false); return; }
    try {
      const list = await fetchProducts(orgId);
      if (mine !== reqId.current) return;
      setProducts(list); setError(null);
    } catch (e) {
      if (mine !== reqId.current) return;
      setError(e instanceof Error ? e.message : 'Gagal memuat produk.');
    }
    setLoading(false);
  }, [orgId]);

  useEffect(() => {
    if (!canPickOrg) return;
    fetchOrganizations()
      .then(list => { setOrgs(list); setPicked(cur => cur ?? (list.length === 1 ? list[0].id : null)); })
      .catch(e => setError(e instanceof Error ? e.message : 'Gagal memuat organisasi.'));
  }, [canPickOrg]);

  // Ganti organisasi = mulai bersih: produk, keranjang, dan pencarian organisasi lama dibuang.
  useEffect(() => { setProducts([]); setCart([]); setQuery(''); setLoading(true); void load(); }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? products.filter(p => p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)) : products;
  }, [products, query]);

  const total = totalOf(cart);
  const paid = parseAmount(paidText);
  const short = paid < total;

  const openCheckout = () => { setPaidText(''); setPayError(null); setOpen(true); };

  const pay = async () => {
    if (short || cart.length === 0) return;
    setPaying(true); setPayError(null);
    try {
      const id = await createTransaction(toRpcItems(cart), paid);
      setOpen(false); setCart([]); setPaidText('');
      void load();
      router.push({ pathname: '/receipt/[id]', params: { id } });
    } catch (e) {
      setPayError(e instanceof Error ? e.message : 'Transaksi gagal.');
      void load(); // stok mungkin berubah; muat ulang supaya keranjang akurat
    }
    setPaying(false);
  };

  // Jika stok berubah sesudah dimuat ulang, jangan biarkan qty melebihi stok terbaru.
  useEffect(() => {
    setCart(prev => prev.flatMap(l => {
      const p = products.find(x => x.id === l.productId);
      if (!p || p.stock <= 0) return [];
      return [{ ...l, stock: p.stock, price: p.price, qty: Math.min(l.qty, p.stock) }];
    }));
  }, [products]);

  const orgPicker = canPickOrg ? (
    <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
      <Text style={[text.muted, { marginBottom: 6 }]}>Organisasi</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {orgs.map(o => (
          <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: o.id === picked }} onPress={() => setPicked(o.id)} style={[s.orgChip, o.id === picked && s.orgChipOn]}>
            <Text style={{ color: o.id === picked ? c.brandInk : c.ink, fontWeight: '600' }}>{o.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  ) : null;

  if (!orgId) {
    return (
      <View style={{ flex: 1 }}>
        {orgPicker}
        <View style={{ padding: 16 }}>
          {canPickOrg
            ? <Notice kind="warn">{orgs.length === 0 ? 'Belum ada organisasi. Buat dulu lewat aplikasi web.' : 'Pilih organisasi di atas untuk mulai bertransaksi.'}</Notice>
            : <Notice kind="warn">Akun ini belum terikat ke organisasi. Hubungi super admin.</Notice>}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {orgPicker}
      <View style={s.searchWrap}>
        <TextInput testID="search" style={s.search} value={query} onChangeText={setQuery} placeholder="Cari nama atau SKU" placeholderTextColor={c.muted} autoCorrect={false} />
      </View>
      {error && <View style={{ paddingHorizontal: 16 }}><Notice>{error}</Notice></View>}

      <FlatList
        data={shown}
        keyExtractor={p => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: cart.length ? 96 : 16 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={loading ? undefined : <Empty>{query ? 'Produk tidak ditemukan.' : 'Belum ada produk aktif.'}</Empty>}
        renderItem={({ item: p }) => {
          const inCart = cart.find(l => l.productId === p.id)?.qty ?? 0;
          const out = p.stock <= 0;
          return (
            <Pressable testID={`product-${p.name}`} disabled={out} onPress={() => setCart(cc => addToCart(cc, p))} style={({ pressed }) => [s.row, out && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}>
              <View style={{ flex: 1 }}>
                <Text style={text.strong}>{p.name}</Text>
                <Text style={text.muted}>{out ? 'Stok habis' : `Stok ${p.stock}`}{p.sku ? ` · ${p.sku}` : ''}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={text.strong}>{rupiah(p.price)}</Text>
                {inCart > 0 && <Text style={s.inCart}>× {inCart}</Text>}
              </View>
            </Pressable>
          );
        }}
      />

      {cart.length > 0 && (
        <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable testID="open-cart" accessibilityRole="button" onPress={openCheckout} style={s.barBtn}>
            <Text style={s.barText}>{countOf(cart)} item</Text>
            <Text style={s.barText}>Bayar · {rupiah(total)}</Text>
          </Pressable>
        </View>
      )}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[s.head, { paddingTop: insets.top + 8 }]}>
            <Text style={text.title}>Pembayaran</Text>
            <Button label="Tutup" variant="ghost" onPress={() => setOpen(false)} style={{ minHeight: 40 }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            {payError && <Notice>{payError}</Notice>}
            {cart.map(l => (
              <View key={l.productId} style={s.line}>
                <View style={{ flex: 1 }}>
                  <Text style={text.strong}>{l.name}</Text>
                  <Text style={text.muted}>{rupiah(l.price)} · stok {l.stock}</Text>
                </View>
                <View style={s.stepper}>
                  <Pressable accessibilityLabel={`Kurangi ${l.name}`} style={s.step} onPress={() => setCart(cc => changeQty(cc, l.productId, -1))}><Text style={s.stepText}>−</Text></Pressable>
                  <Text style={s.qty}>{l.qty}</Text>
                  <Pressable accessibilityLabel={`Tambah ${l.name}`} style={s.step} onPress={() => setCart(cc => changeQty(cc, l.productId, +1))}><Text style={s.stepText}>+</Text></Pressable>
                </View>
              </View>
            ))}
            {cart.length === 0 && <Empty>Keranjang kosong.</Empty>}

            <View style={s.sum}><Text style={text.muted}>Total</Text><Text style={s.big}>{rupiah(total)}</Text></View>

            <Text style={s.label}>Uang diterima</Text>
            <TextInput testID="paid" style={s.input} value={paidText ? number(paid) : ''} onChangeText={setPaidText} keyboardType="number-pad" placeholder="0" placeholderTextColor={c.muted} />
            <View style={s.quick}>
              {quickAmounts(total).map(a => (
                <Pressable key={a} style={s.chip} onPress={() => setPaidText(String(a))}><Text style={{ color: c.brand, fontWeight: '600' }}>{a === total ? 'Uang pas' : number(a)}</Text></Pressable>
              ))}
            </View>

            <View style={s.sum}>
              <Text style={text.muted}>{short ? 'Kurang' : 'Kembalian'}</Text>
              <Text style={[s.big, short && paid > 0 && { color: c.danger }]}>{rupiah(Math.abs(paid - total))}</Text>
            </View>

          </ScrollView>
          <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Button testID="pay-btn" label="Selesaikan Transaksi" onPress={pay} disabled={short || cart.length === 0} loading={paying} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  orgChip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.card },
  orgChipOn: { backgroundColor: c.brand, borderColor: c.brand },
  searchWrap: { padding: 16, paddingTop: 4 },
  search: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: r.md, paddingHorizontal: 14, minHeight: 46, fontSize: 16, color: c.ink },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: r.md, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: c.line, gap: 12 },
  inCart: { color: c.brand, fontWeight: '700', marginTop: 2 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line },
  barBtn: { backgroundColor: c.brand, borderRadius: r.md, minHeight: 52, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barText: { color: c.brandInk, fontWeight: '700', fontSize: 16 },
  foot: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: r.md, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: c.line },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, color: c.ink, lineHeight: 26 },
  qty: { minWidth: 28, textAlign: 'center', fontWeight: '700', color: c.ink, fontSize: 16 },
  sum: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 14 },
  big: { fontSize: 24, fontWeight: '800', color: c.ink },
  label: { color: c.ink, fontWeight: '600', marginBottom: 6 },
  input: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: r.md, paddingHorizontal: 14, minHeight: 52, fontSize: 22, fontWeight: '700', color: c.ink },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: c.brand, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
});
