package id.jardmammoth.blockbench;

import android.Manifest;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.net.*;

@CapacitorPlugin(name = "Perangkat", permissions = { @Permission(alias = "simpan", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }) })
public class Perangkat extends Plugin {
    @PluginMethod
    public void simpan(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("simpan") != PermissionState.GRANTED) {
            requestPermissionForAlias("simpan", call, "izinSelesai");
            return;
        }
        try {
            String nama = call.getString("nama"), mime = call.getString("mime");
            byte[] isi = Base64.decode(call.getString("data"), Base64.DEFAULT);
            Uri uri;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, nama);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                uri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                try (OutputStream o = getContext().getContentResolver().openOutputStream(uri)) { o.write(isi); }
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                dir.mkdirs();
                File f = new File(dir, nama);
                for (int i = 1; f.exists(); i++) f = new File(dir, "(" + i + ") " + nama);
                try (OutputStream o = new FileOutputStream(f)) { o.write(isi); }
                uri = milik(f);
            }
            call.resolve(new JSObject().put("uri", uri.toString()));
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PermissionCallback
    private void izinSelesai(PluginCall call) {
        if (getPermissionState("simpan") == PermissionState.GRANTED) simpan(call);
        else call.reject("Izin penyimpanan ditolak");
    }

    @PluginMethod
    public void buka(PluginCall call) {
        try { lihat(Uri.parse(call.getString("uri")), call.getString("mime")); call.resolve(); }
        catch (Exception e) { call.reject("Tidak ada aplikasi pembuka"); }
    }

    @PluginMethod
    public void pasang(PluginCall call) {
        new Thread(() -> {
            try {
                File f = new File(getContext().getCacheDir(), "update.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(call.getString("url")).openConnection();
                if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(f)) {
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                }
                lihat(milik(f), "application/vnd.android.package-archive");
                call.resolve();
            } catch (Exception e) { call.reject(e.getMessage()); }
        }).start();
    }

    private Uri milik(File f) {
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
    }

    private void lihat(Uri uri, String mime) {
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }
}
