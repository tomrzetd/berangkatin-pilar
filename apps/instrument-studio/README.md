# PILAR Virtual Instrumentation Studio
Six interactive procedural 3D instruments, local Three.js r128, independent Web Audio DSP and 16-step ensemble. Guitar Pro remains available. No imported Natamai assets or copyrighted song playback.
- Guitar and 20-string kacapi siter: fractional-delay string synthesis.
- Five paired-tube angklung units: damped harmonic modes, contact noise, repeated shake.
- Seven saron bars: inharmonic modes, damping when striking next bar.
- Kendang: four strike zones, membrane-mode approximation and noise.
- Six-hole suling: harmonic air-column model, breath noise, hold/release.
- All tuning and fingering for traditional instruments are illustrative rather than measured or authoritative; visuals are procedural approximations.
- Reference for kacapi siter form: https://e-journal.stkipsiliwangi.ac.id/index.php/empowerment/article/download/624/454 . All assets generated locally.
- Offline after successful first load via PILAR runtime cache; no external dependencies beyond existing local Three.js.
- Test: node apps/instrument-studio/test/dsp.test.js
- Manual: desktop/IFP, touch all pads and model hit targets, hold suling/angklung, switch instruments during ensemble, verify audio unlock and orbit, navigate Hub/SoundScope, reload offline. Browser rendering and audio device testing required.
