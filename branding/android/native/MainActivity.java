package com.hamorshabak.game;

import android.graphics.Bitmap;
import android.os.Bundle;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

// Shows a local offline page instead of Android's error page, keeps text size
// fixed on every phone, and lets the back button move inside the game.
public class MainActivity extends BridgeActivity {
    private static final String OFFLINE = "file:///android_asset/offline.html";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView web = bridge.getWebView();
        try {
            WebSettings s = web.getSettings();
            s.setTextZoom(100);
            s.setSupportZoom(false);
            s.setBuiltInZoomControls(false);
            s.setDisplayZoomControls(false);
            s.setMediaPlaybackRequiresUserGesture(false);
        } catch (Exception ignored) {}

        web.setWebViewClient(new BridgeWebViewClient(bridge) {
            private boolean showingOffline = false;

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url != null && !url.startsWith(OFFLINE)) showingOffline = false;
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame() && !showingOffline) {
                    showingOffline = true;
                    view.loadUrl(OFFLINE);
                }
            }
        });
    }

    @Override
    public void onBackPressed() {
        WebView web = bridge != null ? bridge.getWebView() : null;
        if (web != null && web.canGoBack() && !OFFLINE.equals(web.getUrl())) { web.goBack(); return; }
        super.onBackPressed();
    }
}
