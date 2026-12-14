# PILAR Gitar 3D — Lab Resonansi
Aplikasi mandiri di apps/guitar-3d/, terdaftar di Hub dan ditautkan dari SoundScope.
- Three.js r128 lokal; model solid-body, fret, pickup, hardware, tekstur kayu dan pencahayaan dibuat prosedural. Tangan opsional merupakan ilustrasi artikulasi, bukan motion capture.
- Audio Web Audio + sintesis Karplus–Strong; tidak memakai rekaman, score, model, atau WASM Natamai. Demo hanya rangkaian nada latihan orisinal.
- Fretboard 6 × 13 posisi, klik/ketuk pada model, tombol A–H (A S D F G H), kontrol tegangan, posisi petik, damping, overdrive, tone, grafik waveform dan FFT.
- Cache offline mengikuti service worker PILAR setelah halaman dan dependensi berhasil dimuat online dan dikontrol service worker; bukan jaminan offline pada kunjungan pertama.
- Inspirasi visual: https://natamai.com/guitar/ (tidak ada afiliasi). Untuk mengintegrasikan engine atau aset Natamai ke repo publik, verifikasi izin redistribusi terlebih dahulu.
## Uji manual
1. Buka Hub, pilih Gitar 3D, atau buka dari SoundScope. Pastikan tombol kembali dan layar penuh bekerja.
2. Aktifkan audio, tekan senar E2 open dan fret 12. Indikator frekuensi seharusnya sekitar 82,4 dan 164,8 Hz pada tegangan 1×.
3. Sentuh fret model, ubah kamera, aktifkan tangan, putar demo; ubah tempo dan stop.
4. Ubah tegangan 1,44×: frekuensi naik 20%; ubah damping dan drive, amati gelombang.
5. Muat lewat HTTPS, tunggu aset tersimpan, uji offline, ukuran layar HP/IFP, dan fallback bila WebGL tidak ada.
