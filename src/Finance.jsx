import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, FileText, Heart, Image as ImageIcon, LoaderCircle, Paperclip, Pencil, PiggyBank, Plus, ReceiptText, Search, Trash2, UploadCloud, UserRound, Users, Wallet, X } from 'lucide-react';
import { api, send, Dialog, EmptyState, PageHeading, formatDate, today } from './lib.jsx';
import './finance.css';

const MAX_AMOUNT = 999999999999;
const MAX_FILES = 5;
const FILE_TYPES = 'image/jpeg,image/png,image/gif,image/webp,application/pdf';
const incomeCategories = ['Gaji', 'Bonus', 'Usaha', 'Hadiah', 'Lainnya'];
const expenseCategories = ['Makan & Dapur', 'Belanja Bulanan', 'Listrik & Air', 'Internet & Pulsa', 'Transportasi', 'Kesehatan', 'Keluarga', 'Cicilan', 'Hiburan', 'Tabungan', 'Lainnya'];

export const rupiah = value => `Rp ${Math.round(value || 0).toLocaleString('id-ID')}`;
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).slice(0, 36);
const currentMonth = () => today().slice(0, 7);
const shiftMonth = (key, delta) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + delta, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const monthLabel = key => new Date(`${key}-01T12:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const sum = (list, pick = x => x.amount) => list.reduce((total, x) => total + (Number(pick(x)) || 0), 0);
const percent = (part, whole) => whole > 0 ? Math.round(part / whole * 1000) / 10 : 0;
const nameOf = (users, id) => users.find(u => u.id === id)?.name || 'Akun terhapus';
const fileSize = bytes => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
const dateTime = value => new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function MoneyInput({ value, onChange, label, ...props }) {
  return <span className="money-input"><span aria-hidden="true">Rp</span><input inputMode="numeric" aria-label={label} value={value ? value.toLocaleString('id-ID') : ''} placeholder="0" onChange={e => onChange(Math.min(Number(e.target.value.replace(/\D/g, '')) || 0, MAX_AMOUNT))} {...props} /></span>;
}
function MonthSwitcher({ month, onChange }) {
  return <div className="month-switcher" role="group" aria-label="Pilih bulan">
    <button className="icon-button" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Bulan sebelumnya"><ChevronLeft size={18} /></button>
    <label><span className="sr-only">Bulan</span><input type="month" value={month} onChange={e => e.target.value && onChange(e.target.value)} /><strong>{monthLabel(month)}</strong></label>
    <button className="icon-button" onClick={() => onChange(shiftMonth(month, 1))} aria-label="Bulan berikutnya"><ChevronRight size={18} /></button>
  </div>;
}
function Stat({ icon: Icon, label, value, tone = '', note }) {
  return <div className={`fin-stat ${tone}`}><Icon size={19} strokeWidth={1.5} /><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}
function ConfirmDelete({ title, text, onCancel, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => { setBusy(true); setError(''); try { await onConfirm(); } catch (e) { setError(e.message); setBusy(false); } };
  return <Dialog title={title} onClose={() => !busy && onCancel()} className="confirm-dialog"><Trash2 size={28} /><h2>{title}</h2><p>{text}</p>{error && <p className="form-error" role="alert">{error}</p>}<div className="form-actions"><button className="button button-outline" onClick={onCancel} disabled={busy}>Batal</button><button className="button" onClick={go} disabled={busy}>{busy ? 'Menghapus...' : 'Ya, hapus'}</button></div></Dialog>;
}

/* ================= Perhitungan rumah tangga ================= */

const freshPlan = users => ({
  incomes: (users.length ? users : [{ id: null, name: 'pasangan' }]).map(u => ({ id: uid(), label: `Gaji ${u.name}`, amount: 0, user_id: u.id })),
  allocations: [
    ...users.map(u => ({ id: uid(), name: `Untuk keluarga ${u.name}`, amount: 0, items: [] })),
    { id: uid(), name: 'Uang bulanan', amount: 0, items: [{ id: uid(), name: 'Makan & dapur', amount: 0 }, { id: uid(), name: 'Listrik & air', amount: 0 }, { id: uid(), name: 'Transportasi', amount: 0 }] },
    { id: uid(), name: 'Tabungan', amount: 0, items: [] },
  ],
});
const copyPlan = plan => ({
  incomes: plan.incomes.map(i => ({ ...i, id: uid() })),
  allocations: plan.allocations.map(a => ({ ...a, id: uid(), items: a.items.map(i => ({ ...i, id: uid() })) })),
});
const samePlan = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function BudgetPage({ finance, refresh, notify }) {
  const { users, budgets } = finance;
  const [month, setMonth] = useState(currentMonth);
  const saved = budgets.find(b => b.month === month);
  const savedDraft = useMemo(() => saved && { incomes: saved.incomes, allocations: saved.allocations }, [saved]);
  const [draft, setDraft] = useState(savedDraft || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { setDraft(savedDraft || null); setError(''); }, [month, savedDraft]);
  const dirty = draft && !samePlan(draft, savedDraft);
  const previous = [...budgets].reverse().find(b => b.month < month);

  const changeMonth = next => { if (dirty && !window.confirm('Perubahan bulan ini belum disimpan. Tetap pindah bulan?')) return; setMonth(next); };
  const save = async () => {
    setBusy(true); setError('');
    try { await send(`/budgets/${month}`, 'PUT', draft); await refresh(); notify(`Perhitungan ${monthLabel(month)} tersimpan ♡`); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async () => { await api(`/budgets/${month}`, { method: 'DELETE' }); setDeleting(false); await refresh(); notify(`Perhitungan ${monthLabel(month)} dihapus.`); };

  const setIncome = (id, patch) => setDraft(d => ({ ...d, incomes: d.incomes.map(i => i.id === id ? { ...i, ...patch } : i) }));
  const setAllocation = (id, patch) => setDraft(d => ({ ...d, allocations: d.allocations.map(a => a.id === id ? { ...a, ...(typeof patch === 'function' ? patch(a) : patch) } : a) }));

  const heading = <PageHeading eyebrow="TWO INCOMES, ONE HOME" title={<>Perhitungan <em>rumah tangga.</em></>} description="Gaji kita berdua dijumlah, lalu dibagi dengan sadar: untuk keluarga, uang bulanan, dan masa depan." />;
  if (!draft) return <>{heading}<section className="section-container fin-section">
    <div className="fin-toolbar"><MonthSwitcher month={month} onChange={changeMonth} /></div>
    <div className="fin-start"><span className="round-icon"><PiggyBank size={26} strokeWidth={1.3} /></span><h2>Belum ada perhitungan untuk <em>{monthLabel(month)}.</em></h2><p>Mulai dari gaji masing-masing, lalu bagi ke pos-pos yang kita sepakati.</p>
      <div className="fin-start-actions">{previous && <button className="button" onClick={() => setDraft(copyPlan(previous))}><Copy size={15} />Salin dari {monthLabel(previous.month)}</button>}<button className={previous ? 'button button-outline' : 'button'} onClick={() => setDraft(freshPlan(users))}><Plus size={15} />Mulai dari awal</button></div>
    </div>
  </section></>;

  const totalIncome = sum(draft.incomes);
  const totalAllocated = sum(draft.allocations);
  const remaining = totalIncome - totalAllocated;
  return <>{heading}<section className="section-container fin-section">
    <div className="fin-toolbar"><MonthSwitcher month={month} onChange={changeMonth} />{saved && <p className="fin-meta">Terakhir disimpan oleh <strong>{nameOf(users, saved.updated_by)}</strong> · {dateTime(saved.updated_at)}</p>}</div>
    <div className="fin-stats">
      <Stat icon={Users} label="Total gaji bersama" value={rupiah(totalIncome)} note={draft.incomes.length > 1 ? draft.incomes.map(i => `${i.label || 'Tanpa nama'} ${percent(i.amount, totalIncome)}%`).join(' · ') : null} />
      <Stat icon={Wallet} label="Sudah dibagi" value={rupiah(totalAllocated)} note={`${percent(totalAllocated, totalIncome)}% dari total gaji`} />
      <Stat icon={PiggyBank} label={remaining < 0 ? 'Kelebihan pembagian' : 'Sisa belum dibagi'} value={rupiah(Math.abs(remaining))} tone={remaining < 0 ? 'danger' : remaining === 0 && totalIncome > 0 ? 'good' : ''} note={remaining < 0 ? 'Pembagian melebihi total gaji' : remaining === 0 && totalIncome > 0 ? 'Semua gaji sudah punya tujuan' : null} />
    </div>
    {totalIncome > 0 && <div className="fin-bar" aria-hidden="true">{draft.allocations.filter(a => a.amount > 0).map((a, i) => <span key={a.id} style={{ flexGrow: a.amount, '--tone': i % 6 }} title={`${a.name}: ${rupiah(a.amount)}`} />)}{remaining > 0 && <span className="rest" style={{ flexGrow: remaining }} />}</div>}

    <div className="budget-grid">
      <div className="fin-card">
        <div className="fin-card-head"><h2>Pemasukan</h2><span>{rupiah(totalIncome)}</span></div>
        <p className="fin-hint">Gaji masing-masing. Tambahkan pemasukan lain jika ada.</p>
        {draft.incomes.map(income => <div className="budget-row" key={income.id}>
          <input className="row-name" value={income.label} maxLength={80} placeholder="Nama pemasukan" aria-label="Nama pemasukan" onChange={e => setIncome(income.id, { label: e.target.value })} />
          <MoneyInput value={income.amount} label={`Jumlah ${income.label}`} onChange={amount => setIncome(income.id, { amount })} />
          <button className="icon-button delete-button" aria-label={`Hapus ${income.label}`} onClick={() => setDraft(d => ({ ...d, incomes: d.incomes.filter(i => i.id !== income.id) }))}><X size={15} /></button>
        </div>)}
        <button className="text-button add-row" onClick={() => setDraft(d => ({ ...d, incomes: [...d.incomes, { id: uid(), label: '', amount: 0, user_id: null }] }))}><Plus size={15} />Tambah pemasukan</button>
      </div>

      <div className="fin-card">
        <div className="fin-card-head"><h2>Pembagian per bulan</h2><span>{rupiah(totalAllocated)}</span></div>
        <p className="fin-hint">Isi jumlah tiap pos. Pos seperti uang bulanan bisa dipecah lagi ke rincian.</p>
        {draft.allocations.map((allocation, index) => <AllocationBlock key={allocation.id} allocation={allocation} index={index} totalIncome={totalIncome} onChange={patch => setAllocation(allocation.id, patch)} onRemove={() => setDraft(d => ({ ...d, allocations: d.allocations.filter(a => a.id !== allocation.id) }))} />)}
        <button className="text-button add-row" onClick={() => setDraft(d => ({ ...d, allocations: [...d.allocations, { id: uid(), name: '', amount: 0, items: [] }] }))}><Plus size={15} />Tambah pos pembagian</button>
      </div>
    </div>

    {error && <p className="form-error" role="alert">{error}</p>}
    <div className={`fin-savebar ${dirty ? 'is-dirty' : ''}`}>
      <span>{dirty ? 'Ada perubahan yang belum disimpan.' : saved ? 'Semua perubahan sudah tersimpan.' : ''}</span>
      <div>
        {saved && !dirty && <button className="text-button danger" onClick={() => setDeleting(true)}><Trash2 size={14} />Hapus bulan ini</button>}
        {dirty && <button className="button button-outline button-small" disabled={busy} onClick={() => setDraft(savedDraft || null)}>Batalkan</button>}
        <button className="button button-small" disabled={busy || !dirty} onClick={save}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{busy ? 'Menyimpan...' : 'Simpan perhitungan'}</button>
      </div>
    </div>
    {deleting && <ConfirmDelete title="Hapus perhitungan ini?" text={`Perhitungan ${monthLabel(month)} akan dihapus untuk kalian berdua. Bulan lain tidak berubah.`} onCancel={() => setDeleting(false)} onConfirm={remove} />}
  </section></>;
}

function AllocationBlock({ allocation, index, totalIncome, onChange, onRemove }) {
  const [open, setOpen] = useState(allocation.items.length > 0);
  const itemsTotal = sum(allocation.items);
  const left = allocation.amount - itemsTotal;
  const setItem = (id, patch) => onChange(a => ({ items: a.items.map(i => i.id === id ? { ...i, ...patch } : i) }));
  return <div className="allocation" style={{ '--tone': index % 6 }}>
    <div className="budget-row">
      <span className="tone-dot" aria-hidden="true" />
      <input className="row-name" value={allocation.name} maxLength={80} placeholder="Nama pos, misalnya Uang bulanan" aria-label="Nama pos pembagian" onChange={e => onChange({ name: e.target.value })} />
      <MoneyInput value={allocation.amount} label={`Jumlah ${allocation.name}`} onChange={amount => onChange({ amount })} />
      <button className="icon-button delete-button" aria-label={`Hapus ${allocation.name || 'pos ini'}`} onClick={onRemove}><X size={15} /></button>
    </div>
    <div className="allocation-meta">
      <span>{percent(allocation.amount, totalIncome)}% dari gaji</span>
      <button className={`text-button ${open ? 'open' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}><ChevronDown size={14} />{allocation.items.length ? `${allocation.items.length} rincian` : 'Pecah ke rincian'}</button>
    </div>
    {open && <div className="allocation-items">
      {allocation.items.map(item => <div className="budget-row sub" key={item.id}>
        <input className="row-name" value={item.name} maxLength={80} placeholder="Nama rincian" aria-label="Nama rincian" onChange={e => setItem(item.id, { name: e.target.value })} />
        <MoneyInput value={item.amount} label={`Jumlah ${item.name}`} onChange={amount => setItem(item.id, { amount })} />
        <button className="icon-button delete-button" aria-label={`Hapus ${item.name || 'rincian'}`} onClick={() => onChange(a => ({ items: a.items.filter(i => i.id !== item.id) }))}><X size={14} /></button>
      </div>)}
      <button className="text-button add-row" onClick={() => onChange(a => ({ items: [...a.items, { id: uid(), name: '', amount: 0 }] }))}><Plus size={14} />Tambah rincian</button>
      {allocation.items.length > 0 && <p className={`allocation-check ${left < 0 ? 'over' : left === 0 ? 'done' : ''}`}>
        Rincian {rupiah(itemsTotal)} dari {rupiah(allocation.amount)} · {left < 0 ? `lebih ${rupiah(-left)}` : left === 0 ? 'pas' : `sisa ${rupiah(left)}`}
        {left !== 0 && <button className="text-button" onClick={() => onChange({ amount: itemsTotal })}>Samakan dengan total rincian</button>}
      </p>}
    </div>}
  </div>;
}

/* ================= Catatan keuangan ================= */

export function LedgerPage({ finance, refresh, notify, me }) {
  const { users, transactions } = finance;
  const [month, setMonth] = useState(currentMonth);
  const [allMonths, setAllMonths] = useState(false);
  const [type, setType] = useState('all');
  const [person, setPerson] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const inScope = transactions.filter(t => (allMonths || t.date.startsWith(month)) && (person === 'all' || t.user_id === Number(person)));
  const visible = inScope.filter(t => (type === 'all' || t.type === type) && `${t.title} ${t.category} ${t.notes}`.toLowerCase().includes(search.toLowerCase()));
  const income = sum(inScope.filter(t => t.type === 'income'));
  const expense = sum(inScope.filter(t => t.type === 'expense'));
  const remove = async () => { await api(`/transactions/${deleting.id}`, { method: 'DELETE' }); setDeleting(null); await refresh(); notify('Catatan keuangan dihapus.'); };
  const saved = async created => { setEditing(null); await refresh(); notify(created ? 'Catatan baru tersimpan ♡' : 'Catatan diperbarui.'); };

  return <><PageHeading eyebrow="EVERY RUPIAH, OUT IN THE OPEN" title={<>Keuangan <em>kita.</em></>} description="Pemasukan dan pengeluaran, lengkap dengan bukti dan siapa yang mencatat. Terbuka untuk kita berdua." />
    <section className="section-container fin-section">
      <div className="fin-toolbar">
        {allMonths ? <p className="fin-all-label">Semua bulan</p> : <MonthSwitcher month={month} onChange={setMonth} />}
        <label className="fin-check"><input type="checkbox" checked={allMonths} onChange={e => setAllMonths(e.target.checked)} />Tampilkan semua bulan</label>
        <button className="button button-small" onClick={() => setEditing({ item: null })}><Plus size={16} />Catat transaksi</button>
      </div>
      <div className="fin-stats">
        <Stat icon={ArrowDownLeft} label="Pemasukan" value={rupiah(income)} tone="good" />
        <Stat icon={ArrowUpRight} label="Pengeluaran" value={rupiah(expense)} tone="danger" />
        <Stat icon={Wallet} label="Selisih" value={`${income - expense < 0 ? '−' : ''}${rupiah(Math.abs(income - expense))}`} tone={income - expense < 0 ? 'danger' : ''} note={person === 'all' ? 'Dari catatan kita berdua' : `Dicatat oleh ${nameOf(users, Number(person))}`} />
      </div>
      <div className="ledger-filters">
        <div className="filter-tabs">{[['all', 'Semua'], ['income', 'Pemasukan'], ['expense', 'Pengeluaran']].map(([value, label]) => <button key={value} className={`filter-tab ${type === value ? 'selected' : ''}`} onClick={() => setType(value)}>{label}</button>)}</div>
        <label className="ledger-person"><UserRound size={15} /><span className="sr-only">Dicatat oleh</span><select value={person} onChange={e => setPerson(e.target.value)}><option value="all">Semua orang</option>{users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label className="search-field ledger-search"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari catatan..." aria-label="Cari catatan keuangan" /></label>
      </div>
      {visible.length ? <div className="ledger-list">{visible.map(t => <TransactionRow key={t.id} transaction={t} users={users} onEdit={() => setEditing({ item: t })} onDelete={() => setDeleting(t)} />)}</div>
        : <EmptyState icon={ReceiptText} title={transactions.length ? 'Tidak ada catatan yang cocok' : 'Belum ada catatan keuangan'} text={transactions.length ? 'Coba ganti bulan, jenis, atau kata kunci pencarian.' : 'Catat pemasukan atau pengeluaran pertama, lalu lampirkan struk atau buktinya.'} />}
      {editing && <TransactionDialog item={editing.item} users={users} me={me} onClose={() => setEditing(null)} onSaved={saved} />}
      {deleting && <ConfirmDelete title="Hapus catatan ini?" text={`“${deleting.title}” dan ${deleting.files.length ? `${deleting.files.length} file lampirannya` : 'datanya'} akan dihapus untuk kalian berdua.`} onCancel={() => setDeleting(null)} onConfirm={remove} />}
    </section></>;
}

function TransactionRow({ transaction: t, users, onEdit, onDelete }) {
  const income = t.type === 'income';
  return <article className={`ledger-row ${income ? 'income' : 'expense'}`}>
    <span className="ledger-icon">{income ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
    <div className="ledger-main">
      <div className="ledger-title"><h3>{t.title}</h3><strong>{income ? '+' : '−'} {rupiah(t.amount)}</strong></div>
      <p className="ledger-meta"><span className="cms-category">{t.category}</span><span>{formatDate(t.date, true)}</span><span><UserRound size={11} />dicatat {nameOf(users, t.user_id)}</span>{t.updated_by && t.updated_by !== t.user_id && <span>diubah {nameOf(users, t.updated_by)}</span>}</p>
      {t.notes && <p className="ledger-notes">{t.notes}</p>}
      {t.files.length > 0 && <ul className="ledger-files">{t.files.map(f => <li key={f.id}><a href={f.url} target="_blank" rel="noreferrer">{f.mime === 'application/pdf' ? <FileText size={14} /> : <ImageIcon size={14} />}<span>{f.name}</span></a><small>diunggah {nameOf(users, f.user_id)} · {dateTime(f.uploaded_at)}</small></li>)}</ul>}
    </div>
    <div className="cms-row-actions"><button className="icon-button" onClick={onEdit} aria-label={`Edit ${t.title}`}><Pencil size={15} /></button><button className="icon-button delete-button" onClick={onDelete} aria-label={`Hapus ${t.title}`}><Trash2 size={15} /></button></div>
  </article>;
}

function TransactionDialog({ item, users, me, onClose, onSaved }) {
  const [type, setType] = useState(item?.type || 'expense');
  const [amount, setAmount] = useState(item?.amount || 0);
  const [kept, setKept] = useState(item?.files || []);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  const addFiles = list => {
    const picked = [...list];
    setError('');
    if (kept.length + files.length + picked.length > MAX_FILES) return setError(`Maksimal ${MAX_FILES} file untuk satu catatan.`);
    if (picked.some(f => f.size > 10 * 1024 * 1024)) return setError('Setiap file maksimal 10 MB.');
    if (picked.some(f => !FILE_TYPES.split(',').includes(f.type))) return setError('File harus berupa foto (JPG, PNG, GIF, WebP) atau PDF.');
    setFiles(old => [...old, ...picked]);
    if (input.current) input.current.value = '';
  };
  const submit = async e => {
    e.preventDefault();
    if (amount < 1) return setError('Isi jumlah uangnya dulu, ya.');
    const form = new FormData(e.currentTarget);
    form.set('type', type); form.set('amount', amount);
    files.forEach(f => form.append('files[]', f));
    kept.forEach(f => form.append('keep[]', f.id));
    setBusy(true); setError('');
    try { await api(item ? `/transactions/${item.id}` : '/transactions', { method: 'POST', body: form }); await onSaved(!item); } catch (e) { setError(e.message); setBusy(false); }
  };
  return <Dialog title={item ? 'Ubah catatan keuangan' : 'Catat transaksi'} onClose={() => !busy && onClose()} className="editor-dialog fin-dialog">
    <p className="eyebrow">KEEPING IT TRANSPARENT</p>
    <h2>{item ? 'Ubah' : 'Catat'} <em>{type === 'income' ? 'pemasukan.' : 'pengeluaran.'}</em></h2>
    <p>{item ? `Dicatat oleh ${nameOf(users, item.user_id)}. Perubahan akan terlihat oleh kalian berdua.` : `Tercatat atas nama ${me?.name || 'kamu'} dan langsung terlihat oleh pasanganmu.`}</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <div className="type-toggle" role="radiogroup" aria-label="Jenis transaksi">{[['expense', 'Pengeluaran', ArrowUpRight], ['income', 'Pemasukan', ArrowDownLeft]].map(([value, label, Icon]) => <button type="button" role="radio" aria-checked={type === value} key={value} className={`${value} ${type === value ? 'selected' : ''}`} onClick={() => setType(value)}><Icon size={15} />{label}</button>)}</div>
        <label>Keterangan<input name="title" required maxLength={120} defaultValue={item?.title || ''} placeholder={type === 'income' ? 'Gaji Desember, bonus proyek...' : 'Belanja bulanan, bayar listrik...'} autoFocus /></label>
        <div className="form-grid"><label>Jumlah<MoneyInput value={amount} label="Jumlah" onChange={setAmount} /></label><label>Tanggal<input type="date" name="date" required defaultValue={item?.date || today()} /></label></div>
        <label>Kategori<input name="category" required maxLength={60} list="fin-categories" defaultValue={item?.category || ''} placeholder="Pilih atau ketik sendiri" /><datalist id="fin-categories">{(type === 'income' ? incomeCategories : expenseCategories).map(c => <option key={c} value={c} />)}</datalist></label>
        <label>Catatan<textarea name="notes" rows={3} maxLength={3000} defaultValue={item?.notes || ''} placeholder="Opsional: detail kecil yang perlu diingat" /></label>
        <div className="upload-section"><label>Bukti & dokumen <span className="input-note">({kept.length + files.length}/{MAX_FILES})</span></label>
          <input ref={input} className="sr-only" type="file" multiple accept={FILE_TYPES} tabIndex={-1} onChange={e => addFiles(e.target.files)} />
          <button type="button" className={`upload-zone ${dragging ? 'dragging' : ''}`} onClick={() => input.current.click()} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}><UploadCloud size={26} strokeWidth={1.3} /><strong>Klik atau taruh struk, foto, atau PDF di sini</strong><span>JPG, PNG, GIF, WebP, PDF · maks. 10 MB/file</span></button>
          {(kept.length > 0 || files.length > 0) && <ul className="fin-file-list">
            {kept.map(f => <li key={f.id}><Paperclip size={13} /><a href={f.url} target="_blank" rel="noreferrer">{f.name}</a><small>diunggah {nameOf(users, f.user_id)}</small><button type="button" className="icon-button" aria-label={`Lepas ${f.name}`} onClick={() => setKept(old => old.filter(x => x.id !== f.id))}><X size={13} /></button></li>)}
            {files.map((f, i) => <li key={`${f.name}-${i}`} className="new"><Paperclip size={13} /><span>{f.name}</span><small>{fileSize(f.size)} · akan diunggah {me?.name || 'kamu'}</small><button type="button" className="icon-button" aria-label={`Batal unggah ${f.name}`} onClick={() => setFiles(old => old.filter((_, n) => n !== i))}><X size={13} /></button></li>)}
          </ul>}
        </div>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions"><button type="button" className="button button-outline" disabled={busy} onClick={onClose}>Batal</button><button className="button" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : <Heart size={15} />}{busy ? 'Menyimpan...' : 'Simpan catatan'}</button></div>
    </form>
  </Dialog>;
}

/* ================= Akun kita ================= */

export function AccountPanel({ finance, me, refresh, notify, onProfile }) {
  if (!finance) return <div className="page-loading"><Heart className="pulse" size={28} /><p>Memuat akun...</p></div>;
  const { users } = finance;
  return <div className="account-panel">
    <div className="settings-form">
      <div><h2>Dua akun, satu rumah.</h2><p>Masing-masing masuk dengan akunnya sendiri. Semua kenangan, perhitungan, dan catatan keuangan bisa dilihat dan diubah oleh kalian berdua, dan setiap catatan menyimpan siapa yang membuatnya.</p></div>
      <div className="account-cards">{users.map(u => <div key={u.id} className={u.id === me?.id ? 'me' : ''}><span className="round-icon"><UserRound size={20} /></span><strong>{u.name}</strong><small>@{u.username}{u.id === me?.id ? ' · kamu' : ''}</small></div>)}{users.length < 2 && <div className="empty"><Users size={20} /><small>Akun pasangan belum dibuat</small></div>}</div>
    </div>
    {users.length < 2 && <PartnerForm onSaved={async user => { await refresh(); notify(`Akun untuk ${user.name} sudah dibuat ♡`); }} />}
    <ProfileForm me={me} onSaved={async user => { onProfile(user); await refresh(); notify('Akunmu sudah diperbarui.'); }} />
  </div>;
}

function useFormSubmit(handler) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => { e.preventDefault(); const form = e.currentTarget; setBusy(true); setError(''); try { await handler(Object.fromEntries(new FormData(form)), form); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  return { busy, error, submit };
}
function PartnerForm({ onSaved }) {
  const { busy, error, submit } = useFormSubmit(async (values, form) => { const user = await send('/accounts', 'POST', values); form.reset(); await onSaved(user); });
  return <form className="settings-form" onSubmit={submit}><div><h2>Buat akun pasangan.</h2><p>Berikan nama pengguna dan kata sandi ini ke pasanganmu. Ia bisa menggantinya sendiri setelah masuk.</p></div>
    <label>Nama panggilan<input name="name" required maxLength={80} placeholder="Misalnya Febi" /></label>
    <div className="form-grid"><label>Nama pengguna<input name="username" required minLength={3} maxLength={80} autoComplete="off" /></label><label>Kata sandi awal<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Minimal 8 karakter" /></label></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />}Buat akun pasangan</button></form>;
}
function ProfileForm({ me, onSaved }) {
  const { busy, error, submit } = useFormSubmit(async (values, form) => { const user = await send('/account', 'PUT', values); form.querySelectorAll('input[type=password]').forEach(i => { i.value = ''; }); await onSaved(user); });
  if (!me) return null;
  return <form className="settings-form" onSubmit={submit} key={me.id}><div><h2>Akunmu.</h2><p>Kosongkan kata sandi baru jika tidak ingin menggantinya.</p></div>
    <div className="form-grid"><label>Nama panggilan<input name="name" required maxLength={80} defaultValue={me.name} /></label><label>Nama pengguna<input name="username" required minLength={3} maxLength={80} defaultValue={me.username} autoComplete="username" /></label></div>
    <div className="form-grid"><label>Kata sandi lama<input name="current_password" type="password" maxLength={128} autoComplete="current-password" /></label><label>Kata sandi baru<input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" placeholder="Minimal 8 karakter" /></label></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}Simpan akun</button></form>;
}
