package com.wayfinder.chronicle.live;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int APP_BG = 0xFF11141B;
    private WebView web;
    private DmBridge bridge;
    private android.webkit.ValueCallback<Uri[]> filePicker;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            TextView notice = new TextView(this);
            notice.setText("Update Android System WebView to play live campaigns.");
            setContentView(notice);
            return;
        }
        web = new WebView(this);
        web.setBackgroundColor(APP_BG);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
            .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        bridge = new DmBridge(this);
        WebViewCompat.addWebMessageListener(web, "WayfinderDmNative", Collections.singleton(ORIGIN),
            (view, message, origin, mainFrame, reply) -> {
                if (mainFrame && "https".equals(origin.getScheme()) && "appassets.androidplatform.net".equals(origin.getHost()) && (origin.getPort()==-1 || origin.getPort()==443) && message.getData() != null)
                    bridge.receive(message.getData(), reply);
            });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse response=assets.shouldInterceptRequest(request.getUrl());
                if(response!=null && "text/html".equals(response.getMimeType())){
                    java.util.Map<String,String> headers=new java.util.HashMap<>();
                    if(response.getResponseHeaders()!=null)headers.putAll(response.getResponseHeaders());
                    headers.put("Content-Security-Policy","script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; frame-src 'none'; base-uri 'none'");
                    response.setResponseHeaders(headers);
                }
                return response;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost())) return false;
                if (request.isForMainFrame() && "https".equals(uri.getScheme()))
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }
        });
        web.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, android.webkit.ValueCallback<Uri[]> callback, FileChooserParams params) {
                if(filePicker!=null)filePicker.onReceiveValue(null);
                filePicker=callback;
                try{startActivityForResult(params.createIntent(),11);return true;}
                catch(android.content.ActivityNotFoundException e){filePicker=null;callback.onReceiveValue(null);return true;}
            }
        });
        // WebView ignores its own padding for viewport layout; pad a dark container so the
        // Android status bar, display cutout, navigation bar and IME never overlap app chrome.
        FrameLayout container = new FrameLayout(this);
        container.setBackgroundColor(APP_BG);
        container.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        container.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            }
            view.setPadding(
                insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(container);
        container.requestApplyInsets();
        web.loadUrl(ORIGIN + "/index.html");
    }

    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript(
            "(function(){if(document.querySelector('[data-inspect-overlay],[data-sheet]')){" +
            "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return true;}return false;})()",
            handled -> {
                if (!"true".equals(handled)) moveTaskToBack(true);
            });
    }

    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request==11 && filePicker!=null) {
            filePicker.onReceiveValue(android.webkit.WebChromeClient.FileChooserParams.parseResult(result,data));
            filePicker=null;
        }
    }

    @Override protected void onDestroy() {
        if(filePicker!=null){filePicker.onReceiveValue(null);filePicker=null;}
        if (bridge != null) bridge.close();
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
