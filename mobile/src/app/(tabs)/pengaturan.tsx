import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, text } from '../../components/ui';
import { useAuth, type Role } from '../../lib/auth';
import { buildTestPage } from '../../lib/escpos';
import { listPairedPrinters, loadSettings, printBytes, printingSupported, saveSettings, type PrinterSettings, type SavedPrinter } from '../../lib/printer';
import { c, r } from '../../lib/theme';

const roleLabel: Record<Role, string> = { super_admin: 'Super Admin', admin: 'Admin', cashier: 'Kasir' };

export default function Pengaturan() {
  const { profile, signOut } = useAuth();
  const [settings, setSettings] = useState<PrinterSettings>({ printer: null, width: 32 });
  const [paired, setPaired] = useState<SavedPrinter[] | null>(null);
  const [busy, setBusy] = useState<'scan' | 'test' | null>(null);
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  useEffect(() => { void loadSettings().then(setSettings); }, []);

  const update = useCallback(async (next: PrinterSettings) => { setSettings(next); await saveSettings(next); }, []);

  const scan = async () => {
    setBusy('scan'); setMsg(null);
    try {
      const list = await listPairedPrinters();
      setPaired(list);
      if (list.length === 0) setMsg({ kind: 'error', text: 'Belum ada perangkat yang dipasangkan. Pasangkan printer dulu di Pengaturan Bluetooth Android, lalu coba lagi.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Gagal membaca perangkat.' }); }
    setBusy(null);
  };

  const test = async () => {
    if (!settings.printer) return;
    setBusy('test'); setMsg(null);
    try { await printBytes(settings.printer, buildTestPage(settings.width)); setMsg({ kind: 'ok', text: 'Halaman tes dikirim ke printer.' }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Gagal mencetak.' }); }
    setBusy(null);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <View style={s.card}>
        <Text style={text.muted}>Masuk sebagai</Text>
        <Text style={text.strong}>{profile?.email}</Text>
        <Text style={text.muted}>{profile ? roleLabel[profile.role] : ''}{profile?.organization_name ? ` · ${profile.organization_name}` : ''}</Text>
      </View>

      <Text style={[text.title, { marginTop: 8, marginBottom: 8 }]}>Printer struk</Text>
      {!printingSupported && <Notice kind="warn">Cetak Bluetooth hanya tersedia di aplikasi Android. Di perangkat ini struk bisa dibagikan sebagai teks.</Notice>}
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <View style={s.card}>
        <Text style={text.muted}>Printer terpilih</Text>
        <Text style={text.strong}>{settings.printer ? `${settings.printer.name} (${settings.printer.address})` : 'Belum dipilih'}</Text>

        <Text style={[text.muted, { marginTop: 12 }]}>Lebar kertas</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {([32, 48] as const).map(w => (
            <Pressable key={w} accessibilityRole="button" onPress={() => update({ ...settings, width: w })} style={[s.seg, settings.width === w && s.segOn]}>
              <Text style={{ color: settings.width === w ? c.brandInk : c.ink, fontWeight: '600' }}>{w === 32 ? '58 mm' : '80 mm'}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 8, marginTop: 16 }}>
          <Button label="Cari printer terpasang" variant="ghost" onPress={scan} loading={busy === 'scan'} disabled={!printingSupported} />
          <Button label="Cetak halaman tes" onPress={test} loading={busy === 'test'} disabled={!printingSupported || !settings.printer} />
        </View>
      </View>

      {paired && paired.length > 0 && (
        <View style={s.card}>
          <Text style={text.muted}>Pilih printer</Text>
          {paired.map(p => (
            <Pressable key={p.address} accessibilityRole="button" style={s.dev} onPress={() => { void update({ ...settings, printer: p }); setPaired(null); setMsg(null); }}>
              <Text style={text.strong}>{p.name}</Text>
              <Text style={text.muted}>{p.address}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Button label="Keluar" variant="danger" onPress={signOut} style={{ marginTop: 16 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: c.card, borderRadius: r.md, padding: 14, borderWidth: 1, borderColor: c.line, marginBottom: 12 },
  seg: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: c.line },
  segOn: { backgroundColor: c.brand, borderColor: c.brand },
  dev: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line },
});
