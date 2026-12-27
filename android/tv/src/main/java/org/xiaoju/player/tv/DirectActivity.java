package org.xiaoju.player.tv;

import android.app.Activity;
import android.content.Intent;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.*;
import android.widget.*;
import androidx.media3.common.*;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Independent of the browser, its storage, network updates and the JS bridge. */
@UnstableApi
public final class DirectActivity extends Activity {
    private static final int INK=0xff101b2b, TEXT=0xfff3f6fd, MUTED=0xffb1c2d5, GOLD=0xffffe3a0;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final Runnable timeout=this::nextLine;
    private JSONArray channels,lines;
    private int index,line;
    private int preview=-1;
    private String held="";
    private long lastRepeat;
    private final Runnable tune=this::confirmPreview;
    private LinearLayout home;
    private ListView list;
    private TextView message,count;
    private final Runnable hideMessage=()->message.setVisibility(View.GONE);
    private PlayerView screen;
    private ExoPlayer player;
    private boolean failed,paused,renderedFrame;
    private long lastPosition,lastAdvance;
    private final Runnable progress=new Runnable(){
        @Override public void run(){
            if(player==null||failed||paused||!player.isPlaying())return;
            long now=android.os.SystemClock.elapsedRealtime();
            if(lastPosition!=player.getCurrentPosition()){
                lastPosition=player.getCurrentPosition();
                lastAdvance=now;
            }else if(now-lastAdvance>=15000){
                nextLine();
                return;
            }
            ui.postDelayed(this,2500);
        }
    };
    private float scale;

    private int size(int n){return Math.round(n*scale);}
    private TextView text(int sp,int color,String label){
        TextView v=new TextView(this);
        v.setTextSize(TypedValue.COMPLEX_UNIT_PX,size(sp));
        v.setTextColor(color);
        v.setText(label);
        v.setLineSpacing(size(4),1);
        return v;
    }
    private GradientDrawable rounded(int color){
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(color);
        bg.setCornerRadius(size(9));
        return bg;
    }
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        scale=getResources().getDisplayMetrics().widthPixels/960f;
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(0xff0c1522);
        home=new LinearLayout(this);
        home.setPadding(size(48),size(36),size(48),size(36));
        home.setGravity(Gravity.CENTER_VERTICAL);
        root.addView(home);
        LinearLayout intro=new LinearLayout(this);
        intro.setOrientation(LinearLayout.VERTICAL);
        home.addView(intro,new LinearLayout.LayoutParams(size(335),-2));
        ImageView logo=new ImageView(this);
        logo.setImageDrawable(getApplicationInfo().loadIcon(getPackageManager()));
        intro.addView(logo,size(58),size(58));
        TextView title=text(30,TEXT,"此时天涯");
        title.setPadding(0,size(10),0,size(5));
        intro.addView(title);
        count=text(18,0xff76e2d2,"正在打开内置频道…");
        intro.addView(count);
        intro.addView(text(16,MUTED,"\n兼容模式只播放内置直连线路。\n收藏和订阅保留在完整版中。\n\n上下  选台　　左右  翻页\n确定  播放　　返回  退出\n菜单  重试完整版"));
        list=new ListView(this);
        list.setBackground(rounded(0xff142131));
        list.setDivider(null);
        list.setSelector(android.R.color.transparent);
        list.setPadding(size(12),size(10),size(12),size(10));
        list.setOnItemClickListener((parent,v,position,id)->watch(position));
        home.addView(list,new LinearLayout.LayoutParams(0,-1,1));
        screen=new PlayerView(this);
        screen.setUseController(false);
        screen.setVisibility(View.GONE);
        root.addView(screen);
        message=text(19,TEXT,"");
        message.setPadding(size(18),size(10),size(18),size(10));
        message.setBackground(rounded(0xeb101b2b));
        message.setVisibility(View.GONE);
        FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
        lp.bottomMargin=size(34);
        root.addView(message,lp);
        setContentView(root);
        new Thread(this::readChannels,"tv-direct").start();
    }

    private void readChannels(){
        try(InputStream input=getAssets().open("direct.json");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[16384];
            for(int n;(n=input.read(buf))!=-1;)out.write(buf,0,n);
            JSONArray data=new JSONArray(out.toString(StandardCharsets.UTF_8.name()));
            ui.post(()->{
                if(isDestroyed()||isFinishing())return;
                channels=data;
                count.setText("兼容模式　"+data.length()+" 个频道");
                list.setAdapter(new Channels());
                list.requestFocus();
            });
        }catch(Exception error){
            ui.post(()->count.setText("内置清单读取失败，请重新安装"));
        }
    }
    private final class Channels extends BaseAdapter {
        @Override public int getCount(){return channels.length();}
        @Override public long getItemId(int i){return i;}
        @Override public JSONObject getItem(int i){return channels.optJSONObject(i);}
        @Override public View getView(int i,View reuse,ViewGroup parent){
            TextView row=(TextView)reuse;
            if(row==null){
                row=text(17,TEXT,"");
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setLayoutParams(new AbsListView.LayoutParams(-1,size(49)));
                row.setPadding(size(13),0,size(13),0);
                row.setSingleLine(true);
                row.setEllipsize(android.text.TextUtils.TruncateAt.END);
                int[] selected={android.R.attr.state_selected};
                StateListDrawable bg=new StateListDrawable();
                bg.addState(selected,rounded(GOLD));
                row.setBackground(bg);
                row.setTextColor(new android.content.res.ColorStateList(
                    new int[][]{selected,new int[]{}},new int[]{INK,TEXT}));
            }
            JSONObject c=getItem(i);
            row.setText(String.format(Locale.ROOT,"%03d    %s     ·   %s",i+1,c.optString("name"),c.optString("country")));
            return row;
        }
    }
    private void describe(String state){
        if(preview>=0)return;
        ui.removeCallbacks(hideMessage);
        message.setText(channels.optJSONObject(index).optString("name")+"　"+state);
        message.setVisibility(View.VISIBLE);
    }
    private void cancelPreview(){
        ui.removeCallbacks(tune);
        held="";
        if(preview<0)return;
        preview=-1;
        if(failed)describe("暂时无法播放　确定重试　返回选台");
        else if(paused)describe("已暂停　确定继续");
        else if(player!=null&&!player.isPlaying())describe("正在连接　线路 "+(line+1)+" / "+lines.length());
        else message.setVisibility(View.GONE);
    }
    private void confirmPreview(){
        int target=preview;
        cancelPreview();
        if(player!=null&&target>=0&&(target!=index||failed))watch(target);
    }
    private void previewChannel(String key,int step){
        ui.removeCallbacks(tune);
        ui.removeCallbacks(hideMessage);
        held=key;
        preview=Math.floorMod((preview<0?index:preview)+step,channels.length());
        message.setText(String.format(Locale.ROOT,"%03d  %s　松手换台　确定播放　返回取消",
                preview+1,channels.optJSONObject(preview).optString("name")));
        message.setVisibility(View.VISIBLE);
        // Replace this safety timeout on key-up, even on slow-repeat remotes.
        ui.postDelayed(tune,1200);
    }
    private void cancelTimers(){
        ui.removeCallbacks(timeout);
        ui.removeCallbacks(progress);
        ui.removeCallbacks(hideMessage);
    }
    private void waitForVideo(){
        cancelTimers();
        describe("正在连接　线路 "+(line+1)+" / "+lines.length());
        ui.postDelayed(timeout,15000);
    }
    private void playing(){
        if(player==null||paused||failed||!player.isPlaying())return;
        // Audio can start before the decoder delivers the first video frame.
        if(!renderedFrame&&player.getCurrentTracks().isTypeSelected(C.TRACK_TYPE_VIDEO))return;
        cancelTimers();
        lastPosition=player.getCurrentPosition();
        lastAdvance=android.os.SystemClock.elapsedRealtime();
        ui.postDelayed(progress,2500);
        describe("线路 "+(line+1)+" / "+lines.length()+"　上下换台　右键换线路　返回选台");
        if(preview<0)ui.postDelayed(hideMessage,3000);
    }
    private void pause(){
        paused=true;
        cancelTimers();
        screen.setKeepScreenOn(false);
        player.pause();
        describe("已暂停　确定继续");
    }
    private void watch(int position){
        index=position;
        lines=channels.optJSONObject(index).optJSONArray("urls");
        home.setVisibility(View.GONE);
        screen.setVisibility(View.VISIBLE);
        if(player==null){
            DefaultHttpDataSource.Factory http=new DefaultHttpDataSource.Factory()
                .setConnectTimeoutMs(8000).setReadTimeoutMs(10000);
            player=new ExoPlayer.Builder(this).setMediaSourceFactory(new DefaultMediaSourceFactory(http)).build();
            player.setAudioAttributes(AudioAttributes.DEFAULT,true);
            player.setHandleAudioBecomingNoisy(true);
            screen.setPlayer(player);
            player.addListener(new Player.Listener(){
                @Override public void onPlayerError(PlaybackException error){nextLine();}
                @Override public void onPlaybackStateChanged(int state){
                    if(player==null||failed||paused)return;
                    if(state==Player.STATE_ENDED){nextLine();return;}
                    if(state==Player.STATE_BUFFERING&&player.getPlayWhenReady())waitForVideo();
                }
                @Override public void onRenderedFirstFrame(){
                    renderedFrame=true;
                    playing();
                }
                @Override public void onIsPlayingChanged(boolean active){
                    if(active)playing();
                }
                @Override public void onPlayWhenReadyChanged(boolean ready,int reason){
                    if(!ready&&player!=null&&!failed&&!paused&&player.getPlaybackState()!=Player.STATE_IDLE)pause();
                }
            });
        }
        line=-1;
        paused=false;
        nextLine();
    }
    private void nextLine(){
        if(player==null||paused)return;
        cancelTimers();
        failed=++line>=lines.length();
        renderedFrame=false;
        screen.setKeepScreenOn(!failed);
        player.stop();
        if(failed){
            describe("暂时无法播放　确定重试　返回选台");
            return;
        }
        waitForVideo();
        String url=lines.optString(line);
        MediaItem.Builder item=new MediaItem.Builder().setUri(url);
        if(!url.toLowerCase(Locale.ROOT).matches(".*\\.(mp4|webm|m4v|ts|mp3)(\\?.*)?$"))
            item.setMimeType(MimeTypes.APPLICATION_M3U8);
        player.setMediaItem(item.build());
        player.prepare();
        player.play();
    }
    private void closePlayer(){
        cancelPreview();
        if(player==null)return;
        cancelTimers();
        screen.setKeepScreenOn(false);
        ExoPlayer old=player;
        player=null;
        screen.setPlayer(null);
        old.release();
        message.setVisibility(View.GONE);
        screen.setVisibility(View.GONE);
        home.setVisibility(View.VISIBLE);
        list.requestFocus();
        list.setSelectionFromTop(index,size(147));
    }
    @Override protected void onPause(){closePlayer();super.onPause();}
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(!focused)cancelPreview();
    }
    @Override public void onBackPressed(){
        if(preview>=0)cancelPreview();
        else if(player!=null)closePlayer();
        else finish();
    }
    @Override public boolean dispatchKeyEvent(KeyEvent event){
        String key=TvActivity.action(event.getKeyCode());
        if(key==null||player==null&&("up".equals(key)||"down".equals(key)))return super.dispatchKeyEvent(event);
        if(event.getAction()!=KeyEvent.ACTION_DOWN){
            if(held.equals(key)){
                if(event.isCanceled())cancelPreview();
                else{
                    held="";
                    ui.removeCallbacks(tune);
                    ui.postDelayed(tune,200);
                }
            }
            return true;
        }
        if(event.getRepeatCount()>0){
            if(!TvActivity.channelKey(key)&&!"pageUp".equals(key)&&!"pageDown".equals(key))return true;
            if(TvActivity.staleRepeat(event,lastRepeat))return true;
        }
        lastRepeat=event.getEventTime();
        if("back".equals(key)){onBackPressed();return true;}
        if("menu".equals(key)){
            cancelPreview();
            startActivity(new Intent(this,TvActivity.class));
            finish();
            return true;
        }
        if(channels==null||channels.length()==0)return true;
        int n=channels.length();
        int step=switch(key){
            case "up","prev" -> -1;
            case "down","next" -> 1;
            case "pageUp" -> -8;
            case "pageDown" -> 8;
            default -> 0;
        };
        if(preview>=0&&step==0){
            if("ok".equals(key)){confirmPreview();return true;}
            cancelPreview();
        }
        if(player==null){
            int at=Math.max(0,list.getSelectedItemPosition());
            if("ok".equals(key)||"play".equals(key))watch(at);
            else{
                if("left".equals(key))step=-8;
                if("right".equals(key))step=8;
                if(step!=0)list.setSelection(Math.max(0,Math.min(n-1,at+step)));
            }
        }else if(step!=0){
            previewChannel(key,step);
        }else if("stop".equals(key))closePlayer();
        else if("right".equals(key)&&!failed&&!paused){
            if(line+1<lines.length())nextLine();
            else{describe("已是最后一条线路");ui.postDelayed(hideMessage,2000);}
        }else if(key.matches("ok|toggle|play|pause")){
            if(failed){
                if(!"pause".equals(key))watch(index);
            }else if(!paused){
                // A second PLAY is a no-op. It must not arm a new failover timer.
                if(!"play".equals(key))pause();
            }else if(!"pause".equals(key)){
                paused=false;
                if(player.getPlaybackState()==Player.STATE_IDLE||player.getPlaybackState()==Player.STATE_ENDED){
                    line--;
                    nextLine();
                }else{
                    screen.setKeepScreenOn(true);
                    waitForVideo();
                    if(player.isCurrentMediaItemLive())player.seekToDefaultPosition();
                    player.play();
                }
            }
        }
        return true;
    }
}
