import { createClient } from '@supabase/supabase-js';
import { shrinkPhoto } from './images.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);
export const supabase = configured ? createClient(url, key) : null;

const messages = [
  [/invalid login credentials/i, 'Email atau kata sandi belum cocok.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Matikan "Confirm email" di Supabase atau buka email konfirmasinya.'],
  [/database error saving new user/i, 'Akun tidak bisa dibuat. Ruang ini hanya untuk dua akun, dan akun pasangan dibuat dari menu Akun Kita.'],
  [/user already registered/i, 'Email ini sudah punya akun.'],
  [/password should be at least/i, 'Kata sandi minimal 8 karakter.'],
  [/violates check constraint/i, 'Ada isian yang belum sesuai. Periksa panjang teks dan jumlahnya.'],
  [/row-level security|permission denied|jwt/i, 'Sesi login berakhir. Silakan masuk lagi.'],
  [/payload too large|exceeded the maximum allowed size/i, 'File terlalu besar, maksimal 500 KB.'],
  [/mime type .* is not supported/i, 'Jenis file tidak didukung.'],
  [/failed to fetch|network/i, 'Tidak tersambung ke server. Periksa internetmu.'],
];
const friendly = message => messages.find(([pattern]) => pattern.test(message))?.[1] || message || 'Terjadi kesalahan. Coba lagi.';
function check({ data, error }) {
  if (error) throw new Error(friendly(error.message));
  return data;
}
const uuid = () => crypto.randomUUID();
const extension = file => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf' })[file.type] || 'bin';
const removeFiles = async (bucket, paths) => { if (paths.length) await supabase.storage.from(bucket).remove(paths); };

/* ---------- Public site ---------- */

export async function loadPublic() {
  const [settings, memories, schedules] = await Promise.all([
    supabase.from('settings').select('names, anniversary, tagline, about').eq('id', 1).single(),
    supabase.from('memories').select('*').order('date', { ascending: false }),
    supabase.from('schedules').select('*').order('date').order('time'),
  ]);
  return { settings: check(settings), memories: check(memories), schedules: check(schedules) };
}

/* ---------- Accounts ---------- */

export async function loadSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { authenticated: false, needsSetup: !check(await supabase.rpc('app_state')).has_owner, user: null };
  const profile = check(await supabase.from('profiles').select('id, name, email').eq('id', session.user.id).maybeSingle());
  return { authenticated: true, needsSetup: false, user: profile || { id: session.user.id, name: session.user.email, email: session.user.email } };
}
export async function signIn({ email, password }) {
  check(await supabase.auth.signInWithPassword({ email, password }));
  return loadSession();
}
export async function setupOwner({ name, email, password }) {
  const data = check(await supabase.auth.signUp({ email, password, options: { data: { name } } }));
  if (!data.session) throw new Error('Akun dibuat, tapi email perlu dikonfirmasi dulu. Buka email konfirmasi, lalu masuk.');
  return loadSession();
}
export async function signOut() { check(await supabase.auth.signOut()); }

// Signing the partner up through a throwaway client keeps the current user signed in.
export async function createPartner({ name, email, password }) {
  check(await supabase.from('partner_invite').upsert({ id: 1, email }));
  const signup = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'antara-kita-partner-signup' } });
  check(await signup.auth.signUp({ email, password, options: { data: { name } } }));
  return { name, email };
}
export async function updateAccount(me, { name, current_password, password }) {
  if (password) {
    if (!current_password) throw new Error('Isi kata sandi lama untuk menggantinya.');
    if (password.length < 8) throw new Error('Kata sandi baru minimal 8 karakter.');
    const { error } = await supabase.auth.signInWithPassword({ email: me.email, password: current_password });
    if (error) throw new Error('Kata sandi lama belum cocok.');
    check(await supabase.auth.updateUser({ password }));
  }
  return check(await supabase.from('profiles').update({ name }).eq('id', me.id).select('id, name, email').single());
}

/* ---------- Memories, schedules, settings ---------- */

export const saveSettings = async values => check(await supabase.from('settings').update(values).eq('id', 1).select().single());

export async function uploadPhotos(files) {
  const media = [];
  try {
    for (const original of files) {
      const file = await shrinkPhoto(original);
      const path = `${uuid()}.${extension(file)}`;
      check(await supabase.storage.from('memories').upload(path, file, { contentType: file.type }));
      media.push({ path, url: supabase.storage.from('memories').getPublicUrl(path).data.publicUrl, type: 'image', name: original.name.slice(0, 255) });
    }
  } catch (error) {
    await removeFiles('memories', media.map(m => m.path));
    throw error;
  }
  return media;
}

export async function saveRecord(collection, item, values) {
  const query = item ? supabase.from(collection).update(values).eq('id', item.id) : supabase.from(collection).insert(values);
  const saved = check(await query.select().single());
  if (collection === 'memories' && item) {
    const kept = new Set(values.media.map(m => m.path));
    await removeFiles('memories', item.media.filter(m => m.path && !kept.has(m.path)).map(m => m.path));
  }
  return saved;
}
export async function deleteRecord(collection, item) {
  check(await supabase.from(collection).delete().eq('id', item.id));
  if (collection === 'memories') await removeFiles('memories', item.media.filter(m => m.path).map(m => m.path));
}

/* ---------- Household budget and finance ---------- */

export async function loadFinance() {
  const [users, budgets, transactions] = await Promise.all([
    supabase.from('profiles').select('id, name, email').order('created_at'),
    supabase.from('budget_plans').select('*').order('month'),
    supabase.from('transactions').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
  ]);
  const rows = check(transactions);
  // Receipts live in a private bucket: links are signed per visit and expire after an hour.
  const paths = rows.flatMap(t => t.attachments.map(a => a.path));
  const signed = paths.length ? check(await supabase.storage.from('finance').createSignedUrls(paths, 3600)) : [];
  const links = new Map(signed.map(s => [s.path, s.signedUrl]));
  return {
    users: check(users),
    budgets: check(budgets),
    transactions: rows.map(t => ({ ...t, files: t.attachments.map(a => ({ ...a, url: links.get(a.path) })) })),
  };
}

export const saveBudget = async (month, plan) => check(await supabase.from('budget_plans').upsert({ month, incomes: plan.incomes, allocations: plan.allocations }).select().single());
export const deleteBudget = async month => check(await supabase.from('budget_plans').delete().eq('month', month));

export async function saveTransaction(item, values, newFiles, keptIds) {
  const uploaded = [];
  try {
    for (const original of newFiles) {
      const file = await shrinkPhoto(original);
      const path = `${uuid()}.${extension(file)}`;
      check(await supabase.storage.from('finance').upload(path, file, { contentType: file.type }));
      uploaded.push({ id: uuid(), path, name: original.name.slice(0, 255), mime: file.type, size: file.size });
    }
    const kept = (item?.attachments || []).filter(a => keptIds.includes(a.id));
    const payload = { ...values, attachments: [...kept, ...uploaded] };
    const query = item ? supabase.from('transactions').update(payload).eq('id', item.id) : supabase.from('transactions').insert(payload);
    check(await query.select().single());
  } catch (error) {
    await removeFiles('finance', uploaded.map(a => a.path));
    throw error;
  }
  if (item) await removeFiles('finance', item.attachments.filter(a => !keptIds.includes(a.id)).map(a => a.path));
}
export async function deleteTransaction(item) {
  check(await supabase.from('transactions').delete().eq('id', item.id));
  await removeFiles('finance', item.attachments.map(a => a.path));
}
