package org.xiaoju.player.tv;

import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.EditText;
import org.json.JSONObject;
import org.xiaoju.player.MainActivity;

public final class TvActivity extends MainActivity {
    private final Handler handler=new Handler(Looper.getMainLooper());
    private boolean ready,foreground,unavailable;
    private final Runnable deadline=this::openDirect;

    // This timer runs outside the renderer. A script parse error (or a WebView
    // that skips scripts entirely) cannot prevent the remote from working.
    private void openDirect(){
        if(!foreground||isFinishing()||isDestroyed())return;
        handler.removeCallbacks(deadline);
        startActivity(new Intent(this,DirectActivity.class));
        finish();
    }
    @Override protected boolean onBrowserUnavailable(){
        unavailable=true;
        if(foreground)handler.post(deadline);
        return true;
    }
    @Override protected void onResume(){
        super.onResume();
        foreground=true;
        if(unavailable)openDirect();
        else if(!ready)handler.postDelayed(deadline,10000);
    }
    private boolean pending,consumed;
    private long lastRepeat;
    private final Runnable hold=()->{
        if(pending&&!consumed){consumed=true;send("hold",0);}
    };
    private void send(String key,int count){
        js("window.remoteKey && window.remoteKey("+JSONObject.quote(key)+","+count+")");
    }
    @Override protected Class<TvStationActivity> stationClass(){return TvStationActivity.class;}
    @Override protected void configureBrowser(WebView view){
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        view.getSettings().setTextZoom(100);
        view.setVerticalScrollBarEnabled(false);
        view.setHorizontalScrollBarEnabled(false);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.addJavascriptInterface(new Keyboard(),"LivingRoom");
    }
    @Override public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus)getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        else reset();
    }
    private void reset(){handler.removeCallbacks(hold);pending=false;}
    @Override protected void onPause(){
        foreground=false;
        handler.removeCallbacks(deadline);
        reset();
        super.onPause();
    }

    static String action(int code){
        if(code>=KeyEvent.KEYCODE_0 && code<=KeyEvent.KEYCODE_9)return ""+(code-KeyEvent.KEYCODE_0);
        if(code>=KeyEvent.KEYCODE_NUMPAD_0 && code<=KeyEvent.KEYCODE_NUMPAD_9)return ""+(code-KeyEvent.KEYCODE_NUMPAD_0);
        switch(code){
            case KeyEvent.KEYCODE_DPAD_UP:return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN:return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT:return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT:return "right";
            case KeyEvent.KEYCODE_DPAD_CENTER:case KeyEvent.KEYCODE_ENTER:case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:case KeyEvent.KEYCODE_BUTTON_SELECT:return "ok";
            case KeyEvent.KEYCODE_ESCAPE:case KeyEvent.KEYCODE_BACK:case KeyEvent.KEYCODE_BUTTON_B:return "back";
            case KeyEvent.KEYCODE_CHANNEL_UP:case KeyEvent.KEYCODE_MEDIA_NEXT:return "next";
            case KeyEvent.KEYCODE_CHANNEL_DOWN:case KeyEvent.KEYCODE_MEDIA_PREVIOUS:return "prev";
            case KeyEvent.KEYCODE_PAGE_UP:case KeyEvent.KEYCODE_MEDIA_REWIND:return "pageUp";
            case KeyEvent.KEYCODE_PAGE_DOWN:case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:return "pageDown";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:case KeyEvent.KEYCODE_BUTTON_START:case KeyEvent.KEYCODE_SPACE:return "toggle";
            case KeyEvent.KEYCODE_MEDIA_PLAY:return "play";
            case KeyEvent.KEYCODE_MEDIA_PAUSE:return "pause";
            case KeyEvent.KEYCODE_MEDIA_STOP:return "stop";
            case KeyEvent.KEYCODE_MENU:case KeyEvent.KEYCODE_GUIDE:case KeyEvent.KEYCODE_INFO:return "menu";
            case KeyEvent.KEYCODE_LAST_CHANNEL:return "last";
            case KeyEvent.KEYCODE_BOOKMARK:case KeyEvent.KEYCODE_PROG_RED:return "hold";
            case KeyEvent.KEYCODE_SEARCH:case KeyEvent.KEYCODE_PROG_GREEN:return "search";
            default:return null;
        }
    }
    @Override public boolean dispatchKeyEvent(KeyEvent event){
        String key=action(event.getKeyCode());
        if(key==null)return super.dispatchKeyEvent(event);
        int repeat=event.getRepeatCount();
        boolean down=event.getAction()==KeyEvent.ACTION_DOWN;
        if(!ready){
            if(down && repeat==0){
                if("back".equals(key))finish();
                if("menu".equals(key))openDirect();
            }
            return true;
        }
        if("ok".equals(key)){
            if(down&&repeat==0){reset();pending=true;consumed=false;handler.postDelayed(hold,580);}
            else if(!down){
                boolean click=pending&&!consumed&&!event.isCanceled();
                reset();
                if(click)send("ok",0);
            }
            return true;
        }
        if(down){
            reset();
            if(repeat>0){
                if(!key.matches("up|down|left|right|prev|next|pageUp|pageDown"))return true;
                if(event.getEventTime()-lastRepeat<85)return true;
            }
            lastRepeat=event.getEventTime();
            send(key,repeat);
        }
        return true;
    }

    private final class Keyboard {
        @JavascriptInterface public void ready(){
            runOnUiThread(()->{
                if(unavailable||isFinishing()||isDestroyed())return;
                ready=true;
                handler.removeCallbacks(deadline);
            });
        }
        @JavascriptInterface public void openDirect(){
            runOnUiThread(()->{
                if(foreground)TvActivity.this.openDirect();
                else unavailable=true;
            });
        }
        @JavascriptInterface public void edit(String field,String initial){
            if(!"search".equals(field)&&!"feed".equals(field)&&!"mirror".equals(field))return;
            runOnUiThread(()->{
                if(isFinishing()||isDestroyed())return;
                EditText input=new EditText(TvActivity.this);
                input.setSingleLine();
                input.setInputType(InputType.TYPE_CLASS_TEXT|("search".equals(field)?0:InputType.TYPE_TEXT_VARIATION_URI));
                input.setText(initial);input.selectAll();
                AlertDialog dialog=new AlertDialog.Builder(TvActivity.this)
                    .setTitle("search".equals(field)?"搜索频道":"feed".equals(field)?"添加电视源网址":"镜像目录（留空恢复默认）")
                    .setView(input).setNegativeButton("取消",null)
                    .setPositiveButton("确定",(d,which)->js("window.remoteText && window.remoteText("+JSONObject.quote(field)+","+
                        JSONObject.quote(input.getText().toString())+")")).create();
                dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
                input.setOnEditorActionListener((v,id,e)->{
                    if(id>0){dialog.getButton(DialogInterface.BUTTON_POSITIVE).performClick();return true;}
                    return false;
                });
                dialog.show();input.requestFocus();
            });
        }
    }
}
