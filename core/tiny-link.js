/* PILAR · Tiny Link — menyambungkan aplikasi PILAR ke board Tiny21 (ESP32-S3/P4, STM32).
 *
 * Satu API untuk tiga jalur:
 *   'serial'  kabel USB.  Chrome/Edge laptop & PILAR PC (Electron): Web Serial.
 *             PILAR APK Android/IFP: plugin native TinySerial (lihat native/android/tiny-serial/).
 *   'wifi'    http://<ip-tiny>/api/ask (jawaban saja, tanpa jejak peluang).  Hanya dari
 *             PILAR APK/PC atau halaman http:// — halaman https (GitHub Pages) diblokir browser.
 *
 * Protokol USB = CLI Tiny21: kirim "/viz on" lalu pertanyaan per baris; board menjawab
 * baris "@V {json}":  {"ev":"q"} {"ev":"read","c":".."} {"ev":"tok","c":"..","ms":12,"top":[["Pa",91],..]}
 * {"ev":"end","route":"model","text":"..","prompt":6,"gen":9,"ms":54}.  Perintah lain (mis. "pin 2 on",
 * "/pet nyala") dikirim apa adanya dengan link.cmd().  Selama /viz aktif LCD bulat Tiny ikut
 * menampilkan "Tiny berpikir" (token + cincin keyakinan).
 *
 *   const link = new TinyLink();
 *   await link.connect('serial');            // atau link.connect('wifi', '192.168.4.1')
 *   link.on('ev', e => ...);                  // semua peristiwa @V
 *   const end = await link.ask('apa ibu kota jepang');
 *   link.cmd('pin 2 on');
 */
(function (global) {
  'use strict';
  const enc = new TextEncoder();

  class TinyLink {
    constructor() {
      this.kind = null;          // 'serial' | 'wifi' | null
      this.host = '';
      this.h = {};               // pendengar
      this.buf = '';
      this.waiting = null;       // {resolve, reject, timer}
      this.lines = [];           // baris teks biasa terakhir (balasan perintah)
    }
    static serialAvailable() { return !!(global.navigator && navigator.serial) || !!TinyLink.nativeSerial(); }
    static nativeSerial() { const c = global.Capacitor; return c && c.Plugins && c.Plugins.TinySerial ? c.Plugins.TinySerial : null; }
    static wifiAllowed() { return location.protocol !== 'https:' || !!global.Capacitor || /electron/i.test(navigator.userAgent); }

    on(name, fn) { (this.h[name] = this.h[name] || []).push(fn); return this; }
    emit(name, v) { for (const f of this.h[name] || []) try { f(v); } catch (e) { console.error(e); } }

    async connect(kind, host) {
      await this.close();
      if (kind === 'wifi') {
        if (!TinyLink.wifiAllowed()) throw new Error('Halaman https tidak boleh memanggil Tiny lewat Wi-Fi. Pakai USB, atau buka dari PILAR APK/PC.');
        this.host = String(host || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        const r = await fetch('http://' + this.host + '/api/info', { cache: 'no-store' });
        const info = await r.json();
        this.kind = 'wifi';
        this.emit('state', { on: true, kind: 'wifi', info });
        return info;
      }
      const nat = TinyLink.nativeSerial();
      if (nat) {                                       // PILAR APK: plugin native usb-serial
        await nat.connect({ baudRate: 115200 });
        this._natSub = await nat.addListener('data', (d) => this._feed(d.text || ''));
        this._natClose = await nat.addListener('closed', () => this._lost());
        this.nat = nat;
      } else if (global.navigator && navigator.serial) {
        this.port = await navigator.serial.requestPort();
        await this.port.open({ baudRate: 115200 });
        this.writer = this.port.writable.getWriter();
        this._readLoop();
      } else throw new Error('USB serial tidak tersedia di browser ini. Pakai Chrome/Edge laptop, PILAR PC, atau PILAR APK.');
      this.kind = 'serial';
      await this._write('\r/viz on\r');
      this.emit('state', { on: true, kind: 'serial' });
      return {};
    }

    async close() {
      try { if (this._natSub) await this._natSub.remove(); if (this._natClose) await this._natClose.remove(); if (this.nat) await this.nat.disconnect(); } catch (e) { /* */ }
      try { if (this.reader) await this.reader.cancel(); } catch (e) { /* */ }
      try { if (this.writer) this.writer.releaseLock(); if (this.port) await this.port.close(); } catch (e) { /* */ }
      const was = !!this.kind;
      this.nat = this.port = this.writer = this.reader = this._natSub = this._natClose = null;
      this.kind = null;
      if (was) this.emit('state', { on: false });
    }

    _lost() { this.kind = null; this.emit('state', { on: false, lost: true }); if (this.waiting) { this.waiting.reject(new Error('Sambungan terputus')); this.waiting = null; } }

    async _write(s) {
      if (this.nat) return this.nat.write({ data: s });
      if (this.writer) return this.writer.write(enc.encode(s));
    }

    async _readLoop() {
      const dec = new TextDecoder();
      try {
        while (this.port && this.port.readable) {
          this.reader = this.port.readable.getReader();
          for (;;) {
            const { value, done } = await this.reader.read();
            if (done) break;
            this._feed(dec.decode(value, { stream: true }));
          }
          this.reader.releaseLock();
        }
      } catch (e) { /* kabel dicabut */ }
      if (this.kind) this._lost();
    }

    _feed(txt) {
      this.buf += txt;
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).replace(/\r$/, '').replace(/\x1b\[[0-9;]*m/g, '');
        this.buf = this.buf.slice(i + 1);
        const k = line.indexOf('@V ');
        if (k >= 0) {
          let ev = null;
          try { ev = JSON.parse(line.slice(k + 3)); } catch (e) { continue; }
          this.emit('ev', ev);
          if (ev.ev === 'end' && this.waiting) { clearTimeout(this.waiting.timer); this.waiting.resolve(ev); this.waiting = null; }
        } else if (line.trim() && !/^>\s*$/.test(line)) {
          this.lines.push(line);
          if (this.lines.length > 50) this.lines.shift();
          this.emit('line', line);
        }
      }
      if (this.buf.length > 8192) this.buf = this.buf.slice(-4096);
    }

    /* Tanya Tiny.  USB: peristiwa @V dialirkan ke on('ev'); hasil = peristiwa "end". */
    async ask(q) {
      q = String(q).replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
      if (!q) throw new Error('Pertanyaan kosong');
      if (this.kind === 'wifi') {
        const t0 = performance.now();
        this.emit('ev', { ev: 'q', q });
        const r = await fetch('http://' + this.host + '/api/ask', { method: 'POST', body: q, headers: { 'Content-Type': 'text/plain' } });
        const raw = await r.text(), i = raw.indexOf('\x1e');
        let meta = {};
        try { meta = i >= 0 ? JSON.parse(raw.slice(i + 1)) : {}; } catch (e) { /* */ }
        const end = { ev: 'end', route: meta.route || 'model', text: i >= 0 ? raw.slice(0, i) : raw, prompt: meta.prompt || 0,
                      gen: meta.gen || 0, ms: meta.ms || Math.round(performance.now() - t0), wifi: true };
        this.emit('ev', end);
        return end;
      }
      if (this.kind !== 'serial') throw new Error('Tiny belum tersambung');
      if (this.waiting) throw new Error('Tiny masih menjawab');
      return new Promise((resolve, reject) => {
        this.waiting = { resolve, reject, timer: setTimeout(() => { this.waiting = null; reject(new Error('Tiny tidak menjawab')); }, 20000) };
        this._write(q + '\r').catch(reject);
      });
    }

    /* Perintah CLI apa adanya (mis. "pin 2 on", "/pet nyala", "/io").  Balasan teks lewat on('line'). */
    async cmd(line) {
      if (this.kind === 'serial') return this._write(String(line).replace(/[\r\n]+/g, ' ') + '\r');
      if (this.kind === 'wifi') return this.ask(line);
      throw new Error('Tiny belum tersambung');
    }
  }
  global.TinyLink = TinyLink;
})(window);
