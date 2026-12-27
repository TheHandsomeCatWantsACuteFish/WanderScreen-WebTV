package org.xiaoju.player;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import androidx.media3.common.*;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import java.io.*;
import java.net.*;
import java.util.*;

@UnstableApi
public class MainActivity extends Activity {
    private static final String ORIGIN = "https://app.xiaoju.invalid";
    private WebView browser;
    private InlineStation stationPlayer;
    private String fitMode="contain";
    private void closeStation(){
        if(stationPlayer!=null){
            stationPlayer.close();
            stationPlayer=null;
            root.setKeepScreenOn(false);
        }
        film.setVisibility(View.VISIBLE);
    }
    private FrameLayout root, viewport;
    private AspectRatioFrameLayout film;
    private ExoPlayer player;
    private int request;
    private boolean fullscreen, background, renderedFrame, recoveredLiveWindow;
    private long lastPosition, lastAdvance;
    // Check only while the decoder reports actual playback. Buffering has its own UI deadline.
    private final Runnable progressCheck=new Runnable(){
        @Override public void run(){
            if(request==0||background||player==null||!player.isPlaying())return;
            long now=android.os.SystemClock.elapsedRealtime();
            long position=player.getCurrentPosition();
            if(lastPosition!=position){
                lastPosition=position;
                lastAdvance=now;
            }else if(now-lastAdvance>=15000){
                signal("network",0);
                return;
            }
            root.postDelayed(this,2500);
        }
    };
    private ValueCallback<Uri[]> selection;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(14,20,31));
        root.setFitsSystemWindows(true);
        viewport = new FrameLayout(this);
        viewport.setBackgroundColor(Color.BLACK);
        film = new AspectRatioFrameLayout(this);
        TextureView texture = new TextureView(this);
        film.addView(texture);
        viewport.addView(film,new FrameLayout.LayoutParams(-1,-1,Gravity.CENTER));
        viewport.setVisibility(View.INVISIBLE);
        root.addView(viewport);
        try {
            browser = new WebView(this);
        } catch (RuntimeException | LinkageError unavailable) {
            if (onBrowserUnavailable()) return;
            throw unavailable;
        }
        browser.setBackgroundColor(Color.TRANSPARENT);
        root.addView(browser);
        setContentView(root);
        getWindow().setStatusBarColor(Color.rgb(14,20,31));
        getWindow().setNavigationBarColor(Color.rgb(14,20,31));
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
            .setConnectTimeoutMs(9000).setReadTimeoutMs(12000);
        player = new ExoPlayer.Builder(this)
            .setMediaSourceFactory(new DefaultMediaSourceFactory(http)).build();
        player.setVideoTextureView(texture);
        player.setAudioAttributes(AudioAttributes.DEFAULT, true);
        player.setHandleAudioBecomingNoisy(true);
        player.addListener(new Player.Listener() {
            @Override public void onVideoSizeChanged(VideoSize size) {
                if(stationPlayer!=null)return;
                if (size.height>0) {
                    film.setAspectRatio((float)size.width * size.pixelWidthHeightRatio / size.height);
                    signal("quality",size.height);
                }
            }
            @Override public void onRenderedFirstFrame(){
                if(stationPlayer!=null||request==0||renderedFrame)return;
                renderedFrame=true;
                if(player.isPlaying())signal("playing",0);
            }
            @Override public void onIsPlayingChanged(boolean playing) {
                if(stationPlayer!=null)return;
                root.setKeepScreenOn(playing);
                root.removeCallbacks(progressCheck);
                if (playing) {
                    lastAdvance=android.os.SystemClock.elapsedRealtime();
                    lastPosition=player.getCurrentPosition();
                    root.postDelayed(progressCheck,2500);
                    // Avoid marking a stalled video track healthy before its first decoded frame.
                    if(renderedFrame||!player.getCurrentTracks().isTypeSelected(C.TRACK_TYPE_VIDEO))signal("playing",0);
                }
            }
            @Override public void onPlaybackStateChanged(int state) {
                if(stationPlayer!=null)return;
                if (state==Player.STATE_BUFFERING && player.getPlayWhenReady()) signal("loading",0);
                if (state==Player.STATE_ENDED) signal("ended",0);
            }
            @Override public void onPlayWhenReadyChanged(boolean ready,int reason) {
                if(stationPlayer!=null)return;
                if (!ready && request!=0 && player.getPlaybackState()!=Player.STATE_IDLE) signal("paused",0);
            }
            @Override public void onPlayerError(PlaybackException error) {
                if(stationPlayer!=null)return;
                // A sliding playlist can drop the requested segment. Rejoin once
                // without resetting the watchdog or overriding a user's pause.
                if(error.errorCode==PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW
                        &&request!=0&&!background&&!recoveredLiveWindow&&player.getPlayWhenReady()){
                    recoveredLiveWindow=true;
                    renderedFrame=false;
                    signal("loading",0);
                    player.seekToDefaultPosition();
                    player.prepare();
                    return;
                }
                boolean network=error.errorCode==PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED
                    || error.errorCode==PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT;
                int code=error.errorCode;
                for(Throwable cause=error;cause!=null;cause=cause.getCause()){
                    if(cause instanceof androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException http){
                        code=http.responseCode;
                        break;
                    }
                }
                signal(network||code==408||code>=500&&code<=599?"network":"error",code);
            }
        });
        try{
            loadBrowser();
        }catch(RuntimeException | LinkageError unavailable){
            // Some TV providers fail only when settings or the first page are accessed.
            if(!onBrowserUnavailable())throw unavailable;
            dropBrowser();
        }
    }

    private void dropBrowser(){
        if(browser==null)return;
        WebView previous=browser;
        browser=null;
        root.removeView(previous);
        previous.destroy();
    }
    private void loadBrowser(){
        WebSettings web = browser.getSettings();
        web.setJavaScriptEnabled(true);
        web.setDomStorageEnabled(true);
        web.setAllowFileAccess(false);
        web.setAllowContentAccess(false);
        web.setSupportMultipleWindows(false);
        web.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // setAcceptCookie(false) would also break first-party live sessions in station WebViews.
        android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(browser,false);
        browser.setWebViewClient(new LocalClient());
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(selection!=null) selection.onReceiveValue(null);
                selection=callback;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(picker, 42); }
                catch (Exception e) { callback.onReceiveValue(null); selection=null; }
                return true;
            }
        });
        browser.addJavascriptInterface(new Bridge(),"Xiaoju");
        configureBrowser(browser);
        browser.loadUrl(ORIGIN+"/index.html");
    }

    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if(code==42 && selection!=null){
            Uri value=data!=null?data.getData():null;
            selection.onReceiveValue(result==RESULT_OK && value!=null && "content".equals(value.getScheme())
                ?new Uri[]{value}:null);
            selection=null;
        }
    }

    private void signal(String state,int data) {
        if(request!=0) js("window.mobileState && window.mobileState("+request+",'"+state+"',"+data+")");
    }
    protected Class<? extends StationActivity> stationClass(){return StationActivity.class;}
    protected void configureBrowser(WebView localView) {}
    protected boolean onBrowserUnavailable(){return false;}
    protected final void js(String code){ if(browser!=null) browser.evaluateJavascript(code,null); }

    private boolean valid(String s) {
        if (s==null || s.length()>4096) return false;
        try {
            URI u = new URI(s);
            return ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) &&
                u.getHost()!=null && u.getRawUserInfo()==null;
        } catch(Exception e){return false;}
    }

    private WebResourceResponse response(int code,byte[] bytes,String mime) {
        return new WebResourceResponse(mime,null,code,code==200?"OK":"Failed",
            Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(bytes));
    }
    private class LocalClient extends WebViewClient {
        @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
            if(!onBrowserUnavailable())return false;
            dropBrowser();
            return true;
        }
        @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) {return true;}
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest r){
            Uri url = r.getUrl();
            if (!url.toString().startsWith(ORIGIN+"/") || !"GET".equals(r.getMethod()))
                return response(403,new byte[0],"text/plain");
            if ("/playlist".equals(url.getPath()) && !r.isForMainFrame()) {
                String address=url.getQueryParameter("url");
                boolean probe="1".equals(url.getQueryParameter("probe"));
                boolean head=probe&&"1".equals(url.getQueryParameter("head"));
                int maxBytes=probe?131072:4194304;
                long deadline=android.os.SystemClock.elapsedRealtime()+(probe?6000:20000);
                for(int redirects=0;redirects<5 && valid(address);redirects++){
                    HttpURLConnection conn=null;
                    try {
                        conn=(HttpURLConnection)new URL(address).openConnection();
                        if(head)conn.setRequestMethod("HEAD");
                        conn.setInstanceFollowRedirects(false);
                        int remaining=(int)(deadline-android.os.SystemClock.elapsedRealtime());
                        if(remaining<=0)break;
                        conn.setConnectTimeout(Math.min(probe?3500:8000,remaining));
                        conn.setReadTimeout(Math.min(probe?3500:12000,remaining));
                        if(probe)conn.setUseCaches(false);
                        int status=conn.getResponseCode();
                        if(status>=300 && status<400){
                            String next=new URL(conn.getURL(),conn.getHeaderField("Location")).toString();
                            if(address.startsWith("https:") && !next.startsWith("https:")) break;
                            address=next;
                            continue;
                        }
                        if(head||status!=200) return response(status,new byte[0],"text/plain");
                        try(InputStream body=conn.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                            byte[] buffer=new byte[16384];
                            for(int n;(n=body.read(buffer))!=-1;){
                                if(android.os.SystemClock.elapsedRealtime()>=deadline) return response(504,new byte[0],"text/plain");
                                if(probe&&out.size()+n>=maxBytes){
                                    out.write(buffer,0,maxBytes-out.size());
                                    break;
                                }
                                if(out.size()+n>maxBytes) return response(413,new byte[0],"text/plain");
                                out.write(buffer,0,n);
                            }
                            WebResourceResponse res=response(200,out.toByteArray(),"application/octet-stream");
                            Map<String,String> headers = new HashMap<>(res.getResponseHeaders());
                            headers.put("X-Playlist-URL",address);
                            res.setResponseHeaders(headers);
                            return res;
                        }
                    } catch(Exception ignored){break;}
                    finally{if(conn!=null) conn.disconnect();}
                }
                return response(502,new byte[0],"text/plain");
            }
            String path=url.getPath().substring(1);
            if (!path.contains("..") && path.matches("[A-Za-z0-9/_.-]+")) {
                String mime = switch(path.substring(path.lastIndexOf('.')+1)){
                    case "js" -> "application/javascript";
                    case "css" -> "text/css";
                    case "html" -> "text/html";
                    case "svg" -> "image/svg+xml";
                    case "png" -> "image/png";
                    default -> "application/octet-stream";
                };
                try {return new WebResourceResponse(mime,"UTF-8",getAssets().open(path));}
                catch(IOException ignored){}
            }
            return response(404,new byte[0],"text/plain");
        }
    }

    private class Bridge {
        private final android.content.SharedPreferences preferences =
            getSharedPreferences("viewing", MODE_PRIVATE);
        private boolean allowedPreference(String key){
            if(key==null)return false;
            if(key.matches("lastLine[.](?:[0-9]|1[0-5])"))return true;
            return switch(key){
                case "history","record","favorites","recentLineHints","skipRed",
                     "autoPlay","tvAutoplay","tvReverse","tvLowEffects","tvUpdateHours","tvAutoChecks","big","videoFit",
                     "volume","previousVolume","lite","interval","weeklyHealth","delivery","maintenanceCountries" -> true;
                default -> false;
            };
        }
        @JavascriptInterface public String readPreference(String key){
            return allowedPreference(key)?preferences.getString(key,null):null;
        }
        @JavascriptInterface public boolean writePreference(String key,String value){
            if(!allowedPreference(key)||value==null)return false;
            if(value.length()>524288){
                preferences.edit().remove(key).apply();
                return false;
            }
            preferences.edit().putString(key,value).apply();
            return true;
        }

        @JavascriptInterface public void station(String url,boolean external) {
            if(!StationActivity.validPage(url))return;
            runOnUiThread(()->{
                if(external)StationActivity.openBrowser(MainActivity.this,url);
                else startActivity(new Intent(MainActivity.this,stationClass()).putExtra("page",url));
            });
        }
        @JavascriptInterface public void resizeVideo(String mode) {
            runOnUiThread(()->{
                fitMode=mode;
                if(stationPlayer!=null)stationPlayer.style(player.getVolume(),fitMode);
                film.setResizeMode("cover".equals(mode)?AspectRatioFrameLayout.RESIZE_MODE_ZOOM:
                    "fill".equals(mode)?AspectRatioFrameLayout.RESIZE_MODE_FILL:AspectRatioFrameLayout.RESIZE_MODE_FIT);
            });
        }
        @JavascriptInterface public void bounds(int left,int top,int w,int h) {
            runOnUiThread(()->{
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.max(w,1),Math.max(h,1));
                lp.leftMargin=left; lp.topMargin=top;
                viewport.setLayoutParams(lp);
            });
        }
        @JavascriptInterface public void inlineStart(int id,String url){
            runOnUiThread(()->{
                request=0;
                closeStation();
                player.stop();
                player.clearMediaItems();
                request=id;
                viewport.setVisibility(View.VISIBLE);
                film.setVisibility(View.INVISIBLE);
                try{
                    stationPlayer=new InlineStation(MainActivity.this,viewport,url,state->{
                        if(request!=id)return;
                        root.setKeepScreenOn("playing".equals(state)&&!background);
                        signal(state,0);
                    });
                    stationPlayer.style(player.getVolume(),fitMode);
                    if(background)stationPlayer.control(true);
                }catch(Exception e){closeStation();signal("error",0);}
            });
        }
        @JavascriptInterface public void start(int id, String url) {
            runOnUiThread(()->{
                request=0;
                closeStation();
                player.stop();
                request=id;
                if (!valid(url)) {signal("error",0);return;}
                viewport.setVisibility(View.VISIBLE);
                MediaItem.Builder item = new MediaItem.Builder().setUri(url);
                if(!url.toLowerCase(Locale.ROOT).matches(".*\\.(mp4|webm|m4v|ts|mp3)(\\?.*)?$"))
                    item.setMimeType(MimeTypes.APPLICATION_M3U8);
                // This origin retains just three 3-second segments. The usual
                // three-segment starting point can expire during startup.
                if("live.vtibet.cn".equals(Uri.parse(url).getHost())){
                    item.setLiveConfiguration(new MediaItem.LiveConfiguration.Builder()
                        .setTargetOffsetMs(4500).build());
                }
                renderedFrame=false;
                recoveredLiveWindow=false;
                player.setMediaItem(item.build());
                player.prepare();
                if(!background) player.play(); else {player.pause();signal("paused",0);}
            });
        }
        @JavascriptInterface public void transport(String action) {
            runOnUiThread(()->{
                if(stationPlayer!=null){
                    if("play".equals(action)){if(!background)stationPlayer.control(false);return;}
                    if("pause".equals(action)){stationPlayer.control(true);return;}
                    if("stop".equals(action))closeStation();
                }
                switch(action){
                    case "play":
                        if (!background) {
                            if (player.isCurrentMediaItemLive()) player.seekToDefaultPosition();
                            player.play();
                        }
                        break;
                    case "pause": player.pause(); break;
                    case "stop": request=0;player.stop();player.clearMediaItems();viewport.setVisibility(View.INVISIBLE);break;
                    case "exit": finish(); break;
                }
            });
        }
        @JavascriptInterface public void volume(double v) {
            runOnUiThread(()->{
                player.setVolume((float)Math.min(1,Math.max(0,v)));
                if(stationPlayer!=null)stationPlayer.style(player.getVolume(),fitMode);
            });
        }
        @JavascriptInterface public void fullscreen(boolean on) {
            runOnUiThread(()->{
                fullscreen=on;
                getWindow().getDecorView().setSystemUiVisibility(on ?
                    View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
                setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE :
                    ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            });
        }
    }
    @Override public void onBackPressed(){
        if(browser==null){finish();return;}
        browser.evaluateJavascript("window.mobileBack && window.mobileBack() || false",handled->{
            if(!"true".equals(handled)) finish();
        });
    }
    @Override protected void onPause(){background=true;js("window.dispatchEvent(new Event('pause'))");if(stationPlayer!=null)stationPlayer.control(true);if(player!=null)player.pause();super.onPause();}
    @Override protected void onResume(){super.onResume();background=false;js("window.dispatchEvent(new Event('resume'))");}
    @Override protected void onDestroy(){
        request=0;
        root.removeCallbacks(progressCheck);
        closeStation();
        if(player!=null) player.release();
        dropBrowser();
        super.onDestroy();
    }
}
