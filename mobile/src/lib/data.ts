import { supabase } from './supabase';
import { isNetworkError, UnknownOutcomeError } from './errors';
import type { Product } from './cart';
import type { ReceiptData } from './escpos';

export type Org = { id: string; name: string };

export async function fetchOrganizations(): Promise<Org[]> {
  const { data, error } = await supabase.from('organizations').select('id, name').order('name');
  if (error) throw new Error(error.message);
  return (data ?? []) as Org[];
}

const PAGE = 1000; // batas baris per permintaan PostgREST

/** Semua produk aktif milik organisasi, dibaca per halaman supaya tidak terpotong di 1000 baris. */
export async function fetchProducts(organizationId: string): Promise<Product[]> {
  const all: Product[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('products')
      .select('id, name, sku, price, stock, organization_id')
      .eq('organization_id', organizationId)
      .eq('active', true)
      .order('name')
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []).map(r => ({ ...r, price: Number(r.price) })) as Product[];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

/** Panggil RPC server. Harga dihitung server dari database, bukan dari aplikasi. */
export async function createTransaction(items: { product_id: string; quantity: number }[], paid: number): Promise<string> {
  const { data, error } = await supabase.rpc('create_transaction', { p_items: items, p_payment_amount: paid });
  if (error) throw isNetworkError(error) ? new UnknownOutcomeError() : new Error(error.message);
  return data as string;
}

export type TxRow = { org_name: string | null; id: string; total_amount: number; payment_amount: number; change_given: number; status: string; created_at: string };

export async function fetchTransactions(limit = 50, before?: string): Promise<TxRow[]> {
  let q = supabase
    .from('transactions')
    .select('id, total_amount, payment_amount, change_given, status, created_at, organizations(name)')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map(({ organizations, ...r }) => ({
    ...r,
    org_name: (organizations as unknown as { name: string } | null)?.name ?? null,
    total_amount: Number(r.total_amount),
    payment_amount: Number(r.payment_amount),
    change_given: Number(r.change_given),
  })) as TxRow[];
}

/** Rincian satu transaksi, dalam bentuk siap cetak. */
export async function fetchReceipt(id: string, cashier: string | null): Promise<ReceiptData> {
  const { data, error } = await supabase
    .from('transactions')
    .select('id, total_amount, payment_amount, change_given, created_at, organizations(name), transaction_items(quantity, unit_price, total_price, products(name))')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Transaksi tidak ditemukan.');
  const org = data.organizations as unknown as { name: string } | null;
  const items = (data.transaction_items as unknown as { quantity: number; unit_price: number; total_price: number; products: { name: string } | null }[]) ?? [];
  return {
    storeName: org?.name ?? 'Toko',
    id: data.id,
    createdAt: data.created_at as string,
    cashier,
    items: items.map(i => ({ name: i.products?.name ?? 'Produk', qty: i.quantity, unitPrice: Number(i.unit_price), total: Number(i.total_price) })),
    total: Number(data.total_amount),
    paid: Number(data.payment_amount),
    change: Number(data.change_given),
  };
}
