import { useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, Notice } from '../../components/ui';
import { fetchReceipt } from '../../lib/data';
import { buildReceipt, receiptText, type ReceiptData } from '../../lib/escpos';
import { loadSettings, printBytes, printingSupported, type PrinterSettings } from '../../lib/printer';
import { c, r } from '../../lib/theme';

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<ReceiptData | null>(null);
  const [settings, setSettings] = useState<PrinterSettings>({ printer: null, width: 32 });
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadSettings().then(s => { if (alive) setSettings(s); });
    fetchReceipt(String(id), null)
      .then(d => { if (alive) setData(d); })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Gagal memuat struk.'); });
    return () => { alive = false; };
  }, [id]);

  const print = async () => {
    if (!data) return;
    if (!settings.printer) { setMsg({ kind: 'error', text: 'Pilih printer dulu di tab Pengaturan.' }); return; }
    setPrinting(true); setMsg(null);
    try { await printBytes(settings.printer, buildReceipt(data, settings.width)); setMsg({ kind: 'ok', text: 'Struk dikirim ke printer.' }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Gagal mencetak.' }); }
    setPrinting(false);
  };

  const share = async () => { if (data) await Share.share({ message: receiptText(data, 32) }); };

  if (error) return <View style={{ padding: 16 }}><Notice>{error}</Notice></View>;
  if (!data) return <Text style={{ textAlign: 'center', padding: 32, color: c.muted }}>Memuat…</Text>;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <View style={s.paper}>
        <Text testID="receipt-text" style={s.mono}>{receiptText(data, 32)}</Text>
      </View>
      <View style={{ gap: 8, marginTop: 16 }}>
        <Button testID="print-btn" label={printingSupported ? (settings.printer ? `Cetak ke ${settings.printer.name}` : 'Cetak (pilih printer dulu)') : 'Cetak (hanya Android)'} onPress={print} loading={printing} disabled={!printingSupported} />
        <Button label="Bagikan sebagai teks" variant="ghost" onPress={share} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  paper: { backgroundColor: c.card, borderRadius: r.md, padding: 16, borderWidth: 1, borderColor: c.line },
  mono: { fontFamily: 'monospace', fontSize: 12, color: c.ink, lineHeight: 17 },
});
