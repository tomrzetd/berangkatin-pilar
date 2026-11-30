# TinySerial — kabel USB ke Tiny21 dari PILAR APK

WebView Android (dipakai APK PILAR) **tidak punya Web Serial**, jadi aplikasi
`apps/tiny-ai/` memakai plugin native ini lewat `core/tiny-link.js`
(`Capacitor.Plugins.TinySerial`). Di Chrome/Edge laptop dan PILAR PC (Electron)
plugin tidak dipakai: Web Serial langsung jalan.

## Memasang (bawaan mati)

Build APK dengan variabel lingkungan `PILAR_TINY_SERIAL=1`. Langkah 5 di
`patch-android.mjs` lalu:

1. menyalin `TinySerialPlugin.java` ke paket `id.berangkatin.pilarhub`;
2. menambah `registerPlugin(TinySerialPlugin.class)` di `MainActivity`;
3. menambah dependensi `com.github.mik3y:usb-serial-for-android:3.8.1` dan
   repositori `https://jitpack.io`.

## Status uji

**Belum dicoba di build CI maupun IFP sungguhan.** Yang perlu dicek pertama kali:

- build Gradle berhasil (versi pustaka & letak blok `repositories` bisa berbeda
  per versi Capacitor);
- port USB IFP mana yang tersambung ke sistem Android (port depan kadang ke PC OPS);
- dialog izin USB muncul dan board terdeteksi (ESP32-S3 `303A:1001`, STM32 `0483:5740`,
  CH340/CP210x bawaan pustaka).
