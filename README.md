# Antara Kita

Website kenangan romantis berbasis **React 19 + Vite 6**, dengan **Supabase** untuk login, database, dan penyimpanan foto. Website di-host di **Netlify**. Semuanya memakai paket gratis tanpa kartu kredit.

## Fitur

- Beranda publik satu layar (100dvh) dengan foto polaroid acak, parallax mengikuti kursor, nama pasangan, dan penghitung hari kebersamaan.
- Galeri publik, filter kategori, pencarian, urutan tanggal, dan detail album foto.
- Date schedule: lokasi, tanggal, jam WIB, kategori, catatan, status selesai, dan tautan Google Calendar.
- CMS berlogin (Ruang Kita): kenangan, jadwal, dan pengaturan "Tentang Kita".
- **Dua akun pasangan**: akun pertama dibuat dari tombol Ruang Kita, akun kedua dari tab **Akun Kita** (maksimal 2 akun). Keduanya bisa melihat dan mengubah semua data; setiap catatan keuangan menyimpan siapa yang membuat, mengubah, dan mengunggah.
- **Rumah Tangga** (`#/rumah-tangga`, perlu login): satu perhitungan untuk berdua. Gaji masing-masing per bulan dikurangi perkiraan pengeluaran rutin (keluarga, uang bulanan, tagihan, dll., bisa dipecah ke rincian). Sisanya ditampilkan sebagai yang bisa ditabung per bulan, beserta perkiraan tabungan 3 bulan sampai 5 tahun dan lama waktu mencapai target tabungan.
- **Keuangan** (`#/keuangan`, perlu login): pemasukan/pengeluaran per bulan, filter jenis dan orang, lampiran struk (foto atau PDF, maks. 5 file) beserta nama pengunggah. Struk disimpan di bucket privat dan dibuka lewat tautan sementara.
- **Unggahan**: hanya foto (JPG, PNG, GIF, WebP), maksimal **500 KB** per file. Foto yang lebih besar otomatis diperkecil di browser sebelum diunggah. GIF dan PDF harus sudah di bawah 500 KB.

## Menyiapkan Supabase (sekali saja)

1. Buat project di [supabase.com](https://supabase.com) (paket Free).
2. Buka **SQL Editor → New query**, tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu **Run**. Ini membuat tabel, aturan akses, dan bucket `memories` (publik) serta `finance` (privat). Aman dijalankan ulang.
3. Buka **Authentication → Sign In / Providers → Email**, matikan **Confirm email**, lalu simpan. Tanpa ini, akun baru harus mengklik email konfirmasi dulu.
4. Ambil **Project URL** dan **anon / publishable key** dari **Project Settings → API** (atau tombol **Connect**).

Setelah kedua akun dibuat, kamu boleh mematikan **Allow new users to sign up** di pengaturan Authentication. Database sudah menolak akun ketiga, jadi ini hanya lapisan tambahan.

## Deploy ke Netlify

1. Di [netlify.com](https://netlify.com), pilih **Add new site → Import an existing project → GitHub**, lalu pilih repo ini. Pengaturan build dibaca dari `netlify.toml`.
2. Di **Site configuration → Environment variables**, isi:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon / publishable key
3. Deploy. Setiap push ke `main` otomatis di-deploy ulang.
4. Buka website, klik **Ruang Kita**, dan buat akun pertama. Akun pasangan dibuat dari tab **Akun Kita**.

Anon key memang publik dan ikut terkirim ke browser. Keamanan data dijaga oleh Row Level Security di database. **Jangan pernah** memakai `service_role` / secret key di website.

## Menjalankan di komputer

```sh
npm install
cp .env.example .env    # isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm run dev
```

Buka **http://localhost:5173**. Data yang dipakai adalah data di project Supabase yang sama.

## Pemeriksaan

```sh
npm test
npm run build
```

## Catatan paket gratis

- Supabase Free: database 500 MB, storage 1 GB. Project di-pause jika tidak dipakai sekitar seminggu; aktifkan lagi dari dashboard Supabase.
- Netlify Free: cukup untuk website pribadi; website tidak "tidur".
