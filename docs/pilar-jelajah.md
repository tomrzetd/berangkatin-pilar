# PILAR Jelajah
**Dunia simulasi lokal / lab mobilitas berbasis inkuiri**

PILAR Jelajah adalah nama payung dua map: Ciremai Drive Lab v0.6.4 dan Kuningan Virtual City alpha 0.3.3
(rekonstruksi dan lab lalu lintas awal). Buka dari Hub atau
`apps/pilar-jelajah/index.html`, melalui server statis, GitHub Pages atau
PILAR Hub Desktop/Android. File individual di repo tidak dirancang dibuka
langsung dengan `file://`; runtime **tidak memerlukan CDN/API**.

## Struktur

- `apps/pilar-jelajah/`: pemilih map.
- `apps/ciremai-drive-lab/`: runtime v0.6 (HTML + bundle).
- `apps/kuningan-virtual-city/`: runtime kota + database lokal OSM.
- `core/world/assets.mjs`: resolver aset yang dipakai bersama.
- `core/world/traffic.mjs`: model arus lalu lintas jalur tunggal, fixed-step.
- `core/world/street-props.mjs`: model prosedural asli roda dua dan gerobak; kota tidak merender manusia NPC; pengendara Yamaha 125ZR dipilih pengguna.
- `core/world/vehicles.mjs`: motor Vega oranye-hitam dari foto referensi,
  plat Teslaroy, profil dinamika motor/mobil.
- `core/world/weather.mjs`: shader PBR/Fresnel, hujan, reflected render pass.
- `core/world/wildlife.mjs`: model satwa prosedural dan animasi.
- `assets/world/`: 16 model, tekstur/material, HDRI dan impostor bersama;
  katalog menyimpan SHA-256, sumber, pencipta, lisensi, dan status.
- `developer/pilar-jelajah/`: source, file lock npm, converter OSM dan build.

## Data kota dan eksperimen

Data OpenStreetMap diambil dari API map bbox
`108.4718,-6.9865,108.4809,-6.9774` (27 Desember 2026).
Database hasil ekstrak ODbL terdapat di
`apps/kuningan-virtual-city/data/kuningan.json`, 174 ruas jalan,
2.860 tapak bangunan, dan dua landmark. Tapak jalan/bangunan sesuai data;
tinggi kosong diperkirakan secara deterministik. Jaringan jalan menggunakan
proyeksi lokal meter, bukan CRS presisi tinggi.
Fasad prosedural, kubah ilustratif, gerobak, jalur dan marka simulasi,
lampu serta detail bangunan **tidak** merupakan survei atau representasi
persis keadaan lapangan. Titik lampu adalah alat eksperimen.
Ruas Siliwangi digunakan sebagai koridor ujicoba NPC dengan model mengikuti kendaraan dan fase lampu. Pemain memiliki kemudi koordinat dunia bebas, dapat berbelok ke jalan lain dan mundur. Virtual Tour menyediakan orbit/pan/zoom, klik peta atau scene untuk memilih lokasi jalan, balik arah dan Put Here. NPC tetap berjalan pada koridor eksperimen (bukan sistem lalu lintas multi-persimpangan). Perubahan fase/volume dapat diuji dan data diekspor CSV.

## Build dan uji

Gunakan Node 20+ dan Python 3 (tanpa paket Python ekstra).
Dari root repo:

```sh
cd developer/pilar-jelajah/ciremai
npm ci
npx esbuild app.js --bundle --minify --format=esm --outfile=app.bundle.js
python build.py
node vehicle-test.mjs
node test.cjs
node car-test.mjs
# Opsional: paket HTML file:// standalone yang menanam seluruh aset
python build.py --standalone
python verify-package.py
cd ../../..
# Kota memakai Three.js + esbuild yang sama, lock ada di folder Ciremai
cd developer/pilar-jelajah/ciremai
NODE_PATH="$PWD/node_modules" npx esbuild ../city/city.js --bundle --minify --format=esm --outfile=../../../apps/kuningan-virtual-city/city.bundle.js
cd ../../..
node tests/jalankan-semua.mjs
python -m http.server 8765
```

Native packaging otomatis menyalin `apps`, `core`, dan `assets`. Source
pengembangan dan npm dependencies dikecualikan. Tidak mengunduh asset lagi
untuk runtime. PILAR Hub PWA menggunakan cache setelah penggunaan pertama;
native membawa berkas lokal. Pengujian native packaging tidak sama dengan
memverifikasi frame rate pada setiap HP atau laptop fisik.

## Cara menambah aset reusable (tanpa biaya lisensi)

1. Prioritaskan CC0; CC BY diperbolehkan dengan kredit nama, tautan karya,
   lisensi dan keterangan modifikasi. Jangan memasukkan aset NC, ND,
   editorial-only, aset game komersial atau model tanpa izin publikasi.
2. Unduh dari sumber resmi bila tersedia. `candidate` pada katalog berarti
   sumber ditemukan, belum diunduh, belum terintegrasi; jangan klaim siap.
3. Blender: satuan meter, pivot logis, normal keluar, PBR, geometri bersih;
   *apply transforms*, GLB dengan tekstur embedded, LOD bila perlu.
4. Optimasi glTF Transform: tekstur WebP/KTX2, geometry Meshopt bila loader
   mendukung; uji di perangkat mobile. Simpan aset berkualitas sesuai
   anggaran GPU, jangan replikasi 1 model per map.
5. Tambah file, lisensi/atribusi, SHA-256 dan data katalog. Model pengguna
   tidak otomatis menjadi CC0/CC BY; catat izin spesifik.
6. Tambahkan pemetaan di `core/world/assets.mjs`, gunakan resolver di map,
   uji `node apps/pilar-jelajah/test-world.js` serta browser.
7. Untuk aset lokal hasil photogrammetry, dapatkan izin dari pemilik objek
   dan hindari wajah/plat kendaraan atau informasi privat yang dapat dikenali.

Prioritas berikutnya: fasad ruko dan angkringan hasil fotogrametri lokal,
GLB motor/sepeda/satwa berlisensi bebas dan rig, LOD dan instancing,
jalan/marka lebih presisi, OSM routing dan beberapa persimpangan,
kemacetan serta Blockly kendali lampu lalu lintas.

## v0.6 · kendaraan, keselamatan satwa, cuaca

- Vega 2006: model 3D orisinal prosedural, berdasarkan empat foto yang diberikan
  pengguna. Velg racing alloy dan pengendara laki-laki berhelm full-face biru motif petir; tangan mengikuti kemudi, badan miring dengan motor. Bukan scan CAD, spesifikasi pabrikan atau simulasi keselamatan dunia nyata.
  Foto tidak dimasukkan ke repositori. Profil massa mencakup pengendara ilustratif.
- Ciremai: monyet ekor panjang, babi hutan, lutung Jawa sebagai tantangan hipotetis.
  Kehadiran monyet ekor panjang dan babi hutan didokumentasikan penelitian Universitas
  Kuningan (https://rama.uniku.ac.id/id/eprint/131/); monyet ekor panjang juga
  diteliti di Blok Cibeureum (https://journal.uniku.ac.id/index.php/wanaraksa/article/view/9020).
  Lutung Jawa tercatat dalam laporan konservasi setempat. Lokasi penyeberangan
  di simulasi bersifat fiktif. AI deterministik (bukan ML): jaga lajur, sensor,
  ACC/AEB, estimasi jarak rem; hindari menyalip satwa, lanjut jika aman.
- Cuaca: cerah, mendung, hujan, kabut. Jalan basah memakai material PBR,
  Fresnel dari ray refleksi analitik dan ripple; mode detail menambahkan render
  ulang scene melalui kamera cermin planar terbatas hingga 384 piksel per sisi / 5,5 Hz. Ciremai memakai
  bidang lokal di sekitar kendaraan; permukaan yang tidak sebidang beralih ke
  refleksi langit. Tidak ada hardware ray tracing atau path tracing penuh.
- Kota: menu Drive / Virtual Tour; peta tersimpan di Tour dengan legenda.
  Data geografis tetap OSM lokal. NPC lalu lintas hanya berupa mobil dengan variasi cat, tanpa motor atau sepeda tanpa pengendara. Pengendara Vega yang dipilih pengguna tetap memakai rig prosedural orisinal.
- Donasi bersifat opsional melalui PayPal eksternal, membutuhkan koneksi internet.
  Pemilik akun harus memeriksa kelayakan dan tujuan pembayaran.

### City 0.2.1 · hotfix kemudi dan trafik

- NPC memakai mobil GLB lengkap dengan roda dan enam variasi warna; roda dua NPC dihapus sementara. Vega pribadi dan pengendaranya tetap tersedia.
- Kemudi memakai konvensi lateral/yaw yang sama dengan Ciremai, sudut roda depan Ackermann, respons bodi, langkah fisika tetap 120 Hz dan kamera chase yang mengikuti arah kendaraan secara halus. Sambungan koridor OSM diperhalus dengan deviasi terbatas 0,65 m; bukan navigasi bebas seluruh jaringan jalan.
- Uji regresi arah kiri/kanan di empat orientasi dunia, pelepasan kemudi, kontinuitas tikungan, dan trafik pada tiga kepadatan.

### City 0.3 · eksplorasi bebas, collision, refleksi

- `core/world/city-drive.mjs`: dinamika bicycle model koordinat dunia, 120 Hz; sudut roda dan lag input, mundur, grip jalan basah dan batas area. Broad phase spatial hash, jejak kendaraan berorientasi, poligon bangunan dan hitbox tiang, pohon serta gerobak. NPC berhenti jika pemain menutup jalur; collision memakai proxy 2D, bukan simulasi deformasi.
- Drive: WASD/sentuhan, S rem lalu tahan untuk mundur, spasi rem penuh; kamera Chase, Scenic, Bonnet dan Orbit; seret, scroll atau pinch. Tour: panning/orbit/zoom dan WASD/QE, klik jalan di scene/peta, pilih arah, Put Here memeriksa lokasi aman sebelum kembali ke Drive.
- Refleksi: shader permukaan basah Schlick/Fresnel, noise genangan dua skala, gelombang, filter lima tap, transisi batas UV dan render target mengikuti aspek. Probe kubus lokal pada material cat/metal/kaca pemain di City, capture per-face bertahap (6 sisi, double buffer), HDRI sebagai fallback; tidak dikombinasikan dengan pass planar hujan dalam frame yang sama. Ini PBR/refleksi raster, **bukan hardware ray tracing**.
- LOD mobil NPC turunan Teslaroy asli (72.768 menjadi 14.680 segitiga, ~80% lebih sedikit), jarak adaptif dan hysteresis. Batching geometri jalan/bangunan tetap dipakai; peta statis dicache di canvas, bayangan diperbarui sesuai posisi dan interval. Performa HP fisik perlu diuji lebih lanjut. Analisis teknis arsip referensi Eden Falls mengilhami probe lokal dan pembatasan update; kode/asset game tidak dipakai.
- Kanal dukungan sukarela QRIS dan PayPal hanya ada di README.

### Ciremai 0.6.2 / City 0.3.1 · prediksi jalur dan titik keberangkatan

- Ciremai: sensor memakai selubung bodi kendaraan berdasarkan yaw, lebar/panjang dan margin penghalang; ACC menilai sapuan lintasan, AEB antisipatif, batas langkah independen agar autopilot tidak maju melewati jarak aman. Guard adalah batas numerik edukatif bila model rem tidak cukup; bukan jaminan keselamatan di kendaraan nyata. Penghalang statis boleh dilewati saat lajur alternatif aman; satwa memesan kedua lajur sampai penyeberangan selesai.
- HUD dan overlay 3D PILAR memperlihatkan prediksi pengendali asli (simulasi klon state, horizon 8 detik), batas lintasan, panah, target bumper dan kotak objek sensor. Biru: jalur; hijau: perubahan lajur; amber: pengereman/berhenti. Tidak memakai UI atau aset sistem kendaraan komersial. Prediksi menyimpan asumsi satwa belum selesai menyeberang.
- City: Put Here memindah model dan state fisika ke **pose penanda yang sama** (snap ke ruas yang dapat dilalui), lalu masuk Drive. Jika titik terisi NPC, tidak memindahkan ke titik lain diam-diam. Reset Drive mengulang pose keberangkatan terpilih; pergantian mode mempertahankan posisi; pergantian tipe kendaraan ditolak bila footprint baru tidak muat. Mini-map dan legenda tetap terlihat saat Drive; sentuh untuk kembali ke Tour.
- Uji regresi: 39 kasus tambahan sensor footprint, termasuk rem terlambat, tiga nilai grip, dua kendaraan dan 18 keberhasilan menghindar; prediksi tidak memutasi state asli.

### Ciremai 0.6.3 / City 0.3.2 · Yamaha 125ZR dan tata letak HUD

- [125ZR oleh Shazwan Jafri](https://skfb.ly/pMAUN), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), menggantikan model Vega prosedural sebagai motor pilihan pemain. GLB lokal dioptimalkan dari 3.580 mesh / 301.166 segitiga menjadi 54 mesh kelompok material/artikulasi / sekitar 80 ribu segitiga. Roda depan, belakang, kemudi dan pengendara asli PILAR tetap dianimasikan. Profil fisika sebelumnya adalah model pembelajaran aproksimatif, bukan spesifikasi pabrikan.
- HUD sensor dan AI kini disusun vertikal dengan jarak responsif berdasarkan tinggi konten. Di City, tombol kendaraan/kamera/reset berada setelah judul, subjudul dan creator ID, termasuk saat teks nama jalan membungkus.
- Proses aset: `developer/pilar-jelajah/assets/prepare-125zr.py` dan `simplify-125zr.py`; sumber & lisensi di `assets/world/licenses/125zr-CC-BY-4.0.md`.

### Ciremai 0.6.4 / City 0.3.3 · Paket model internal Rizal

- 11 GLB dari myasset.zip dikelola dalam pustaka bersama: enam tipe bodi mobil (dua pasangan LOD), dua relief cadas, dan benteng yang ditempatkan sebagai diorama fiktif jauh dari jalan Ciremai. Tidak mengubah peta OSM atau mengklaim situs sejarah lokal.
- NPC memakai skala yang tidak melebihi footprint fisika, empat pivot roda, cat beragam, lapisan kaca/lampu bergaya dan LOD dekat/jauh. Kendaraan pilihan pemain tetap Teslaroy dan 125ZR.
- Material batu nonmetalik dan variasi pigmen prosedural. Cadas tidak memasuki ruas uji, sehingga kendali otonom dan fisika dasar tidak diubah.
- Sumber: aset buatan Rizal Abdurrahman; lihat [catatan aset](../assets/world/licenses/rijal-myasset.md). Script persiapan: `developer/pilar-jelajah/assets/prepare-rijal-pack.py`.
