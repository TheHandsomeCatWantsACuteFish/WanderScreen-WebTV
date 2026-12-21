// This script runs only inside the isolated broadcaster view. No app bridge,
// network interception, media URL extraction, or access to the channel library.
(() => {
  const video = [...document.querySelectorAll('video')].sort((a,b) =>
    Number(!b.paused)-Number(!a.paused) || b.videoWidth-a.videoWidth)[0]
  const state = window.__wanderVideo || (window.__wanderVideo={paused:false,volume:1})
  if (!video || !video.videoWidth || video.paused) {
    if (/暂不支持播放该时段内容|因版权原因|当前地区暂不支持/.test(document.body?.innerText||''))return 'unavailable'
  }
  if (!video)return 'loading'
  if (state.element!==video) {
    state.element=video
    state.started=false
    state.requested=false
    state.clock=0
  }
  if (state.paused) {
    if (!video.paused)video.pause()
    return 'paused'
  }
  if (video.error||video.ended)return 'error'
  if (video.paused&&!state.requested&&!state.started&&video.readyState>=1) {
    state.requested=true
    video.play().catch(()=>{state.requested=false})
  }
  if (video.paused&&!state.started)return 'loading'
  if (video.readyState>=2&&video.videoWidth&&video.currentTime>0&&!video.paused) {
    if (!state.started||state.width!==innerWidth||state.height!==innerHeight) {
      state.started=true
      state.width=innerWidth
      state.height=innerHeight
      // Preserve the existing media element, including its native controls.
      const box=video
      for(let node=box.parentElement;node;node=node.parentElement) {
        for (const key of ['transform','filter','perspective','contain','clip-path'])node.style.setProperty(key,'none','important')
        node.style.setProperty('overflow','visible','important')
      }
      for (const [key,value] of Object.entries({position:'fixed',inset:'0',top:'0',left:'0',transform:'none',
          'max-width':'none','max-height':'none',margin:'0',padding:'0','z-index':'2147483646',background:'#000',
          'box-shadow':'0 0 0 150vmax black'}))
        box.style.setProperty(key,value,'important')
      document.documentElement.style.setProperty('overflow','hidden','important')
      window.scrollTo(0,0)
    }
    // A mobile site's layout viewport can be wider or taller than the visible screen
    // after rotation. Align to the actual visible rectangle, including any page zoom.
    const viewport=window.visualViewport
    const width=viewport?.width||innerWidth, height=viewport?.height||innerHeight
    const x=viewport?.offsetLeft||0, y=viewport?.offsetTop||0
    const rect=video.getBoundingClientRect()
    if(Math.abs(rect.left-x)>1||Math.abs(rect.top-y)>1||Math.abs(rect.width-width)>1||Math.abs(rect.height-height)>1){
      for(const [key,value] of Object.entries({position:'fixed',left:'0',top:'0',width:width+'px',height:height+'px',
        'min-width':'0','min-height':'0','max-width':'none','max-height':'none',margin:'0',padding:'0',
        'transform-origin':'0 0',transform:'none',translate:'none',scale:'none'}))video.style.setProperty(key,value,'important')
      const box=video.getBoundingClientRect()
      if(box.width&&box.height)video.style.setProperty('transform',
        'translate('+(x-box.left)+'px,'+(y-box.top)+'px) scale('+(width/box.width)+','+(height/box.height)+')','important')
    }
    video.style.setProperty('object-fit',state.fit||'contain','important')
    if(video.volume!==state.volume)video.volume=state.volume
    if(state.clock!==video.currentTime) {
      state.clock=video.currentTime
      state.moved=Date.now()
    }
    return Date.now()-state.moved>12000?'error':'playing'
  }
  return video.paused&&state.started?'paused':'loading'
})()
