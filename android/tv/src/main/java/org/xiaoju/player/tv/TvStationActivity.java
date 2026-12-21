package org.xiaoju.player.tv;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;
import org.xiaoju.player.StationActivity;

// Isolated official web pages have no bridge. Some players don't expose focusable controls.
// Forward only explicit remote clicks at the visible cursor, within this activity's content.
public final class TvStationActivity extends StationActivity {
    private FrameLayout content;
    private WebView page;
    private View cursor;
    private float x,y,dp;
    private final Runnable hide=()->cursor.setVisibility(View.INVISIBLE);

    @Override protected void configurePage(FrameLayout parent,WebView web,TextView title){
        content=parent;
        page=web;
        title.append("    方向键移动光标 · 确定点击 · 返回退出");
        dp=getResources().getDisplayMetrics().density;
        cursor=new View(this);
        GradientDrawable dot=new GradientDrawable();
        dot.setShape(GradientDrawable.OVAL);
        dot.setColor(Color.rgb(255,218,120));
        dot.setStroke(Math.round(2*dp),Color.rgb(16,32,48));
        cursor.setBackground(dot);
        cursor.setElevation(6*dp);
        int size=Math.round(17*dp);
        content.addView(cursor,new FrameLayout.LayoutParams(size,size));
        cursor.setVisibility(View.INVISIBLE);
        content.post(()->{
            x=content.getWidth()/2f;
            y=content.getHeight()/2f;
            showCursor();
        });
    }
    private void showCursor(){
        cursor.bringToFront();
        cursor.setX(x-cursor.getLayoutParams().width/2f);
        cursor.setY(y-cursor.getLayoutParams().height/2f);
        cursor.setVisibility(View.VISIBLE);
        cursor.removeCallbacks(hide);
        cursor.postDelayed(hide,3400);
    }
    private void move(int dx,int dy,int repeats){
        float step=dp*(repeats>=12?26:repeats>=5?15:8);
        x=Math.min(content.getWidth()-2,Math.max(2,x+dx*step));
        y=Math.min(content.getHeight()-2,Math.max(2,y+dy*step));
        if(full==null&&y>=content.getHeight()-2&&dy>0)page.scrollBy(0,(int)(80*dp));
        if(full==null&&y<=2&&dy<0)page.scrollBy(0,(int)(-80*dp));
        showCursor();
    }
    private void click(){
        boolean visible=cursor.getVisibility()==View.VISIBLE;
        showCursor();
        // An invisible cursor must be located before an action can be confirmed.
        if(!visible)return;
        long now=SystemClock.uptimeMillis();
        for(int action:new int[]{MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}){
            MotionEvent e=MotionEvent.obtain(now,SystemClock.uptimeMillis(),action,x,y,0);
            e.setSource(InputDevice.SOURCE_TOUCHSCREEN);
            content.dispatchTouchEvent(e);
            e.recycle();
        }
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e){
        String key=TvActivity.action(e.getKeyCode());
        if(key==null||cursor==null)return super.dispatchKeyEvent(e);
        int count=e.getRepeatCount();
        if(e.getAction()==KeyEvent.ACTION_DOWN){
            switch(key){
                case "up":move(0,-1,count);break;
                case "down":move(0,1,count);break;
                case "left":move(-1,0,count);break;
                case "right":move(1,0,count);break;
                case "ok":if(count==0)click();break;
                case "pageDown":page.pageDown(false);break;
                case "pageUp":page.pageUp(false);break;
                case "back":if(count==0)onBackPressed();break;
                default:return super.dispatchKeyEvent(e);
            }
        }
        return true;
    }
    @Override protected void onDestroy(){
        if(cursor!=null)cursor.removeCallbacks(hide);
        super.onDestroy();
    }
}
