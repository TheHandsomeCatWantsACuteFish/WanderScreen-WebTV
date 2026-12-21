package org.xiaoju.player;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import android.widget.*;

// No JavaScript bridge, local asset loading, request rewriting or injected scripts here.
public class StationActivity extends Activity {
    private WebView view;
    private FrameLayout root;
    protected View full;
    protected void configurePage(FrameLayout parent,WebView page,TextView title){}
    private WebChromeClient.CustomViewCallback callback;

    // The mobile homepage drops the selected pid. The official TV layout keeps the channel selection.
    static void configureLayout(WebSettings settings,String url){
        String host=Uri.parse(url).getHost();
          if("www.yangshipin.cn".equals(host)||"tv.cctv.com".equals(host)
                  ||"tv.gxtv.cn".equals(host)||"www.1905.com".equals(host)
                  ||"www.jxntv.cn".equals(host)||"www.btime.com".equals(host)){
            String desktop=settings.getUserAgentString()
                .replaceFirst("\\(Linux;[^)]+\\)","(X11; Linux x86_64)")
                .replace(" Mobile "," ");
            settings.setUserAgentString(desktop);
        }
    }

    static boolean validPage(String url){
        return url!=null && url.matches("https://(tv\\.cctv\\.com/live/cctv(\\d{1,2}|5plus|child|jilu)/|www\\.yangshipin\\.cn/tv/home\\?pid=\\d{9})");
    }
    static void openBrowser(Activity activity,String url){
        if(!validPage(url))return;
        try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(android.content.ActivityNotFoundException e){Toast.makeText(activity,"未找到可用浏览器",Toast.LENGTH_SHORT).show();}
    }
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        String url=getIntent().getStringExtra("page");
        if(!validPage(url)){finish();return;}
        root=new FrameLayout(this);
        root.setFitsSystemWindows(true);
        root.setBackgroundColor(Color.rgb(14,20,31));
        LinearLayout page=new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        LinearLayout bar=new LinearLayout(this);
        bar.setGravity(android.view.Gravity.CENTER_VERTICAL);
        Button back=new Button(this);
        back.setText("返回");
        back.setOnClickListener(v->finish());
        bar.addView(back);
        TextView title=new TextView(this);
        title.setText(url.contains("cctv.com")?"  央视网 · 官方直播":"  央视频 · 官方直播");
        bar.addView(title,new LinearLayout.LayoutParams(0,-2,1));
        Button external=new Button(this);
        external.setText("浏览器打开");
        external.setOnClickListener(v->openBrowser(this,url));
        bar.addView(external);
        page.addView(bar);
        view=new WebView(this);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        configureLayout(settings,url);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri target=r.getUrl();
                String host=target.getHost();
                if(!"https".equals(target.getScheme())||host==null)return true;
                return r.isForMainFrame()&&!host.matches("([a-zA-Z0-9-]+\\.)*(cctv\\.com|yangshipin\\.cn)");
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError error){
                if(r.isForMainFrame())Toast.makeText(StationActivity.this,"官网暂时无法连接，可尝试浏览器打开",Toast.LENGTH_LONG).show();
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public void onShowCustomView(View video,CustomViewCallback handle){
                if(full!=null){handle.onCustomViewHidden();return;}
                full=video;callback=handle;
                root.addView(video,new FrameLayout.LayoutParams(-1,-1));
            }
            @Override public void onHideCustomView(){closeFull();}
        });
        page.addView(view,new LinearLayout.LayoutParams(-1,0,1));
        root.addView(page);
        setContentView(root);
        configurePage(root,view,title);
        view.loadUrl(url);
    }
    private void closeFull(){
        if(full==null)return;
        root.removeView(full);full=null;
        WebChromeClient.CustomViewCallback old=callback;callback=null;
        if(old!=null)old.onCustomViewHidden();
    }
    @Override public void onBackPressed(){if(full!=null)closeFull();else finish();}
    @Override protected void onPause(){if(view!=null)view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(view!=null)view.onResume();}
    @Override protected void onDestroy(){
        closeFull();
        if(view!=null){((android.view.ViewGroup)view.getParent()).removeView(view);view.destroy();view=null;}
        super.onDestroy();
    }
}
