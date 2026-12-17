// Embedded as the client half of a native Harness plugin. No chat data is read.
// The only persistent control lives on this bundle's own plugin-detail page.
function apply(ctx) {
  const ENABLED_KEY='jarvis-harness-enabled';
  function JarvisSettings({view}){
    const [enabled,setEnabled]=React.useState(()=>{try{return localStorage.getItem(ENABLED_KEY)!=='false';}catch{return true;}});
    const toggle=e=>{const next=!!e.target.checked;try{localStorage.setItem(ENABLED_KEY,String(next));}catch{}setEnabled(next);};
    if(view==='summary')return React.createElement('span',null,enabled?'开场自动播放已开启':'开场自动播放已关闭');
    return React.createElement('div',{style:{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'14px',margin:'10px 0',color:'inherit'}},
      React.createElement('label',{style:{display:'flex',alignItems:'center',gap:'8px',cursor:'pointer',font:'inherit'}},
        React.createElement('input',{type:'checkbox',checked:enabled,onChange:toggle,style:{accentColor:'#55d2e4'}}),
        '每次打开 Harness 时播放'),
      React.createElement('button',{type:'button',onClick:()=>window.dispatchEvent(new Event('jarvis-replay')),style:{padding:'6px 14px',border:'1px solid currentColor',borderRadius:'6px',background:'transparent',color:'inherit',cursor:'pointer',font:'inherit'}},'重新播放开场'),
      React.createElement('p',{style:{flexBasis:'100%',margin:'0',opacity:.72,font:'inherit'}},'八段自动巡播结束后显示 ENTER WORKSPACE。也可以按 Ctrl+Alt+J 重播。'));
  }
  ctx.effect(() => {
    let frame=null,overlay=null,timer=null,watchdog=null,armTimer=null,waiting=false,leaving=false,destroyed=false;
    let savedFocus=document.activeElement,manualStart=false,hadEditorAtStart=false;
    // Remove any element left by pre-1.1 versions during a live update.
    document.querySelectorAll('.jarvis-host-button,.jarvis-config').forEach(e=>e.remove());
    const style=document.createElement('style');style.textContent=`.jarvis-host{position:fixed;inset:0;z-index:2147483645;background:#010508;opacity:1;transition:opacity .8s}.jarvis-host iframe{border:0;width:100%;height:100%;display:block}.jarvis-host-actions{position:absolute;top:14px;right:18px;z-index:2;display:flex;gap:10px}.jarvis-host-actions button{color:#b9e9f0;background:#07141c;border:1px solid #345661;padding:7px 12px;cursor:pointer}.jarvis-host-status{position:absolute;bottom:22%;width:100%;text-align:center;color:#b9e9f0;font:14px sans-serif;pointer-events:none}`;document.head.appendChild(style);
    function editor(){return [...document.querySelectorAll('textarea,[contenteditable="true"][role="textbox"],.ProseMirror[contenteditable="true"]')].find(e=>!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden');}
    function post(message){frame?.contentWindow?.postMessage({type:'jarvis-host',message},'*');}
    function clearOverlay(){clearInterval(timer);clearTimeout(watchdog);timer=watchdog=null;overlay?.remove();overlay=frame=null;waiting=leaving=false;document.getElementById('jarvis-early')?.remove();}
    function focusEditor(){const e=editor();if(e)e.focus();else if(savedFocus?.isConnected)savedFocus.focus();}
    function reveal(force=false){if(leaving||!overlay)return;if(!force&&!editor()){waiting=true;post('waiting');overlay.querySelector('.jarvis-host-status').textContent='正在等待 Harness 输入框就绪… 可点击右上角返回工作台';clearTimeout(watchdog);watchdog=setTimeout(()=>{if(overlay)overlay.querySelector('.jarvis-host-status').textContent='Harness 加载较慢：可返回工作台检查，或稍后重新播放';},45000);return;}waiting=false;leaving=true;post('handoff');overlay.style.opacity='0';clearTimeout(watchdog);watchdog=setTimeout(()=>{clearOverlay();focusEditor();},850);}
    function leave(){if(manualStart&&!hadEditorAtStart&&!editor())reveal(true);else reveal();}
    function start(manual=false){if(destroyed||overlay)return;manualStart=!!manual;savedFocus=document.activeElement;hadEditorAtStart=!!editor();waiting=leaving=false;overlay=document.createElement('section');overlay.className='jarvis-host';overlay.setAttribute('aria-label','贾维斯启动动画');overlay.innerHTML='<div class="jarvis-host-actions"><button data-skip>跳过 · Esc</button><button data-return>返回工作台</button></div><div class="jarvis-host-status" role="status"></div>';frame=document.createElement('iframe');frame.title='J.A.R.V.I.S. 启动系统';frame.allow='autoplay';frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.srcdoc=BOOT_HTML;overlay.prepend(frame);document.body.appendChild(overlay);document.getElementById('jarvis-early')?.remove();overlay.querySelector('[data-skip]').onclick=()=>{post('stop-audio');leave();};overlay.querySelector('[data-return]').onclick=()=>reveal(true);watchdog=setTimeout(()=>{if(overlay)overlay.querySelector('.jarvis-host-status').textContent='启动画面加载较慢，可跳过或返回工作台';},20000);timer=setInterval(()=>{if(editor()){post('workspace-ready');if(waiting)reveal();}},350);}
    function message(e){if(!frame||e.source!==frame.contentWindow||e.data?.type!=='jarvis-frame')return;const m=e.data.message;if(m==='ready'){if(!leaving&&!waiting){clearTimeout(watchdog);frame.focus();}if(editor())post('workspace-ready');}else if(m==='enter'||m==='skip'||m==='retry')leave();else if(m==='close'||m==='choose')reveal(true);}
    function key(e){if(e.ctrlKey&&e.altKey&&e.code==='KeyJ'){e.preventDefault();start(true);}else if(e.key==='Escape'&&overlay){e.preventDefault();post('stop-audio');leave();}}
    function replay(){start(true);}
    window.addEventListener('message',message);window.addEventListener('keydown',key);window.addEventListener('jarvis-replay',replay);
    const stopSlot=ctx.slots.inject('plugins.bundle.config',()=>ctx.slots.register({name:'plugins.bundle.config',key:'dsh-jarvis-startup'},JarvisSettings));
    let enabled=true;try{enabled=localStorage.getItem(ENABLED_KEY)!=='false';}catch{}
    if(enabled){let tries=0;const arm=()=>{if(destroyed||overlay)return;if(editor()){start();return;}if(++tries<50)armTimer=setTimeout(arm,200);else document.getElementById('jarvis-early')?.remove();};arm();}else document.getElementById('jarvis-early')?.remove();
    return ()=>{destroyed=true;clearTimeout(armTimer);window.removeEventListener('message',message);window.removeEventListener('keydown',key);window.removeEventListener('jarvis-replay',replay);stopSlot?.();clearOverlay();style.remove();};
  });
}
