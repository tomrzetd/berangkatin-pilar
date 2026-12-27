# PILAR Hub

PILAR adalah kumpulan simulasi, lab maya, dan game belajar yang dibuat guru untuk dipakai di kelas. Semuanya dibuka dari satu halaman, yaitu Hub, dan paling enak dimainkan di layar sentuh besar (IFP) supaya beberapa siswa bisa maju bersama. Laptop dan HP juga bisa.

Coba langsung di browser: **https://tomrzetd.github.io/berangkatin-pilar/**

Tidak perlu daftar atau masuk akun. Setelah dibuka sekali, sebagian besar aplikasi tetap jalan walaupun internet putus.

## Kenapa dibuat

Banyak konsep sulit dipahami siswa karena hanya dibaca. Siswa membaca bahwa cahaya membelok di kaca, bahwa tekanan bergantung pada luas, atau bahwa gelas berisi air bisa ditemukan lewat irisan himpunan. Padahal konsep seperti itu paling cepat dipahami kalau siswa bisa mencoba sendiri, salah, lalu melihat kenapa salah.

Karena itu setiap aplikasi di PILAR disusun dengan pola yang sama:

1. **Mulai dari kejadian nyata.** Misalnya video kotak laser, petani yang lupa mencatat pupuknya, atau kabel internet di dasar laut.
2. **Siswa mencoba dulu, baru diberi nama konsepnya.** Siswa menggeser lensa sampai titik cahayanya mengecil. Setelah itu baru muncul istilah "titik fokus".
3. **Ada misi kecil yang berjenjang.** Setiap misi hanya bisa selesai kalau konsepnya benar-benar dipakai, jadi tidak bisa ditebak asal.
4. **Ditutup dengan kisah nyata dan tantangan rekayasa.** Contohnya Observatorium Bosscha, Palapa Ring, atau teropong dari pipa paralon. Siswa melihat bahwa yang barusan mereka coba dipakai orang sungguhan, dan mereka pun bisa membuatnya.

Hitungannya juga sungguhan. Pembiasan cahaya memakai hukum Snell, gerak bola memakai rumus parabola, dan alih aksara Sunda mengikuti kaidah Aksara Sunda Baku. Bagian-bagian ini diperiksa dengan uji otomatis yang dicocokkan ke rumus di buku pelajaran.

## Isi PILAR

Daftar lengkapnya ada di `apps/registry.js`. Berikut garis besarnya per mata pelajaran.

### IPA dan Fisika

| Aplikasi | Yang dilakukan siswa |
|---|---|
| 🔭 **Jalan Cahaya** | Menembakkan laser ke lensa, prisma, dan cermin. Kemudian mengirim pesan lewat serat optik, mengatur fokus kamera HP, dan merakit teropong. Ditutup dengan tiga proyek nyata yang bisa dibangun di sekolah. |
| 🫧 **Lab Maya Tekanan** | Membandingkan sepatu salju dengan ujung paku, menyelam di kolam, merancang lift hidrolik, dan menerbangkan drone dengan prinsip Bernoulli. |
| 🧲 **Gaya Lorentz** | Menebak arah gaya pada kawat berarus di dalam medan magnet, lalu membuktikannya. |
| 🔋 **Lab Baterai** | Mengecas baterai lithium-ion pelan dan cepat, melihat panas dan umur baterai, lalu merancang baterai HP dan mobil listrik. |
| 🎯 **Bola Sang Pemburu** | Duel dua tim mengatur sudut dan kecepatan awal. Siswa belajar gerak parabola dan jatuh bebas. |
| 〰 **SoundScope** | Melihat bunyi sebagai gelombang lewat mikrofon, membuat nada, mengirim pesan dengan bunyi, mengukur jarak seperti sonar, dan mengamati efek Doppler. |
| 🔬 **Microscope Lab** | Memakai mikroskop USB, melacak gerak mikroorganisme, dan menumpuk fokus. Bisa juga mengendalikan motor fokus dengan ESP32. |
| 🌋 **BioWeb Ciremai** | Menjelajahi jaring-jaring kehidupan Gunung Ciremai dalam 3D, dari puncak sampai sawah. |
| 🌍 **Atlas Bumi 3D** | Terbang ke kota atau koordinat mana pun, melihat siang dan malam yang sebenarnya, zona waktu, arah kiblat, dan memahami kenapa peta datar membesarkan Greenland. |

### Informatika

| Aplikasi | Yang dilakukan siswa |
|---|---|
| 🧪 **Lab Misteri Pak Taro** | Soal "Pupuk Ajaib" dari buku Informatika kelas VIII. Siswa menyiram, mencatat perubahan bunga sebagai simbol, mencari irisan, membaca kode biner tiap gelas, lalu merancang percobaannya sendiri. |
| 🤖 **Misi Gerbang Logika** | Komik interaktif kelas IX tentang operand, operator, biner, heksadesimal, dan gerbang NOT/AND/OR/NAND/NOR. |
| 🔌 **Papan Rangkai** | Merangkai gerbang logika dan IC 74HC di breadboard maya, lengkap dengan tabel kebenaran otomatis. |
| 🚚 **MBG Delivery Duel** | Dua tim berlomba mencari rute terpendek dari dapur ke sekolah. Siswa belajar algoritma rute. |
| ❄️ **Frost Breakout** | Game pemecah es dengan Mode Debug. Siswa bisa menghentikan game, menjalankannya baris demi baris, dan melihat isi "otak" game. |
| 🤖 **Di Dalam Tiny** | Melihat AI mungil Tiny21 menebak token demi token (rekaman model asli atau board Tiny lewat USB/Wi-Fi), bermain jadi AI, menangkap halusinasi, dan memahami kuantisasi. |
| ◈ **Rubik Orbit** | Memindai kubus Rubik asli dengan kamera, melihatnya dalam 3D, dan mencari langkah penyelesaiannya. |

### Matematika

| Aplikasi | Yang dilakukan siswa |
|---|---|
| 🌀 **Lingkaran Ajaib** | Melihat sinus dan kosinus lahir dari lingkaran satuan, membuat kurva Lissajous, dan menggambar hati dengan lingkaran berputar (deret Fourier). |
| 🐍 **Frost Snake** | Duel ular dua tim yang memakan jawaban hitungan yang benar. |

### Bahasa dan Literasi

| Aplikasi | Yang dilakukan siswa |
|---|---|
| 🔖 **Jejak Kata** | Membaca buku cerita, menandai kata kunci, lalu menyambungkannya ke topik besar dengan kabel. Hati-hati, ada topik jebakan. |
| 📜 **na Daluang** | Merakit aksara Sunda dari ngalagena dan rarangkén, menulis aksara di layar, mengubah nama menjadi aksara Sunda, dan kuis membaca. |

### Gerak dan Kreasi

| Aplikasi | Yang dilakukan siswa |
|---|---|
| ✍️ **Air Writing** | Menulis di udara dengan jari di depan kamera, termasuk latihan menebalkan huruf. |
| 🧩 **PuzzleSnap** | Mengubah foto menjadi puzzle yang bisa disusun ramai-ramai di layar sentuh. |

## Fitur Hub

- **Tiga tampilan.** Kalem (terang, bawaan), Gelap, dan Pink. Pilihan di Hub ikut terbawa ke aplikasi. Bagian panggung simulasi tetap dijaga agar mudah dilihat dari belakang kelas.
- **Ramah IFP.** Banyak siswa bisa menyentuh layar bersamaan tanpa memunculkan menu klik kanan. Tombolnya besar, dan semua bab di aplikasi baru dibuat muat satu layar tanpa perlu digulir.
- **Menyesuaikan perangkat.** Di IFP dengan GPU sederhana (misalnya Hisense dengan Mali-G52), efek berat otomatis dikurangi supaya tetap lancar.
- **Tanpa akun.** Kemajuan siswa disimpan di perangkat itu saja.
- **Pulse (opsional).** Guru bisa mengaktifkan hitungan pengunjung anonim dan "Chat dengan Developer" untuk mengirim saran atau laporan masalah. Fitur ini mati sampai pengguna sendiri menyalakannya.

## Jalan di mana saja

| Perangkat | Cara pakai |
|---|---|
| Browser (laptop, Chromebook, HP) | Buka alamat di atas. Bisa dipasang sebagai aplikasi (PWA) lewat menu browser. |
| Windows 64-bit | Installer `.exe` atau versi portable yang langsung jalan tanpa dipasang. |
| Linux 64-bit | `.AppImage` atau `.deb`. |
| Android: HP, tablet, dan IFP | Satu berkas `.apk`. Di IFP dan tablet, tampilan otomatis mendatar dan layar tidak mati sendiri. |

Versi Windows, Linux, dan Android membawa semua pustaka dan model AI di dalamnya, jadi tetap jalan tanpa internet. Unduh dari halaman **Releases → `native-latest`**. Berkas di sana dibuat ulang otomatis setiap ada perubahan di `main`. Panduan memasang di IFP ada di [`native/README.md`](native/README.md).

Fitur yang tetap butuh internet hanya Pulse dan model klasifikasi Teachable di Microscope Lab.

## Privasi dan keamanan

- PILAR tidak meminta nama, email, atau data siswa.
- Kamera dan mikrofon hanya dipakai di aplikasi yang membutuhkannya, setelah diizinkan. Gambarnya diolah di perangkat dan tidak dikirim ke mana pun.
- Basis data Pulse dilindungi aturan akses (Row Level Security). Kunci yang ada di repo hanya kunci publik.

Penjelasan lengkap dan cara melaporkan celah keamanan ada di [`SECURITY.md`](SECURITY.md).

## Untuk pengembang

```
index.html, app.js      Hub
apps/<nama>/            satu folder per aplikasi, berdiri sendiri
apps/registry.js        daftar aplikasi yang tampil di Hub
apps/_starter/          kerangka untuk aplikasi baru
core/                   bagian bersama: profil perangkat, penjaga sentuhan, Pulse
css/                    tema Hub, tema Kertas & Ceria, skin terang per aplikasi
labs/                   mesin fisika yang dipakai bersama
native/                 pembungkus Electron dan Android
pulse/                  skema basis data Pulse
tests/                  uji otomatis
tools/                  pembuat skin terang
docs/                   catatan dan gambar
```

Menjalankan di komputer sendiri cukup dengan server statis apa saja:

```bash
python3 -m http.server 8080
# buka http://localhost:8080
```

Menjalankan semua uji (tanpa `npm install`):

```bash
node tests/jalankan-semua.mjs
```

Menambah aplikasi baru:

1. Salin `apps/_starter/` menjadi `apps/nama-aplikasi/`.
2. Daftarkan di `apps/registry.js`.
3. Pasang `core/device-profile.js` supaya dapat skin, mode ringan, dan penjaga sentuhan.
4. Pastikan ada tombol kembali ke Hub dan kredit pembuat di bagian atas.
5. Minta izin kamera atau mikrofon hanya saat benar-benar dipakai.
6. Jalankan semua uji sebelum mengirim perubahan.

## Dukung pengembangan PILAR

PILAR hadir sebagai ruang belajar yang dapat diakses oleh sekolah mana pun. Semua fitur tetap gratis dan dukungan bersifat sukarela; tidak menjadi syarat untuk mengakses aplikasi. Berbagi PILAR kepada rekan guru, mencoba modul bersama siswa, dan menyampaikan masukan juga merupakan bentuk dukungan yang berarti.

Bagi Bapak/Ibu yang berkenan turut mendukung pengembangan, dukungan digunakan untuk membantu pengadaan perangkat uji, IFP, komponen elektronik, pengembangan aset 3D, pemeliharaan simulasi, dan hosting. Tersedia dua pilihan kanal dukungan pribadi pengembang (bukan rekening sekolah atau dinas):

### 1. QRIS

<p align="center"><img src="docs/gambar/qris-dukungan.png" alt="QRIS dukungan pengembang PILAR" width="260"></p>

Pastikan nama penerima di aplikasi pembayaran adalah **Kamonesan, Apps & Embedde** (Kuningan), NMID **ID1026641975259**. Jika berbeda, mohon tidak melanjutkan transaksi dan sampaikan melalui GitHub Issues.

### 2. PayPal

- [Dukung pengembangan melalui PayPal](https://www.paypal.com/donate/?business=jatihisivalley%40gmail.com&currency_code=USD)
- Akun tujuan: `jatihisivalley@gmail.com`

Pembayaran diproses oleh layanan pihak ketiga dan memerlukan koneksi internet. PILAR tidak menyimpan data pembayaran.

## Pembuat

Dibuat dan dirawat oleh :

`by : rizalabdurrahman05@guru.smp.belajar.id`

Saran, laporan masalah, dan ide aplikasi baru bisa dikirim lewat GitHub Issues atau tombol Chat di Hub.

## Cara PILAR dibuat

PILAR dirancang, diuji di kelas, dan dirawat oleh guru. Sebagian kode dan teks ditulis dengan bantuan asisten AI (Claude), lalu diperiksa, dicoba di perangkat sungguhan, dan disesuaikan dengan kebutuhan kelas. Uji otomatis di `tests/` dan GitHub Actions memeriksa hitungan fisika, logika, dan aksara setiap ada perubahan.

Aplikasi sudah dicoba di browser laptop, Electron, dan IFP Android, tetapi belum di semua merek perangkat. Kalau ada yang tidak berjalan mulus di perangkat Bapak/Ibu, mohon kabari lewat Issue beserta merek dan tipe perangkatnya.

## Lisensi

- **Kode** memakai lisensi [MIT](LICENSE). Bapak/Ibu boleh memakai, mengubah, dan membagikan ulang, termasuk memasangnya di sekolah lain, asalkan pemberitahuan hak cipta tetap disertakan.
- **Konten belajar** buatan PILAR (cerita, misi, soal, dan gambar buatan sendiri) memakai [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.id). Boleh diadaptasi untuk kelas sendiri, dengan menyebut sumber dan membagikan hasil adaptasinya dengan lisensi yang sama.
- **Pustaka, font, citra, dan data pihak ketiga** memakai lisensinya masing-masing. Daftarnya ada di [`KREDIT.md`](KREDIT.md).

## PILAR Jelajah — dunia simulasi lokal

Buka **PILAR Jelajah** dari Hub atau `apps/pilar-jelajah/index.html`.

- **Ciremai Drive Lab v0.6.4**: Teslaroy R 12 AL, Yamaha 125ZR (Shazwan Jafri, CC BY 4.0), cadas dan diorama benteng fiktif karya Rizal Abdurrahman, pengendara berhelm full-face
  biru motif petir, 25 blok khusus dan enam preset Blockly, satwa
  acak, safe autonomous driving berbasis aturan, HUD keputusan AI dengan jalur prediksi, panah dan target holografik; lapisan pencegah kontak dalam model simulasi; praktikum.
- **Kuningan Virtual City alpha 0.3.3**: 174 ruas jalan, 2.860 tapak bangunan OSM,
  Drive bebas dengan collision, Virtual Tour dengan Put Here (titik penanda = posisi awal Drive dan reset), mini-map berlegenda, peta tersimpan, kendaraan dan cuaca,
  detail jalan/fasad/atap, eksperimen lalu lintas enam varian bentuk mobil NPC karya Rizal Abdurrahman; tanpa sepeda/motor kosong (125ZR berpengendara khusus pemain).
  Kedua map memakai PBR + Fresnel dan refleksi planar jalan basah pada tier
  tinggi; City menambahkan probe refleksi lokal bertahap untuk bodi mobil; belum merupakan path tracing penuh atau peta fotorealistis lengkap.
- **PILAR World Asset Library**: `assets/world/`, dengan katalog lisensi, hash,
  aset terpasang dan calon aset, dipakai bersama kedua map.

Lihat [arsitektur dan cara membangun ulang](docs/pilar-jelajah.md).
