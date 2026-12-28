package com.mybasketcourt.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Shows the web app from the files inside the package. Nothing is loaded from the internet. */
public class MainActivity extends Activity {

    /** Changing this address would hide everything users have saved, because storage belongs to it. */
    private static final String START = "https://appassets.androidplatform.net/www/index.html";
    private static final int REQ_PICK = 1;
    private static final int REQ_SAVE = 2;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> pickCallback;
    private byte[] pendingData;
    private int pendingId;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bars));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            applyInsets(v, insets);
            return insets.consumeSystemWindowInsets();
        });
        setContentView(root);
        createWebView();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    /** Keeps the page clear of the status bar, navigation bar, camera cutout and keyboard. */
    private void applyInsets(View v, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
        } else {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void createWebView() {
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bars));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "MBCAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (Uri.parse(START).getHost().equals(uri.getHost())) return false;
                openOutside(uri);
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                root.removeView(view);
                view.destroy();
                createWebView();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pickCallback != null) pickCallback.onReceiveValue(null);
                pickCallback = callback;
                String accept = params.getAcceptTypes().length > 0 ? params.getAcceptTypes()[0] : "";
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        // Backup files get different types from different apps, so only images are filtered.
                        .setType(accept.startsWith("image/") ? "image/*" : "*/*");
                try {
                    startActivityForResult(pick, REQ_PICK);
                } catch (ActivityNotFoundException e) {
                    pickCallback = null;
                    return false;
                }
                return true;
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(START);
    }

    private void openOutside(Uri uri) {
        String scheme = uri.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme)) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // No browser on the device.
        }
    }

    private void goBack() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    /** Only for Android 12 and older: newer versions use the callback registered in onCreate. */
    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        goBack();
    }

    @Override
    protected void onDestroy() {
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == REQ_PICK && pickCallback != null) {
            pickCallback.onReceiveValue(uri == null ? null : new Uri[]{uri});
            pickCallback = null;
        } else if (request == REQ_SAVE && pendingData != null) {
            byte[] bytes = pendingData;
            pendingData = null;
            if (uri == null) reply(pendingId, "AbortError");
            else reply(pendingId, write(uri, bytes) ? "" : "DataError");
        }
    }

    private boolean write(Uri uri, byte[] bytes) {
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
            if (out == null) return false;
            out.write(bytes);
            return true;
        } catch (IOException | SecurityException e) {
            return false;
        }
    }

    /** Settles the promise in android.js: empty means done, anything else is the error name. */
    private void reply(int id, String error) {
        web.evaluateJavascript("window.__mbcShare&&window.__mbcShare(" + id + ",'" + error + "')", null);
    }

    private void saveToPhotos(int id, String name, String mime, byte[] bytes) {
        ContentResolver cr = getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        v.put(MediaStore.Images.Media.MIME_TYPE, mime);
        v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/My Basket Court");
        Uri uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        boolean ok = uri != null && write(uri, bytes);
        if (uri != null && !ok) cr.delete(uri, null, null);
        reply(id, ok ? "saved" : "DataError");
    }

    private void saveToFile(int id, String name, String mime, byte[] bytes) {
        pendingId = id;
        pendingData = bytes;
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(mime)
                    .putExtra(Intent.EXTRA_TITLE, name), REQ_SAVE);
        } catch (ActivityNotFoundException e) {
            pendingData = null;
            reply(id, "DataError");
        }
    }

    private void shareFile(int id, String name, String mime, byte[] bytes) {
        File dir = new File(getCacheDir(), "shared");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        } catch (IOException e) {
            reply(id, "DataError");
            return;
        }
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".files", file);
        Intent send = new Intent(Intent.ACTION_SEND).setType(mime)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(name, uri));
        startActivity(Intent.createChooser(send, null));
        reply(id, "");
    }

    /** What android.js can call. Only the page inside the package is ever loaded, so only it can. */
    private final class Bridge {
        @JavascriptInterface
        public void share(int id, String name, String mime, String base64, String saveLabel, String shareLabel) {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            String safe = name.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "-");
            boolean photos = mime.startsWith("image/") && Build.VERSION.SDK_INT >= 29;
            runOnUiThread(() -> new AlertDialog.Builder(MainActivity.this)
                    .setItems(new String[]{saveLabel, shareLabel}, (d, which) -> {
                        if (which == 1) shareFile(id, safe, mime, bytes);
                        else if (photos) saveToPhotos(id, safe, mime, bytes);
                        else saveToFile(id, safe, mime, bytes);
                    })
                    .setOnCancelListener(d -> reply(id, "AbortError"))
                    .show());
        }
    }
}
