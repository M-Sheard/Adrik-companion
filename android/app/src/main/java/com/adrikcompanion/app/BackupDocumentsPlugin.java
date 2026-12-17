package com.adrikcompanion.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Storage Access Framework: ACTION_CREATE_DOCUMENT / ACTION_OPEN_DOCUMENT.
 * Writes go to the user-chosen document URI, not app-private storage.
 */
@CapacitorPlugin(name = "BackupDocuments")
public class BackupDocumentsPlugin extends Plugin {

    @PluginMethod
    public void createJsonDocument(PluginCall call) {
        String fileName = call.getString("fileName", "adrik-companion-library.json");
        String contents = call.getString("contents");
        if (contents == null) {
            call.reject("No backup contents to write.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "application/json", "text/plain" });
        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "onCreateDocument");
        } catch (Exception error) {
            call.reject("No document provider is available to save a backup on this device.");
        }
    }

    @ActivityCallback
    private void onCreateDocument(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        Uri uri = result.getData().getData();
        String contents = call.getString("contents");
        if (contents == null) {
            call.reject("No backup contents to write.");
            return;
        }
        try {
            writeUtf8(uri, contents);
            JSObject ret = new JSObject();
            ret.put("cancelled", false);
            ret.put("uri", uri.toString());
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Could not write the backup to the selected location.");
        }
    }

    @PluginMethod
    public void openJsonDocument(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(
            Intent.EXTRA_MIME_TYPES,
            new String[] { "application/json", "text/plain", "application/octet-stream" }
        );
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "onOpenDocument");
        } catch (Exception error) {
            call.reject("No document provider is available to open a backup on this device.");
        }
    }

    @ActivityCallback
    private void onOpenDocument(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        Uri uri = result.getData().getData();
        try {
            String contents = readUtf8(uri);
            JSObject ret = new JSObject();
            ret.put("cancelled", false);
            ret.put("contents", contents);
            String name = uri.getLastPathSegment();
            if (name != null) {
                ret.put("name", name);
            }
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Could not read the selected file.");
        }
    }

    private void writeUtf8(Uri uri, String contents) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        OutputStream out;
        if (Build.VERSION.SDK_INT >= 29) {
            out = resolver.openOutputStream(uri, "wt");
            if (out == null) {
                out = resolver.openOutputStream(uri, "w");
            }
        } else {
            out = resolver.openOutputStream(uri);
        }
        if (out == null) {
            throw new IllegalStateException("No output stream");
        }
        try {
            out.write(contents.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } finally {
            out.close();
        }
    }

    private String readUtf8(Uri uri) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in == null) {
                throw new IllegalStateException("No input stream");
            }
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[4096];
            int read;
            while ((read = in.read(chunk)) != -1) {
                buffer.write(chunk, 0, read);
            }
            return buffer.toString(StandardCharsets.UTF_8.name());
        }
    }
}
