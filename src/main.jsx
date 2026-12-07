import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Heart, ArrowUpRight, ArrowRight, ArrowLeft, MapPin, CalendarDays, Camera, Sparkles, LockKeyhole, Menu, X, Plus, Clock3, Search, Play, ChevronLeft, ChevronRight, LogOut, Settings, Images, Trash2, Pencil, UploadCloud, Check, LoaderCircle, Coffee, Sun, Film, Download, CheckCircle2, BookHeart, Mountain, Flower2, Users } from 'lucide-react';
import './styles.css';
import MemoryWall from './MemoryWall.jsx';
import { Dialog, EmptyState, PageHeading, formatDate, today } from './lib.jsx';
import * as db from './db.js';
import { PHOTO_TYPES, uploadProblem } from './images.js';
import { BudgetPage, LedgerPage, AccountPanel } from './Finance.jsx';

const categories = ['Semua Kenangan', 'Petualangan', 'Pantai', 'Kuliner', 'Quality Time', 'Momen Spesial'];
const image = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;
const financeRoutes = ['/rumah-tangga', '/keuangan'];
function useRoute() {
  const [route, setRoute] = useState(location.hash.slice(1) || '/');
  useEffect(() => { const update = () => { setRoute(location.hash.slice(1) || '/'); window.scrollTo({ top: 0, behavior: 'instant' }); }; window.addEventListener('hashchange', update); return () => window.removeEventListener('hashchange', update); }, []);
  return route;
}
function App() {
  const route = useRoute();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [session, setSession] = useState({ authenticated: false, needsSetup: false });
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');
  const [finance, setFinance] = useState(null);
  const [financeError, setFinanceError] = useState('');
  const refresh = async () => { const result = await db.loadPublic(); setData(result); setLoadError(''); };
  const refreshFinance = async () => { const result = await db.loadFinance(); setFinance(result); setFinanceError(''); };
  useEffect(() => {
    if (!db.configured) { setLoadError('Supabase belum diatur. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.'); return; }
    refresh().catch(e => setLoadError(e.message)); db.loadSession().then(setSession).catch(e => setLoadError(e.message));
    // A login that expires or ends in another tab should lock the private pages here too.
    const { data } = db.supabase.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') setSession(s => ({ ...s, authenticated: false, user: null })); });
    return () => data.subscription.unsubscribe();
  }, []);
  // Reload on entering a finance page or returning to the tab, so a partner's new entries show up.
  useEffect(() => { if (session.authenticated) refreshFinance().catch(e => setFinanceError(e.message)); else setFinance(null); }, [session.authenticated, financeRoutes.includes(route) && route]);
  useEffect(() => {
    if (!session.authenticated) return;
    const onFocus = () => { if (document.visibilityState === 'visible' && financeRoutes.includes(location.hash.slice(1))) refreshFinance().catch(() => {}); };
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [session.authenticated]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(t); }, [notice]);
  const openCms = () => { setMenuOpen(false); if (session.authenticated) location.hash = '/ruang-kita'; else setAuthOpen(true); };
  const authenticated = result => { setSession({ authenticated: true, needsSetup: false, user: result.user }); setAuthOpen(false); if (!financeRoutes.includes(route)) location.hash = '/ruang-kita'; setNotice(`Selamat datang, ${result.user?.name || 'kamu'} ♡`); };
  const logout = async () => { try { await db.signOut(); setSession(s => ({ ...s, authenticated: false, user: null })); location.hash = '/'; setNotice('Kamu sudah keluar dari ruang kita.'); } catch (e) { setNotice(e.message); } };
  const saved = async () => { await refresh(); setEditor(null); setNotice('Tersimpan. Satu lagi bagian dari cerita kita ♡'); };
  const nav = [{ url: '/', label: 'Beranda' }, { url: '/kenangan', label: 'Kenangan Kita' }, { url: '/jadwal', label: 'Date Schedule' }, { url: '/tentang', label: 'Tentang Kita' }, ...(session.authenticated ? [{ url: '/rumah-tangga', label: 'Rumah Tangga' }, { url: '/keuangan', label: 'Keuangan' }] : [])];
  const financePage = Page => session.authenticated
    ? (finance ? <Page finance={finance} me={session.user} refresh={refreshFinance} notify={setNotice} /> : <div className="page-loading">{financeError ? <><BookHeart size={36} /><h2>Data keuangan belum bisa dibuka.</h2><p>{financeError}</p><button className="button" onClick={() => refreshFinance().catch(e => setFinanceError(e.message))}>Coba lagi</button></> : <><Heart className="pulse" size={32} /><p>Membuka catatan keuangan kita...</p></>}</div>)
    : <section className="locked-page"><span className="round-icon"><LockKeyhole /></span><p className="eyebrow">ONLY FOR THE TWO OF US</p><h1>Catatan ini <em>khusus kita.</em></h1><p>Masuk dengan akunmu untuk melihat perhitungan dan keuangan rumah tangga.</p><button className="button" onClick={() => setAuthOpen(true)}>Masuk <ArrowRight size={16} /></button></section>;
  return <div className={route === '/' ? 'home-mode' : undefined}>
    <header className="site-header"><div className="header-inner"><a className="brand" href="#/" aria-label="Antara Kita, beranda"><span className="brand-icon"><Heart size={22} strokeWidth={1.4} /></span><span>antara<span className="brand-italic">kita</span><span className="brand-dot">.</span></span></a><nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Navigasi utama">{nav.map(n => <a key={n.url} href={`#${n.url}`} className={route === n.url ? 'active' : ''} onClick={() => setMenuOpen(false)}>{n.label}{route === n.url && <span className="nav-dot" />}</a>)}</nav><button className="button button-small cms-button" onClick={openCms}><LockKeyhole size={14} /> Ruang Kita <ArrowUpRight size={15} /></button><button className="icon-button mobile-menu" aria-label="Buka navigasi" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button></div></header>
    <main>
      {!data ? <div className="page-loading">{loadError ? <><BookHeart size={36} /><h2>Cerita kita belum bisa dibuka.</h2><p>{loadError}</p><button className="button" onClick={() => refresh().catch(e => setLoadError(e.message))}>Coba lagi</button></> : <><Heart className="pulse" size={32} /><p>Membuka lembar cerita kita...</p></>}</div> : <>
        {route === '/' && <MemoryWall data={data} onSelect={setSelected} onOpenCms={openCms} authenticated={session.authenticated} />}
        {route === '/kenangan' && <><PageHeading eyebrow="THE PLACES, THE FEELINGS, THE US" title={<>Lembar-lembar <em>kenangan.</em></>} description="Ada cerita yang terlalu indah untuk hanya diingat. Di sini, kita menyimpannya." /><MemoryGallery memories={data.memories} onSelect={setSelected} full /></>}
        {route === '/jadwal' && <SchedulePage schedules={data.schedules} onPlan={openCms} />}
        {route === '/tentang' && <AboutPage data={data} />}
        {route === '/ruang-kita' && (session.authenticated ? <Cms data={data} onEdit={setEditor} refresh={refresh} notify={setNotice} logout={logout} finance={finance} me={session.user} refreshFinance={refreshFinance} onProfile={user => setSession(s => ({ ...s, user }))} /> : <section className="locked-page"><span className="round-icon"><LockKeyhole /></span><p className="eyebrow">OUR LITTLE PRIVATE SPACE</p><h1>Selamat datang di <em>ruang kita.</em></h1><p>Tempat merangkai cerita dan merencanakan kebahagiaan berikutnya.</p><button className="button" onClick={() => setAuthOpen(true)}>Masuk ke Ruang Kita <ArrowRight size={16} /></button></section>)}
        {route === '/rumah-tangga' && financePage(BudgetPage)}
        {route === '/keuangan' && financePage(LedgerPage)}
        {!['/', '/kenangan', '/jadwal', '/tentang', '/ruang-kita', ...financeRoutes].includes(route) && <section className="locked-page"><h1>Sepertinya kita <em>tersesat.</em></h1><a className="button" href="#/">Kembali ke beranda <ArrowRight size={16} /></a></section>}
      </>}
    </main>
    <footer className="site-footer"><div className="footer-top"><a className="brand" href="#/"><Heart size={21} strokeWidth={1.4} /><span>antara<span className="brand-italic">kita</span>.</span></a><p>Sebuah ruang kecil. Untuk cinta yang besar.</p><span className="footer-note">made of moments, made with <Heart size={12} fill="currentColor" /></span></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Antara Kita. Semua cerita milik kita.</span><span>Sejak {data ? formatDate(data.settings.anniversary) : '28 Juni 2026'} <span className="tiny-heart">♡</span></span></div></footer>
    {authOpen && <AuthDialog session={session} onClose={() => setAuthOpen(false)} onSuccess={authenticated} />}
    {selected && <MemoryDialog memory={selected} onClose={() => setSelected(null)} />}
    {editor && <Editor editor={editor} onClose={() => setEditor(null)} onSaved={saved} />}
    {notice && <div className="toast" role="status"><Heart size={16} /><span>{notice}</span><button className="icon-button" aria-label="Tutup notifikasi" onClick={() => setNotice('')}><X size={15} /></button></div>}
  </div>;
}
function Hero({ data }) {
  const days = Math.floor((new Date(`${today()}T12:00:00`) - new Date(`${data.settings.anniversary}T12:00:00`)) / 86400000);
  const photos = data.memories.flatMap(m => m.media.filter(media => media.type === 'image').map(media => ({ ...media, location: m.location })));
  const heroPhoto = photos[0] || { url: image('photo-1473116763249-2faaef81ccda'), location: 'Somewhere with you' };
  const secondPhoto = photos[2] || photos[1] || { url: image('photo-1537996194471-e657df975ab4') };
  const tilt = e => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const rect = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--tilt-y', `${((e.clientX - rect.left) / rect.width - .5) * 7}deg`); e.currentTarget.style.setProperty('--tilt-x', `${((e.clientY - rect.top) / rect.height - .5) * -6}deg`); };
  return <section className="hero"><div className="hero-copy"><div className="hero-eyebrow"><span className="short-rule" /><span>OUR LITTLE CORNER OF THE WORLD</span><Sparkles size={14} /></div><h1>Setiap momen,<br />sebuah <span className="hero-script">cerita.<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true"><path d="M3 12Q134-1 294 7M18 17Q179 6 278 13" /></svg></span><span className="heading-heart" aria-hidden="true">♡</span></h1><p className="hero-description">Tentang tempat yang kita singgahi, tawa yang kita bagi,<br className="desktop-break" /> dan kenangan yang ingin kita simpan selamanya.</p><div className="hero-actions"><a href="#/kenangan" className="button">Jelajahi Kenangan <ArrowUpRight size={17} /></a><a href="#/jadwal" className="text-button">Rencanakan Date <ArrowRight size={16} /></a></div><div className="hero-bottom"><div className="mini-photos"><img src={image('photo-1518895949257-7621c3c786d7', 100)} alt="" /><img src={image('photo-1473116763249-2faaef81ccda', 100)} alt="" /><span><Heart size={14} /></span></div><p><strong>{data.memories.length} kenangan tersimpan,</strong><br />dan masih banyak yang akan datang.</p><svg className="scribble-arrow" viewBox="0 0 70 40" aria-hidden="true"><path d="M3 4c25 36 48 32 60 10m-17 3 19-6-3 18" /></svg></div></div>
    <div className="hero-art" onPointerMove={tilt} onPointerLeave={e => { e.currentTarget.style.setProperty('--tilt-y', '0deg'); e.currentTarget.style.setProperty('--tilt-x', '0deg'); }}><div className="hero-orbit" /><span className="art-sparkle sparkle-one">✳</span><span className="art-sparkle sparkle-two">✧</span><div className="polaroid polaroid-back"><span className="tape tape-back" /><img src={secondPhoto.url} alt="Perjalanan indah di antara hijaunya alam" /><div className="polaroid-caption">a little adventure, with you <Heart size={14} /></div></div><div className="polaroid polaroid-front"><span className="tape tape-front" /><div className="polaroid-image"><img src={heroPhoto.url} alt={heroPhoto.name || 'Senja di tepi pantai'} /><span className="photo-location"><MapPin size={12} /> {heroPhoto.location.split(',')[0]}</span></div><div className="polaroid-caption">my favorite place is with you. <Heart size={20} /></div></div><div className="together-card"><span className="counter-heart"><Heart size={18} strokeWidth={1.4} /></span><div><span className="counter-eyebrow">{days < 0 ? 'MENUJU CERITA KITA' : 'TOGETHER FOR'}</span><p><strong>{Math.abs(days)}</strong> <span>hari {days < 0 ? 'lagi' : 'dan seterusnya'}</span></p><span className="counter-date">sejak {formatDate(data.settings.anniversary)}</span></div><span className="counter-sparkle">✧</span></div><div className="handwritten hero-handwritten">you, me & all our memories<svg viewBox="0 0 60 48" aria-hidden="true"><path d="M52 44C15 45 3 20 21 4M8 9 22 2l2 16" /></svg></div></div>
    <div className="hero-scroll"><span /> SCROLL TO OUR STORY</div>
  </section>;
}
function MemoryGallery({ memories, onSelect, full = false }) {
  const [filter, setFilter] = useState('Semua Kenangan');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const filtered = memories.filter(m => (filter === 'Semua Kenangan' || m.category === filter) && `${m.title} ${m.location} ${m.story}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  return <section className={`memories-section section-container ${full ? 'full-gallery' : ''}`} id="kenangan"><div className="section-heading"><div><p className="eyebrow"><Camera size={14} /> THE MOMENTS WE KEEP</p><h2>Kenangan <em>kita.</em><span className="heading-flower">✳</span></h2><p>Karena setiap cerita bersama layak untuk dikenang.</p></div><div className="section-heading-right"><span className="memory-total">{memories.length} cerita, tak terhitung rasa</span>{!full && <a href="#/kenangan" className="text-button">Lihat semua kenangan <ArrowUpRight size={16} /></a>}</div></div><div className="gallery-toolbar"><div className="filter-tabs" aria-label="Filter kategori">{categories.map((category, i) => <button className={filter === category ? 'filter-tab selected' : 'filter-tab'} key={category} onClick={() => setFilter(category)}>{i === 0 && <span className="filter-dot" />}{category}</button>)}</div><label className="sort-select"><span className="sr-only">Urutkan kenangan</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Terbaru dulu</option><option value="oldest">Terlama dulu</option></select></label></div>{full && <label className="search-field"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari tempat, cerita, atau kenangan..." aria-label="Cari kenangan" />{search && <button className="icon-button" onClick={() => setSearch('')} aria-label="Hapus pencarian"><X size={16} /></button>}</label>}
    {filtered.length ? <div className="memory-grid">{(full ? filtered : filtered.slice(0, 6)).map((memory, i) => <MemoryCard key={memory.id} memory={memory} onClick={() => onSelect(memory)} index={i} />)}</div> : <EmptyState icon={Camera} title="Lembar ini masih kosong" text={search ? 'Belum ada cerita yang cocok. Coba kata kunci lainnya.' : 'Belum ada kenangan di kategori ini. Cerita indah berikutnya menunggu untuk ditulis.'} />}
    {!full && <div className="gallery-end"><span /><Heart size={13} /><p>Little moments. Big feelings.</p><span /></div>}
  </section>;
}
function MemoryCard({ memory, onClick, index }) {
  const media = memory.media[0];
  return <button className="memory-card" onClick={onClick} style={{ '--card-index': index }} aria-label={`Lihat kenangan ${memory.title}`}><div className="card-image">{media.type === 'video' ? <video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline /> : <img src={media.url} alt={media.name} loading="lazy" />}<span className="category-tag">{memory.category}</span><span className="card-open"><ArrowUpRight size={18} /></span>{media.type === 'video' && <span className="video-play"><Play fill="currentColor" size={23} /></span>}<span className="media-count">{media.type === 'video' ? <Film size={12} /> : <Images size={12} />}{memory.media.length}</span></div><div className="card-body"><div className="card-date"><span>{formatDate(memory.date, true)}</span><Heart size={15} strokeWidth={1.35} /></div><h3>{memory.title}</h3><div className="card-location"><MapPin size={13} /><span>{memory.location}</span></div></div></button>;
}
function NextDate({ schedules }) {
  const next = schedules.find(s => !s.completed && s.date >= today());
  return <section className="next-date section-container">
    <div className="next-date-copy"><p className="eyebrow"><CalendarDays size={14} /> MORE MEMORIES TO MAKE</p><h2>Cerita selanjutnya?<br /><em>Kita rencanakan bersama.</em></h2><p>Selalu ada tempat baru untuk dituju.<br />Selalu ada alasan untuk menghabiskan waktu denganmu.</p><a className="button" href="#/jadwal">Lihat Date Schedule <ArrowUpRight size={16} /></a><span className="handwritten next-date-handwriting">can't wait to see you again ♡</span></div>
    <div className="date-preview"><span className="tape" /><div className="date-preview-top"><span><span className="live-dot" /> OUR NEXT DATE</span><Heart size={21} strokeWidth={1.3} /></div>
      {next ? <><h3>{next.title}</h3><p className="date-preview-location"><MapPin size={15} /> {next.location}</p><div className="date-preview-detail"><div><CalendarDays size={17} /><span>{formatDate(next.date)}</span></div><div><Clock3 size={17} /><span>{next.time.replace(':', '.')} WIB</span></div></div><p className="date-preview-notes">“{next.notes || 'Yang penting, sama kamu.'}”</p><a href="#/jadwal" className="text-button">Sudah tidak sabar! <ArrowUpRight size={16} /></a></>
        : <><h3>Petualangan baru menanti.</h3><p>Belum ada date berikutnya. Yuk, isi kalender kita dengan waktu bersama.</p><a href="#/jadwal" className="text-button">Rencanakan sekarang <ArrowUpRight size={16} /></a></>}
    </div><span className="date-doodle" aria-hidden="true">✳</span>
  </section>;
}
function LittleNote({ settings }) { return <section className="little-note"><span className="note-heart">♡</span><p className="eyebrow">A LITTLE NOTE FOR US</p><blockquote>“{settings.tagline}”</blockquote><span className="handwritten">dengan cinta, {settings.names.toLowerCase()}</span><div className="note-stars">✧<span>✦</span>✧</div></section>; }
function SchedulePage({ schedules, onPlan }) {
  const [tab, setTab] = useState('upcoming');
  const filtered = schedules.filter(s => tab === 'all' || (tab === 'upcoming' ? !s.completed && s.date >= today() : s.completed || s.date < today()));
  return <><PageHeading eyebrow="A LITTLE SOMETHING TO LOOK FORWARD TO" title={<>Waktu untuk <em>kita.</em></>} description="Bukan sekadar rencana di kalender. Ini janji untuk terus membuat cerita bersama." /><section className="section-container schedule-section"><div className="schedule-toolbar"><div className="filter-tabs">{[['upcoming', 'Date Mendatang'], ['past', 'Sudah Berlalu'], ['all', 'Semua Date']].map(([value, label]) => <button key={value} className={`filter-tab ${tab === value ? 'selected' : ''}`} onClick={() => setTab(value)}>{label}</button>)}</div><button className="button button-small" onClick={onPlan}><Plus size={16} /> Rencanakan Date</button></div><div className="schedule-list">{filtered.map(schedule => <ScheduleCard key={schedule.id} schedule={schedule} />)}</div>{!filtered.length && <EmptyState icon={CalendarDays} title="Kalender masih menunggu cerita" text="Luangkan satu hari untuk kita. Rencanakan date pertamamu lewat Ruang Kita." />}<div className="schedule-bottom-note"><Heart size={17} /><span>Rencana bisa berubah. Keinginan untuk bersama, jangan.</span></div></section></>;
}
function calendarLink(schedule) {
  const start = new Date(`${schedule.date}T${schedule.time}:00+07:00`);
  const compact = d => d.toISOString().replace(/[-:]/g, '').replace('.000', '');
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: schedule.title, dates: `${compact(start)}/${compact(new Date(start.getTime() + 7200000))}`, details: schedule.notes, location: schedule.location })}`;
}
function ScheduleCard({ schedule }) {
  const past = schedule.completed || schedule.date < today();
  const Icon = schedule.category === 'Kuliner' ? Coffee : schedule.category === 'Outdoor' ? Sun : Heart;
  return <article className={`schedule-card ${past ? 'past' : ''}`}><div className="date-block"><span>{new Date(`${schedule.date}T12:00:00`).toLocaleDateString('id-ID', { month: 'short' })}</span><strong>{schedule.date.slice(8)}</strong><span>{schedule.date.slice(0, 4)}</span></div><div className="schedule-card-main"><span className="schedule-category"><Icon size={13} />{schedule.category}</span><h3>{schedule.title}</h3><div className="schedule-meta"><span><MapPin size={14} />{schedule.location}</span><span><Clock3 size={14} />{schedule.time.replace(':', '.')} WIB</span></div><p>{schedule.notes}</p></div><div className="schedule-card-side"><span className={`status-pill ${past ? 'done' : ''}`}>{schedule.completed ? <Check size={12} /> : <span className="live-dot" />}{schedule.completed ? 'Sudah jadi kenangan' : past ? 'Sudah berlalu' : 'Menunggu hari itu'}</span><a href={calendarLink(schedule)} target="_blank" rel="noreferrer" className="text-button">Simpan ke kalender <ArrowUpRight size={14} /></a></div></article>;
}
function AboutPage({ data }) {
  return <><PageHeading eyebrow="EVERY LOVE STORY IS BEAUTIFUL. THIS ONE IS OURS." title={<>Dua orang. <em>Satu cerita.</em></>} description="Sebuah tempat untuk mengingat bagaimana perjalanan ini dimulai." /><section className="about-section section-container"><div className="about-photo"><span className="tape" /><img src={image('photo-1473116763249-2faaef81ccda')} alt="Pantai yang tenang di sore hari" /><p className="handwritten">where our story begins ♡</p></div><div className="about-copy"><p className="eyebrow">HELLO, IT'S US</p><h2>{data.settings.names}</h2><p className="about-story">{data.settings.about}</p><div className="anniversary-label"><Heart size={22} /><div><span>Hari pertama dari selamanya</span><strong>{formatDate(data.settings.anniversary)}</strong></div></div><a className="text-button" href="#/kenangan">Buka lembar kenangan kita <ArrowRight size={16} /></a></div></section><LittleNote settings={data.settings} /></>;
}
function MemoryDialog({ memory, onClose }) {
  const [index, setIndex] = useState(memory.initialIndex ?? 0);
  const viewer = useRef(null);
  const media = memory.media[index];
  const move = direction => setIndex(i => (i + direction + memory.media.length) % memory.media.length);
  return <Dialog onClose={onClose} className="memory-dialog" title={memory.title}>
    <div ref={viewer} className="lightbox-media" tabIndex={0} aria-label="Pratinjau media, gunakan panah kiri atau kanan untuk berpindah" onKeyDown={e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); } }}>
      {media.type === 'video' ? <video key={media.url} src={media.url} controls playsInline /> : <img src={media.url} alt={media.name} />}
      {memory.media.length > 1 && <><button className="icon-button lightbox-prev" onClick={() => move(-1)} aria-label="Media sebelumnya"><ChevronLeft /></button><button className="icon-button lightbox-next" onClick={() => move(1)} aria-label="Media berikutnya"><ChevronRight /></button><span className="lightbox-count" aria-live="polite">{index + 1} / {memory.media.length}</span></>}
    </div>
    <div className="memory-detail"><p className="eyebrow">{memory.category} <span>·</span> {formatDate(memory.date)}</p><h2>{memory.title}</h2><p className="card-location"><MapPin size={15} />{memory.location}</p>
      <h3 className="album-grid-heading"><Images size={16} />Semua momen di kenangan ini <span>({memory.media.length})</span></h3>
      <div className="album-grid">{memory.media.map((item, i) => <button key={`${item.url}-${i}`} aria-pressed={index === i} onClick={() => { setIndex(i); viewer.current.scrollIntoView({ block: 'start', behavior: 'instant' }); viewer.current.focus({ preventScroll: true }); }} aria-label={`Lihat media ${i + 1}: ${item.name}`}>
        {item.type === 'video' ? <video src={`${item.url}#t=0.1`} preload="metadata" muted playsInline /> : <img src={item.url} alt={item.name} loading="lazy" />}
        <span>{item.type === 'video' ? <Film size={11} /> : <Camera size={11} />}{item.type === 'video' ? 'Video' : 'Foto'} {i + 1}</span>
      </button>)}</div>
      <p className="memory-story">{memory.story || 'Satu momen kecil yang akan selalu kita ingat.'}</p><div className="memory-signoff"><Heart size={15} /> safely kept in our little corner.</div>
    </div>
  </Dialog>;
}
function AuthDialog({ session, onClose, onSuccess }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => { e.preventDefault(); setBusy(true); setError(''); const form = new FormData(e.currentTarget); try { const values = Object.fromEntries(form); onSuccess(await (session.needsSetup ? db.setupOwner(values) : db.signIn(values))); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <Dialog onClose={onClose} title={session.needsSetup ? 'Buat akun Ruang Kita' : 'Masuk Ruang Kita'} className="auth-dialog"><span className="round-icon"><Heart size={26} strokeWidth={1.3} /></span><p className="eyebrow">JUST BETWEEN US</p><h2>{session.needsSetup ? <>Mulai cerita <em>kita.</em></> : <>Kembali ke <em>ruang kita.</em></>}</h2><p>{session.needsSetup ? 'Buat akun pertama. Akun pasangan bisa dibuat setelah masuk.' : 'Masuk dengan akunmu sendiri. Datanya tetap terbuka untuk kita berdua.'}</p><form onSubmit={submit}>{session.needsSetup && <label>Nama panggilan<input name="name" maxLength={80} autoComplete="nickname" placeholder="Nama yang tampil, misalnya Wildan" autoFocus /></label>}<label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="email@kamu.com" autoFocus={!session.needsSetup} /></label><label>Kata sandi<input type="password" name="password" required minLength={session.needsSetup ? 8 : 1} maxLength={128} autoComplete={session.needsSetup ? 'new-password' : 'current-password'} placeholder={session.needsSetup ? 'Minimal 8 karakter' : 'Kata sandi ruang kita'} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button disabled={busy} className="button submit-button">{busy ? <LoaderCircle className="spin" size={17} /> : <LockKeyhole size={15} />}{busy ? 'Sebentar, ya...' : session.needsSetup ? 'Buat Ruang Kita' : 'Masuk ke Ruang Kita'}<ArrowRight size={16} /></button></form><p className="auth-footnote"><LockKeyhole size={12} /> Kenangan terbuka untuk dilihat, hanya kita yang bisa mengelola.</p></Dialog>;
}
function Cms({ data, onEdit, refresh, notify, logout, finance, me, refreshFinance, onProfile }) {
  const [tab, setTab] = useState('memories');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remove = async () => { setBusy(true); setError(''); try { await db.deleteRecord(deleting.collection, deleting.item); await refresh(); setDeleting(null); notify('Data berhasil dihapus.'); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const complete = async schedule => { try { await db.saveRecord('schedules', schedule, { completed: !schedule.completed }); await refresh(); notify(schedule.completed ? 'Jadwal dikembalikan ke rencana.' : 'Satu date lagi jadi kenangan ♡'); } catch (e) { notify(e.message); } };
  return <section className="cms-section section-container"><div className="cms-heading"><div><p className="eyebrow"><LockKeyhole size={13} /> JUST BETWEEN US</p><h1>Ruang <em>kita.</em></h1><p>Rawat cerita yang sudah ada. Tulis yang berikutnya.</p></div><button className="text-button" onClick={logout}><LogOut size={16} /> Keluar</button></div><div className="cms-stats"><div><Camera size={21} /><strong>{data.memories.length}</strong><span>kenangan tersimpan</span></div><div><CalendarDays size={21} /><strong>{data.schedules.filter(s => !s.completed && s.date >= today()).length}</strong><span>date menanti</span></div><div><Heart size={21} /><strong className="stat-date">{formatDate(data.settings.anniversary)}</strong><span>cerita kita dimulai</span></div></div><div className="cms-tabs">{[['memories', Camera, 'Kenangan'], ['schedules', CalendarDays, 'Date Schedule'], ['settings', Settings, 'Tentang Kita'], ['account', Users, 'Akun Kita']].map(([value, Icon, label]) => <button key={value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}><Icon size={17} />{label}</button>)}</div>{tab === 'settings' ? <SettingsForm settings={data.settings} onSaved={async () => { await refresh(); notify('Cerita tentang kita sudah diperbarui.'); }} /> : tab === 'account' ? <AccountPanel finance={finance} me={me} refresh={refreshFinance} notify={notify} onProfile={onProfile} /> : <><div className="cms-list-heading"><h2>{tab === 'memories' ? 'Album kenangan' : 'Rencana bersama'} <span>({data[tab].length})</span></h2><button className="button button-small" onClick={() => onEdit({ collection: tab, item: null })}><Plus size={16} />{tab === 'memories' ? 'Tambah Kenangan' : 'Buat Date Baru'}</button></div><div className="cms-list">{data[tab].map(item => <div className="cms-row" key={item.id}>{tab === 'memories' ? <div className="cms-row-image">{item.media[0].type === 'video' ? <Film /> : <img src={item.media[0].url} alt="" />}</div> : <div className="cms-row-date"><span>{new Date(`${item.date}T12:00:00`).toLocaleDateString('id-ID', { month: 'short' })}</span><strong>{item.date.slice(8)}</strong></div>}<div className="cms-row-info"><h3>{item.title} {item.completed && <CheckCircle2 size={15} />}</h3><p>{formatDate(item.date, true)} <span>·</span> {item.location}</p><span className="cms-category">{item.category}</span></div><div className="cms-row-actions">{tab === 'schedules' && <button className={`icon-button ${item.completed ? 'checked' : ''}`} aria-label={item.completed ? 'Tandai belum selesai' : 'Tandai sudah selesai'} title={item.completed ? 'Tandai belum selesai' : 'Tandai sudah selesai'} onClick={() => complete(item)}><Check size={17} /></button>}<button className="icon-button" onClick={() => onEdit({ collection: tab, item })} aria-label={`Edit ${item.title}`}><Pencil size={16} /></button><button className="icon-button delete-button" onClick={() => { setError(''); setDeleting({ collection: tab, item }); }} aria-label={`Hapus ${item.title}`}><Trash2 size={16} /></button></div></div>)}</div>{!data[tab].length && <EmptyState icon={tab === 'memories' ? Camera : CalendarDays} title="Kita mulai dari sini, ya?" text="Klik tombol tambah di atas untuk menulis cerita pertamamu." />}</>}{deleting && <Dialog title="Hapus data" onClose={() => !busy && setDeleting(null)} className="confirm-dialog"><Trash2 size={28} /><h2>Hapus {deleting.collection === 'memories' ? 'kenangan' : 'jadwal'} ini?</h2><p>“{deleting.item.title}” akan dihapus dari halaman publik. Tindakan ini tidak bisa dibatalkan.</p>{error && <p className="form-error" role="alert">{error}</p>}<div className="form-actions"><button className="button button-outline" onClick={() => setDeleting(null)} disabled={busy}>Simpan saja</button><button className="button" disabled={busy} onClick={remove}>{busy ? 'Menghapus...' : 'Ya, hapus'}</button></div></Dialog>}</section>;
}
function SettingsForm({ settings, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => { e.preventDefault(); setBusy(true); setError(''); const values = Object.fromEntries(new FormData(e.currentTarget)); try { await db.saveSettings(values); await onSaved(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <form className="settings-form" onSubmit={submit}><div><h2>Hal-hal tentang kita.</h2><p>Detail kecil yang membuat ruang ini benar-benar milik kita.</p></div><div className="form-grid"><label>Nama kita<input name="names" defaultValue={settings.names} required maxLength={80} placeholder="Misalnya: Arga & Nara" /></label><label>Tanggal jadian<input name="anniversary" type="date" required defaultValue={settings.anniversary} /><span className="input-note">Penghitung hari di beranda mengikuti tanggal ini.</span></label></div><label>Kalimat kecil untuk kita<input name="tagline" required maxLength={200} defaultValue={settings.tagline} /></label><label>Cerita tentang kita<textarea name="about" rows={5} required maxLength={3000} defaultValue={settings.about} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}Simpan Perubahan</button></form>;
}
function Editor({ editor, onClose, onSaved }) {
  const { collection, item } = editor;
  const isMemory = collection === 'memories';
  const [media, setMedia] = useState(item?.media || []);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const upload = async files => {
    if (uploading || busy || !files.length) return;
    if (media.length + files.length > 12) { setError('Maksimal 12 foto dalam satu kenangan.'); return; }
    const problem = [...files].map(f => uploadProblem(f, PHOTO_TYPES)).find(Boolean);
    if (problem) { setError(problem); if (fileInput.current) fileInput.current.value = ''; return; }
    const picked = [...files]; setUploading(true); setError('');
    try { const result = await db.uploadPhotos(picked); setMedia(old => [...old, ...result]); } catch (e) { setError(e.message); } finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  };
  const submit = async e => { e.preventDefault(); if (isMemory && !media.length) { setError('Tambahkan setidaknya satu foto untuk kenangan ini.'); return; } setBusy(true); setError(''); const values = Object.fromEntries(new FormData(e.currentTarget)); const payload = isMemory ? { ...values, media } : { ...values, completed: item?.completed || false }; try { await db.saveRecord(collection, item, payload); await onSaved(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <Dialog title={isMemory ? 'Tulis kenangan' : 'Rencanakan date'} onClose={() => !busy && !uploading && onClose()} className="editor-dialog">
    <p className="eyebrow">{isMemory ? 'ANOTHER PAGE IN OUR STORY' : 'SOMETHING TO LOOK FORWARD TO'}</p>
    <h2>{item ? 'Rapikan' : isMemory ? 'Simpan' : 'Rencanakan'} <em>{isMemory ? 'kenangan.' : 'date kita.'}</em></h2>
    <p>{isMemory ? 'Tempat, waktu, dan perasaan yang tidak ingin kita lupa.' : 'Sisihkan sedikit waktu. Buat banyak kenangan.'}</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy || uploading}>
        <label>{isMemory ? 'Judul kenangan' : 'Nama date'}<input name="title" required maxLength={120} defaultValue={item?.title || ''} placeholder={isMemory ? 'Sore yang ingin kita ulang...' : 'Mau ke mana kita?'} autoFocus /></label>
        <label>Lokasi<input name="location" required maxLength={180} defaultValue={item?.location || ''} placeholder="Nama tempat, kota" /></label>
        <div className="form-grid"><label>Tanggal<input type="date" name="date" required defaultValue={item?.date || today()} /></label>{!isMemory ? <label>Jam (WIB)<input type="time" name="time" required defaultValue={item?.time || '16:00'} /></label> : <label>Kategori<select name="category" defaultValue={item?.category || 'Petualangan'}>{categories.slice(1).map(c => <option key={c}>{c}</option>)}</select></label>}</div>
        {!isMemory && <label>Kategori<select name="category" defaultValue={item?.category || 'Quality Time'}>{['Quality Time', 'Outdoor', 'Kuliner', 'Petualangan', 'Momen Spesial'].map(c => <option key={c}>{c}</option>)}</select></label>}
        <label>{isMemory ? 'Ceritakan momennya' : 'Catatan kecil'}<textarea name={isMemory ? 'story' : 'notes'} defaultValue={item?.story || item?.notes || ''} rows={4} maxLength={isMemory ? 10000 : 3000} placeholder={isMemory ? 'Apa yang bikin hari itu istimewa?' : 'Bawa apa, mau ngapain, atau kejutan kecil...'} /></label>
      </fieldset>
      {isMemory && <div className="upload-section"><label>Foto <span className="input-note">({media.length}/12)</span></label>
        <input ref={fileInput} className="sr-only" type="file" multiple accept={PHOTO_TYPES.join(',')} onChange={e => upload(e.target.files)} disabled={busy || uploading} tabIndex={-1} />
        <button type="button" className={`upload-zone ${dragging ? 'dragging' : ''}`} disabled={busy || uploading} onClick={() => fileInput.current.click()} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files); }}>{uploading ? <LoaderCircle size={28} className="spin" /> : <UploadCloud size={28} strokeWidth={1.3} />}<strong>{uploading ? 'Menyimpan momenmu...' : 'Klik atau taruh foto di sini'}</strong><span>JPG, PNG, GIF, WebP · foto besar otomatis diperkecil ke 500 KB</span></button>
        {media.length > 0 && <div className="upload-previews">{media.map((m, i) => <div key={`${m.url}-${i}`} className="upload-preview">{m.type === 'video' ? <video src={`${m.url}#t=0.1`} preload="metadata" muted /> : <img src={m.url} alt={m.name} />}<button type="button" className="icon-button" disabled={busy || uploading} aria-label={`Hapus ${m.name}`} onClick={() => setMedia(old => old.filter((_, n) => n !== i))}><X size={13} /></button>{i === 0 && <span>Sampul</span>}</div>)}</div>}
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions"><button type="button" className="button button-outline" disabled={busy || uploading} onClick={onClose}>Batal</button><button type="submit" className="button" disabled={busy || uploading}>{busy ? <LoaderCircle size={16} className="spin" /> : <Heart size={15} />}{busy ? 'Menyimpan...' : isMemory ? 'Simpan Kenangan' : 'Simpan Date'}</button></div>
    </form>
  </Dialog>;
}

createRoot(document.getElementById('root')).render(<App />);
