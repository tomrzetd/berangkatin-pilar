package id.berangkatin.pilarhub;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.hoho.android.usbserial.driver.CdcAcmSerialDriver;
import com.hoho.android.usbserial.driver.ProbeTable;
import com.hoho.android.usbserial.driver.UsbSerialDriver;
import com.hoho.android.usbserial.driver.UsbSerialPort;
import com.hoho.android.usbserial.driver.UsbSerialProber;
import com.hoho.android.usbserial.util.SerialInputOutputManager;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * TinySerial: kabel USB ke board Tiny21 dari PILAR APK (Android/IFP), dipakai core/tiny-link.js.
 * WebView Android tidak punya Web Serial, jadi port dibuka lewat pustaka usb-serial-for-android.
 * Dikenali: ESP32-S3/P4 USB native (CDC), STM32 (CDC), CH340, CP210x, FTDI.
 *
 * JS:  await TinySerial.connect({baudRate:115200}); TinySerial.addListener('data', d => d.text);
 *      await TinySerial.write({data:'apa ibu kota jepang\r'}); await TinySerial.disconnect();
 */
@CapacitorPlugin(name = "TinySerial")
public class TinySerialPlugin extends Plugin implements SerialInputOutputManager.Listener {
    private static final String ACTION = "id.berangkatin.pilarhub.TINY_USB_PERMISSION";
    private UsbSerialPort port;
    private SerialInputOutputManager io;
    private PluginCall pending;
    private int baud = 115200;

    private static UsbSerialProber prober() {
        ProbeTable t = UsbSerialProber.getDefaultProbeTable();
        t.addProduct(0x303A, 0x1001, CdcAcmSerialDriver.class);   // ESP32-S3/P4 USB Serial/JTAG
        t.addProduct(0x303A, 0x4001, CdcAcmSerialDriver.class);   // ESP32-S3 TinyUSB CDC
        t.addProduct(0x0483, 0x5740, CdcAcmSerialDriver.class);   // STM32 USB CDC (stm32duino)
        return new UsbSerialProber(t);
    }

    private final BroadcastReceiver permRx = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            if (!ACTION.equals(i.getAction()) || pending == null) return;
            PluginCall call = pending;
            pending = null;
            try { getContext().unregisterReceiver(this); } catch (Exception ignored) { }
            if (i.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)) open(call);
            else call.reject("Izin USB ditolak. Cabut-colok kabel lalu pilih Izinkan.");
        }
    };

    @PluginMethod
    public void connect(PluginCall call) {
        baud = call.getInt("baudRate", 115200);
        UsbManager m = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
        List<UsbSerialDriver> ds = prober().findAllDrivers(m);
        if (ds.isEmpty()) {
            call.reject("Board Tiny tidak terdeteksi. Coba port USB lain di IFP (port depan kadang tersambung ke PC OPS).");
            return;
        }
        UsbSerialDriver d = ds.get(0);
        if (m.hasPermission(d.getDevice())) { open(call); return; }
        pending = call;
        ContextCompat.registerReceiver(getContext(), permRx, new IntentFilter(ACTION), ContextCompat.RECEIVER_NOT_EXPORTED);
        Intent it = new Intent(ACTION).setPackage(getContext().getPackageName());
        PendingIntent pi = PendingIntent.getBroadcast(getContext(), 0, it, PendingIntent.FLAG_MUTABLE);
        m.requestPermission(d.getDevice(), pi);
    }

    private void open(PluginCall call) {
        try {
            UsbManager m = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
            List<UsbSerialDriver> ds = prober().findAllDrivers(m);
            if (ds.isEmpty()) { call.reject("Board Tiny terlepas"); return; }
            UsbSerialDriver d = ds.get(0);
            UsbDeviceConnection c = m.openDevice(d.getDevice());
            if (c == null) { call.reject("Port USB tidak bisa dibuka"); return; }
            close();
            port = d.getPorts().get(0);
            port.open(c);
            port.setParameters(baud, 8, UsbSerialPort.STOPBITS_1, UsbSerialPort.PARITY_NONE);
            try { port.setDTR(true); port.setRTS(true); } catch (Exception ignored) { }
            io = new SerialInputOutputManager(port, this);
            io.start();
            JSObject r = new JSObject();
            r.put("device", d.getDevice().getProductName());
            call.resolve(r);
        } catch (Exception e) {
            close();
            call.reject("Gagal membuka USB: " + e.getMessage());
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        if (port == null) { call.reject("Belum tersambung"); return; }
        try {
            port.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8), 2000);
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal kirim: " + e.getMessage());
        }
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        close();
        call.resolve();
    }

    private void close() {
        if (io != null) { io.stop(); io = null; }
        if (port != null) { try { port.close(); } catch (Exception ignored) { } port = null; }
    }

    @Override
    public void onNewData(byte[] data) {
        JSObject o = new JSObject();
        o.put("text", new String(data, StandardCharsets.UTF_8));
        notifyListeners("data", o);
    }

    @Override
    public void onRunError(Exception e) {
        close();
        notifyListeners("closed", new JSObject());
    }

    @Override
    protected void handleOnDestroy() {
        close();
    }
}
