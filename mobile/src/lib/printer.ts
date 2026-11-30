import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import type { PaperWidth } from './escpos';

// Modul native hanya ada di build Android (dev build / APK). Di Expo Go, iOS, dan web
// import-nya dilakukan malas dan gagal dengan pesan yang jelas, bukan membuat aplikasi crash.
type BtDevice = { name: string; address: string; write: (data: unknown, encoding?: string) => Promise<boolean>; disconnect: () => Promise<boolean>; isConnected: () => Promise<boolean> };
type BtModule = {
  isBluetoothEnabled: () => Promise<boolean>;
  requestBluetoothEnabled: () => Promise<boolean>;
  getBondedDevices: () => Promise<BtDevice[]>;
  connectToDevice: (address: string, options?: Record<string, unknown>) => Promise<BtDevice>;
  getConnectedDevice: (address: string) => Promise<BtDevice>;
};

export const printingSupported = Platform.OS === 'android';

function bt(): BtModule {
  if (!printingSupported) throw new Error('Cetak Bluetooth hanya tersedia di aplikasi Android.');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-bluetooth-classic');
    const m = (mod.default ?? mod) as BtModule | undefined;
    if (!m || typeof m.getBondedDevices !== 'function') throw new Error('modul kosong');
    return m;
  } catch {
    throw new Error('Modul Bluetooth tidak tersedia. Pakai development build (bukan Expo Go).');
  }
}

export type SavedPrinter = { name: string; address: string };
export type PrinterSettings = { printer: SavedPrinter | null; width: PaperWidth };

const KEY = 'printer.settings.v1';
const DEFAULTS: PrinterSettings = { printer: null, width: 32 };

export async function loadSettings(): Promise<PrinterSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const p = JSON.parse(raw);
    const printer = p?.printer && typeof p.printer.address === 'string' ? { name: String(p.printer.name ?? ''), address: p.printer.address } : null;
    return { printer, width: p?.width === 48 ? 48 : 32 };
  } catch {
    return DEFAULTS;
  }
}

export async function saveSettings(s: PrinterSettings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

/** Android 12+ butuh izin runtime BLUETOOTH_CONNECT; versi lama cukup izin manifest. */
async function ensurePermission(): Promise<void> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 31) return;
  const res = await PermissionsAndroid.request('android.permission.BLUETOOTH_CONNECT' as never);
  if (res !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Izin Bluetooth ditolak. Aktifkan di Pengaturan aplikasi.');
}

async function ensureEnabled(m: BtModule): Promise<void> {
  if (await m.isBluetoothEnabled()) return;
  const ok = await m.requestBluetoothEnabled();
  if (!ok) throw new Error('Bluetooth belum aktif.');
}

/** Printer yang sudah dipasangkan (paired) lewat pengaturan Bluetooth Android. */
export async function listPairedPrinters(): Promise<SavedPrinter[]> {
  const m = bt();
  await ensurePermission();
  await ensureEnabled(m);
  const devices = await m.getBondedDevices();
  return devices.map(d => ({ name: d.name || d.address, address: d.address })).sort((a, b) => a.name.localeCompare(b.name));
}

const CHUNK = 512; // printer murah punya buffer kecil; kirim bertahap

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Kirim byte ke printer: sambung -> tulis per potongan -> putus (selalu, bahkan saat gagal). */
export async function printBytes(printer: SavedPrinter, bytes: Uint8Array): Promise<void> {
  const m = bt();
  await ensurePermission();
  await ensureEnabled(m);
  const { Buffer } = require('buffer') as typeof import('buffer');
  let device: BtDevice | null = null;
  try {
    try {
      device = await m.connectToDevice(printer.address, { delimiter: '', charset: 'latin1' });
    } catch {
      throw new Error(`Tidak bisa tersambung ke ${printer.name}. Pastikan printer menyala, dekat, dan tidak dipakai perangkat lain.`);
    }
    for (let i = 0; i < bytes.length; i += CHUNK) {
      await device.write(Buffer.from(bytes.slice(i, i + CHUNK)));
      await sleep(30);
    }
    await sleep(300); // beri waktu printer menyelesaikan buffer sebelum koneksi ditutup
  } finally {
    if (device) { try { await device.disconnect(); } catch { /* sudah terputus */ } }
  }
}
