package org.xiaoju.player;

import android.app.Activity;
import android.graphics.Color;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONArray;

// A separate WebView, with no JavaScript interfaces, no access to the local
// application scheme, and no third-party scripts supplied by the directory.
final class InlineStation {
    interface Listener {void status(String state);}
    private final FrameLayout parent;
    private final WebView view;
    private final Listener listener;
    private final Set<String> domains=new HashSet<>();
    private final String script;
    private boolean closed,paused;
    private int controls;
    private String last="",fit="contain";
    private float volume=1;
    private static String asset(Activity a,String file)throws IOException {
        try(InputStream in=a.getAssets().open(file);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[4096];
            for(int n;(n=in.read(buf))!=-1;)out.write(buf,0,n);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
    private boolean allowed(String url){
        try{
            URI u=new URI(url);
            return "https".equals(u.getScheme())&&u.getRawUserInfo()==null&&u.getPort()==-1&&domains.contains(u.getHost());
        }catch(Exception e){return false;}
    }
    InlineStation(Activity a,FrameLayout parent,String url,Listener listener)throws Exception{
        this.parent=parent;
        this.listener=listener;
        JSONArray hosts=new JSONArray(asset(a,"broadcast-hosts.json"));
        for(int i=0;i<hosts.length();i++)domains.add(hosts.getString(i));
        if(!allowed(url))throw new IOException("Unsupported broadcast page");
        URI target=new URI(url);
        String marker=target.getRawFragment();
        String choice=marker!=null&&marker.startsWith("ws-channel=")?marker.substring(11):"";
        script="(window.__wanderVideo=window.__wanderVideo||{}).choice="+org.json.JSONObject.quote(choice)+";\n"+asset(a,"station.js");
        view=new WebView(a);
        view.setAlpha(0f);
        view.setFocusable(false);
        view.setFocusableInTouchMode(false);
        view.setBackgroundColor(Color.BLACK);
        WebSettings config=view.getSettings();
        config.setJavaScriptEnabled(true);
        config.setDomStorageEnabled(true);
        config.setMediaPlaybackRequiresUserGesture(false);
        config.setAllowFileAccess(false);
        config.setAllowContentAccess(false);
        config.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        config.setUseWideViewPort(true);
        config.setLoadWithOverviewMode(true);
        StationActivity.configureLayout(config,url);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest req){req.deny();}
        });
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                if(!r.isForMainFrame())return !"https".equals(r.getUrl().getScheme());
                if(allowed(r.getUrl().toString()))return false;
                if(!closed&&r.isRedirect()&&"https".equals(r.getUrl().getScheme())&&!"playing".equals(last))
                    listener.status("unavailable");
                return true;
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(closed||!r.isForMainFrame())return;
                boolean connection=switch(e.getErrorCode()){
                    case ERROR_CONNECT,ERROR_TIMEOUT,ERROR_HOST_LOOKUP,ERROR_IO -> true;
                    default -> false;
                };
                listener.status(connection?"network":"error");
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse response){
                if(!closed&&r.isForMainFrame()){
                    int code=response.getStatusCode();
                    listener.status(code>=500||code==408?"network":"unavailable");
                }
            }
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){
                if(!closed){close();listener.status("error");}
                return true;
            }
        });
        parent.addView(view,new FrameLayout.LayoutParams(-1,-1));
        view.loadUrl(choice.isEmpty()?url:url.substring(0,url.indexOf('#')));
        view.postDelayed(poll,500);
    }
    private final Runnable poll=new Runnable(){
        @Override public void run(){if(!closed)sample();}
    };
    private void sample(){
        if(!allowed(view.getUrl())){view.postDelayed(poll,500);return;}
        String setup="Object.assign(window.__wanderVideo=window.__wanderVideo||{},{paused:"+paused+
            ",fit:'"+fit+"',volume:"+volume+"});\n";
        int sampledControls=controls;
        view.evaluateJavascript(setup+script,result->{
            if(closed)return;
            if(sampledControls!=controls){
                view.postDelayed(poll,100);
                return;
            }
            String state=switch(result==null?"":result){
                case "\"playing\"" -> "playing";
                case "\"paused\"" -> "paused";
                case "\"error\"" -> "error";
                case "\"unavailable\"" -> "unavailable";
                default -> "loading";
            };
            if(!paused&&!state.equals(last)){
                if(state.equals("playing"))view.setAlpha(1f);
                last=state;
                listener.status(state);
            }
            if(!closed)view.postDelayed(poll,state.equals("playing")?1100:450);
        });
    }
    void control(boolean pause){
        if(closed||paused==pause)return;
        paused=pause;
        controls++;
        // A rapid pause/resume can fit between polls, and an unloaded page
        // cannot acknowledge a pause. Always sample the new state on resume.
        last=pause?"paused":"";
        if(pause)listener.status(last);
        view.evaluateJavascript("(window.__wanderVideo=window.__wanderVideo||{}).paused="+pause+
            ";window.__wanderVideo.element && window.__wanderVideo.element."+ (pause?"pause":"play")+"()",null);
    }
    void style(float volume,String fit){
        this.volume=volume;
        this.fit="cover".equals(fit)?"cover":"fill".equals(fit)?"fill":"contain";
    }
    void close(){
        if(closed)return;
        closed=true;
        view.removeCallbacks(poll);
        parent.removeView(view);
        view.destroy();
    }
}
