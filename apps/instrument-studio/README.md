# PILAR Virtual Instrumentation Studio v2
Solo, Ensemble 2–4 stasiun sentuh, Bengkel Rekayasa, enam instrumen dengan model 3D lokal. Gitar Lab lama dipensiunkan (URL redirect).
Bengkel: desain berbasis rasio, rumus ideal, dimensi model dibangun ulang saat slider dilepas; bukan FEM atau penyeteman terkalibrasi.
MIDI format 0/1 PPQ, running status, tempo, durasi, velocity, pemetaan jalur dan mute, piano roll. Tidak mendukung SMPTE, format 2, CC/pedal/pitch bend, atau reproduksi General MIDI lengkap; playback timer browser, bukan DAW sample-accurate. Maksimum 4 MB, 20.000 nada, 32 jalur dan 10 menit. Contoh Frère Jacques tradisional dengan pengiring baru; Pola Ciremai orisinal. Impor lokal.
Model dan suara prosedural, tanpa aset Natamai; laras tradisional ilustratif. Rujukan: https://midi.org/standard-midi-files ; https://newt.phys.unsw.edu.au/jw/strings.html ; https://folkroom.org/art-forms/kacapi ; https://ich.unesco.org/en/RL/indonesian-angklung-00393 .
Uji: node tests/jalankan-semua.mjs; CI browser screenshot dan smoke test. Perlu inspeksi screenshot serta uji IFP nyata sebelum mengklaim realisme fotografis atau multitouch fisik. Offline mengikuti cache PILAR.
CI job studio-browser stores six model screenshots, workshop, ensemble and mobile. Inspect artifact pilar-studio-screenshots. The job checks layout and UI, not photographic fidelity or physical multitouch.
