# Antara Kita

Website kenangan romantis dengan **React 19, Laravel 12, dan Vite 6**. Database default SQLite; MySQL juga tersedia melalui konfigurasi `.env`.

## Menjalankan

Memerlukan PHP 8.2+, Composer, Node.js 20+, serta ekstensi PHP SQLite, fileinfo, mbstring, dan GD untuk tes.

```sh
composer install
composer setup
npm install
npm run build
npm start
```

Buka **http://localhost:8088**. Klik **Ruang Kita** untuk membuat akun pengelola pertama. Setelah akun dibuat, formulir berubah menjadi login.

Untuk pengembangan, jalankan `npm run dev` di terminal kedua sambil `npm start` tetap aktif. Buka alamat Laravel di port 8088; Vite menyediakan aset dan pembaruan otomatis.

## Fitur

- Beranda publik satu layar (100dvh) dengan foto polaroid acak, parallax mengikuti kursor, nama pasangan, dan penghitung hari kebersamaan. Klik foto untuk membuka semua foto/video dalam album; tombol Acak foto memilih momen lain. Galeri lengkap tetap tersedia lewat navigasi bawah.
- Galeri publik, filter kategori, pencarian, urutan tanggal, dan detail album foto/video.
- CMS berlogin: tambah, edit, dan hapus kenangan, lokasi, tanggal, cerita, serta unggahan.
- Date schedule: lokasi, tanggal, jam WIB, kategori, catatan, status selesai, dan tautan Google Calendar.
- Pengaturan nama pasangan, cerita, kutipan, serta tanggal jadian default **28 Juni 2026**.
- **Dua akun pasangan**: akun pertama dibuat lewat Ruang Kita, akun kedua dibuat dari tab **Akun Kita** (maksimal 2 akun). Keduanya bisa melihat dan mengubah semua data; setiap catatan menyimpan siapa yang membuat, mengubah, dan mengunggah.
- **Rumah Tangga** (`#/rumah-tangga`, perlu login): gaji kedua pasangan dijumlah per bulan, lalu dibagi ke pos (keluarga, uang bulanan, tabungan, dll.). Setiap pos bisa dipecah lagi ke rincian yang ditambah sendiri. Bulan baru bisa disalin dari bulan sebelumnya.
- **Keuangan** (`#/keuangan`, perlu login): daftar pemasukan/pengeluaran per bulan, filter per jenis dan per orang, lampiran struk (JPG/PNG/GIF/WebP/PDF, maks. 5 file × 10 MB) beserta nama pengunggah. File hanya bisa dibuka lewat akun yang login, tidak lewat URL publik.
- Responsif, navigasi keyboard, dialog dengan focus trap bawaan browser, dan dukungan reduced motion.

Instalasi baru berisi **0 kenangan dan 0 jadwal**. Nama default **Febi Herlina Wati & Wildan Beckham Surtanik**, tanggal jadian **28 Juni 2026**. Akun awal dapat dibuat dari `OWNER_USERNAME` dan `OWNER_PASSWORD` saat seeding. Seeder tidak mengganti akun atau pengaturan yang sudah ada.

## Penyimpanan

- Database: `database/database.sqlite`.
- Foto/video: `storage/app/public/memories`, diakses melalui `public/storage`.
- Unggah hingga 12 file per album, maksimum 60 MB/file: JPG, PNG, GIF, WebP, MP4, WebM.
- `npm start` mengatur limit unggahan PHP untuk server lokal. Pada hosting atur `upload_max_filesize=60M`, `post_max_size=750M`, dan `max_file_uploads=12`, serta limit request web server yang sesuai.
- File asli dipertahankan saat kenangan dihapus atau media dilepas dari album; penghapusan album menghapus entri database.

`composer setup` digunakan saat instalasi pertama untuk menyiapkan `.env`, application key, database, contoh, dan storage link. Jangan jalankan ulang perintah ini pada aplikasi yang sudah dipakai karena key akan diganti. Untuk pembaruan gunakan `php artisan migrate --force`.

## Pemeriksaan

```sh
npm run build
php artisan test
node --test tests/memory-wall.test.js
```

Tes memakai database SQLite sementara dan penyimpanan upload terisolasi. Mencakup akses publik, login, pembatasan CMS, validasi, upload foto/video, CRUD kenangan/jadwal, serta pengaturan.

## Hosting

Arahkan document root ke `public/`, gunakan HTTPS, isi `APP_URL`, set `APP_ENV=production`, `APP_DEBUG=false`, dan `SESSION_SECURE_COOKIE=true`. Jalankan migrasi, `php artisan storage:link`, dan build Vite. Buat akun pemilik sebelum membagikan alamat website. Cadangkan database, `.env`, dan direktori media bersama-sama.

Untuk MySQL, isi `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, dan `DB_PASSWORD` di `.env`, lalu jalankan migrasi dan seeder saat instalasi pertama.

### Render + Supabase

1. Di Supabase **Storage**, buat bucket **public** bernama `memories` agar galeri dapat dilihat tanpa login. Ambil S3 access key, secret, endpoint, dan region dari pengaturan S3 Storage. S3 credentials berbeda dari anon/publishable key dan service-role key.
2. Di **Connect → Session pooler**, salin host, port (biasanya 5432), database, username, dan password PostgreSQL. Gunakan session pooler yang mendukung IPv4, bukan transaction pooler.
3. Di Render, buat **Blueprint** dari repo ini untuk membaca `render.yaml`. Jika Web Service sudah dibuat manual, pilih runtime **Docker** dan salin environment dari `render.yaml` ke pengaturan service; file YAML tidak otomatis diterapkan pada service manual.
4. Isi Environment berikut. Kredensial hanya disimpan di Render, bukan GitHub:

| Variable | Isi |
|---|---|
| `APP_KEY` | Hasil `php artisan key:generate --show`; simpan nilainya tetap pada redeploy |
| `APP_URL` | URL HTTPS service Render kamu |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Dari Supabase Session pooler |
| `DB_CONNECTION`, `DB_SSLMODE` | `pgsql`, `require` |
| `MEDIA_STORAGE` | `supabase` |
| `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY` | Kredensial S3 Storage Supabase |
| `SUPABASE_S3_REGION`, `SUPABASE_S3_ENDPOINT` | Nilai region dan endpoint S3 dari dashboard Supabase |
| `SUPABASE_STORAGE_BUCKET` | `memories` |
| `SUPABASE_STORAGE_PUBLIC_URL` | `https://PROJECT_REF.supabase.co/storage/v1/object/public/memories` |
| `OWNER_USERNAME`, `OWNER_PASSWORD` | Akun login awal, username minimal 3 dan password minimal 8 karakter |
| `OWNER_NAME`, `PARTNER_NAME`, `PARTNER_USERNAME`, `PARTNER_PASSWORD` | Opsional: nama tampilan dan akun pasangan (akun kedua). Hanya dibuat jika belum ada |
| `SUPABASE_FINANCE_BUCKET` | Opsional tapi disarankan: bucket **privat** untuk struk/bukti keuangan. Jika kosong, file disimpan di bucket `memories` dengan nama acak |

Container membangun React, menjalankan migrasi dan seeder, lalu melayani Laravel melalui Apache. Database dan foto berada di Supabase. Session/cache bersifat lokal: pengguna perlu login lagi setelah restart/redeploy. Seeding berulang tidak menghapus isi album atau mengganti password akun yang sudah ada. Hubungan GitHub saja belum mengisi kredensial database/storage.

Migrasi mengaktifkan Row Level Security pada tabel aplikasi untuk menutup akses Supabase Data API anonim. Laravel mengakses PostgreSQL langsung sebagai pemilik database (`postgres` melalui session pooler). Data API dapat dinonaktifkan jika tidak dipakai. Jangan membuka policy tulis anonim pada bucket; unggahan dilakukan server memakai S3 credentials.

Database lokal, file unggahan, dan akun lokal tidak ikut Git push. Deploy dimulai dari database Supabase yang dikonfigurasi. Foto belum dikompres otomatis; ukuran unggahan mengikuti file asli.
