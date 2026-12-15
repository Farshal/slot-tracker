# Slot Tracker

Aplikasi internal untuk mencatat pemakaian slot kontrak media dan menyusun rekap sisa slot siap kirim ke WhatsApp. Dibangun dari `PRD_Monitoring_Kontrak_Media_v2.md`.

## Menjalankan

Butuh Node 22 atau lebih baru. Dari folder ini:

```bash
npm install
npm run dev       # menjalankan API dan antarmuka sekaligus
```

Buka **http://localhost:5180**. Data contoh terisi otomatis pada penjalanan pertama, saat basis data masih kosong.

`npm run dev` menjalankan dua proses:

| Proses | Port | Alamat |
| --- | --- | --- |
| API (Express) | 5181 | http://127.0.0.1:5181 |
| Antarmuka (Vite) | 5180 | http://localhost:5180 |

Pakai `localhost`, bukan `127.0.0.1`, untuk port 5180. Vite mengikat alamat IPv6 sehingga `127.0.0.1:5180` menolak koneksi.

## Akun contoh

Sembilan akun admin dari data seed, semuanya memakai kata sandi yang sama:

```
fyuzka@gmail.com
kontrak2026
```

Akun ini hanya untuk pengembangan. Ganti kata sandinya sebelum dipakai sungguhan.

## Produksi

```bash
npm run build     # memeriksa tipe TypeScript lalu membangun antarmuka
```

Hasil build ada di `dist/`. Jalankan `node server/index.js` di belakang reverse proxy, lalu arahkan `/api` ke port 5181. Untuk deployment, set `PORT` bila port 5181 tidak tersedia.

## Struktur

```
server/
  index.js     Rute Express, sesi, aturan bisnis
  db.js        Penyimpanan JSON, perhitungan sisa slot, format rekap
  backup.js    Cadangan harian, pemulihan, retensi berkas
  bukti.js     Gambar bukti tayang: validasi, simpan, baca, bersihkan
  seed.js      Data contoh
data/
  db.json      Seluruh data. Ditulis atomik lewat berkas sementara
  backups/     Berkas cadangan, tidak ikut masuk git
  bukti/       Gambar bukti tayang, tidak ikut masuk git
src/
  pages/       Dashboard, Kontrak, KontrakDetail, Rekap, Induk, Login
  components/  Shell (navigasi), ui (tombol, dialog, status)
               charts (grafik SVG), SisaDashboard (rail sisa slot)
               InsightMedia (ringkasan per media)
  lib/         Klien API, tipe, format tanggal dan angka
```

## Cadangan dan pemulihan

Setiap berkas cadangan adalah salinan utuh `db.json`, jadi bisa diperiksa dan dipulihkan tanpa menyentuh data yang sedang berjalan. Semuanya tersimpan di `data/backups/` dan tidak ikut masuk git.

Cadangan dibuat otomatis dalam empat keadaan:

| Keadaan | Kapan | Retensi |
| --- | --- | --- |
| Harian | sekali sehari pada penyimpanan pertama hari itu, dan saat server dinyalakan | 30 berkas |
| Manual | saat admin menekan `Buat cadangan sekarang` di tab Cadangan | 20 berkas |
| Sebelum tindakan merusak | sebelum hapus kontrak, hapus item, hapus catatan pemakaian, reset data | 15 berkas |
| Sebelum pemulihan | tepat sebelum sebuah cadangan dipulihkan | 15 berkas |

Kuota retensi dipisah per jenis supaya cadangan harian rutin tidak menghapus cadangan tindakan merusak, yang justru paling dibutuhkan saat terjadi kesalahan.

### Memulihkan

Buka **Database → Cadangan**, pilih berkas, tekan `Pulihkan`, lalu ketik `PULIHKAN`. Sebelum menimpa, sistem menyimpan keadaan sekarang sebagai cadangan `sebelum-pulihkan`, sehingga pemulihan yang salah masih bisa dibalik.

Pemulihan mengakhiri semua sesi masuk, karena berkas lama membawa token login lama yang tidak bisa dibatalkan. Setelah memulihkan, masuk lagi dengan akun yang tersimpan di berkas cadangan itu. Hal yang sama berlaku pada `Reset data`.

### Kalau `db.json` rusak

Server mencoba membaca cadangan terbaru yang masih sah. Bila berhasil, data dimuat dari cadangan itu dan berkas rusaknya disimpan sebagai `data/db.json.rusak-<angka>`, tidak dihapus. Bila tidak ada cadangan yang sah, server mulai dengan basis data kosong dan mencatat sebabnya di log.

## Bukti tayang

Saat mencatat pemakaian slot, bukti tayang bisa diisi dua cara: tautan (`https://...`) atau gambar tangkapan layar. Jika bukti belum tersedia, pemakaian dapat disimpan dahulu sebagai **menunggu bukti**. Tambahkan tautan atau gambar kemudian melalui riwayat kontrak; nama pencatat pemakaian dan pelengkap bukti disimpan terpisah. Tautan bisa mati atau postnya dihapus, sedangkan gambar tersimpan di server, jadi tetap bisa diperiksa kapan saja.

| Hal | Ketentuan |
| --- | --- |
| Format | PNG, JPG, atau WebP |
| Ukuran maksimal | 5 MB |
| Tempat penyimpanan | `data/bukti/`, tidak ikut masuk git |
| Cara mengakses | lewat API, tetap di belakang login yang sama dengan aplikasi |

Yang diperiksa server sebelum gambar disimpan:

- Isi berkasnya, bukan namanya. HTML atau skrip yang diberi nama `.png` ditolak.
- Ukuran berkas, sebelum ditulis ke disk.
- Nama berkas dibuat server dalam bentuk `bukti-<uuid>.<ekstensi>`. Nama dari klien tidak pernah dipakai, jadi tidak ada cara menunjuk berkas lain di disk.

Gambar ikut terhapus saat catatan pemakaiannya dihapus atau dibatalkan. Server juga menyapu gambar yang tidak lagi dirujuk catatan mana pun ketika dinyalakan dan setelah reset data, dengan tenggang satu jam agar unggahan yang sedang berjalan tidak ikut terhapus.

Bila cadangan lama dipulihkan dan gambar yang dirujuknya sudah tidak ada, riwayat menampilkan `Gambar bukti tidak tersedia` alih-alih ikon rusak. Catatan tautannya tetap utuh.

## Cara kerja angka

- `sisa = kuota - terpakai`
- `kuota` mulai dari kuota awal item, lalu disesuaikan oleh mutasi bertipe `kuota`
- `terpakai` dihitung dari mutasi `pakai` dikurangi mutasi `kembali`
- Rekap hanya menghitung mutasi sampai tanggal yang dipilih

Sisa slot boleh minus. Kondisi ini muncul saat pemakaian melewati kuota, dan ditandai merah dengan label `lebih`.

## Aturan yang dijaga server

- Satu media hanya boleh punya satu kontrak dalam satu tema
- Nama media dan nama jenis slot tidak boleh kembar
- Tanggal berakhir tidak boleh sebelum tanggal mulai
- Kontrak yang sudah punya riwayat pemakaian tidak bisa dihapus, hanya diarsipkan
- Item yang sudah punya riwayat pemakaian tidak bisa dihapus
- Perubahan kuota wajib menyertakan alasan
- Pencatatan pemakaian wajib menyertakan judul konten

## Keamanan

Sesi disimpan sebagai token acak di cookie `ms_session` bertanda httpOnly dan divalidasi di server. Kata sandi di-hash dengan scrypt dan garam per pengguna.

Sebelum dipakai di luar pengembangan, ganti seluruh kata sandi seed, aktifkan HTTPS pada alamat aplikasi, dan salin folder `data/backups/` ke mesin atau penyimpanan terpisah secara berkala. Cookie sesi diberi atribut `secure` ketika server mendeteksi HTTPS langsung atau `X-Forwarded-Proto: https`; pastikan reverse proxy menetapkan header tersebut dengan benar. Panel **Database → Kesiapan** menampilkan apakah halaman dibuka lewat HTTPS, apakah masih ada kata sandi awal, dan apakah tersedia cadangan lokal yang dapat dibaca. Status salinan eksternal perlu dikonfirmasi oleh pengelola; aplikasi tidak dapat memverifikasinya. Cadangan lokal melindungi dari kesalahan aplikasi, bukan dari kerusakan perangkat penyimpanan.
