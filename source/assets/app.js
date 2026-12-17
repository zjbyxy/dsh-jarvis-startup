/* Orchestration owns the timeline; graphics, voice and native handoff are isolated. */
(async()=>{
 const $=id=>document.getElementById(id),S=JARVIS_SETTINGS,bridge=window.chrome?.webview;
 const capture=new URLSearchParams(location.search).has('capture');
 const native=!!bridge&&!new URLSearchParams(location.search).has('preview');
 const app=window.jarvis={ready:false,interactive:false,workspaceReady:false,phase:'loading',errors:[],fixed:capture,alignment:null};
 const send=msg=>{if(bridge)bridge.postMessage(msg);else if(msg==='enter'||msg==='skip')previewComplete();};
 let gfx,hud,audio,clock=0,start=performance.now(),last=start,phaseStart=0,spoken=null,voiceStart=0,queue=[],enterPending=false,enterStarted=false,hereDone=false,playedSir=false,playedHere=false,requested=false;
 // After "I'm here.", the eight side panels are a single automatic briefing tour.
 // Once the last briefing finishes, the entry prompt fades in and waits for a click.
 const TOUR_GAP=.55,ENTRY_DELAY=.45,ENTRY_FADE=1.0;
 const autoTour={state:'idle',index:-1,nextAt:0,doneAt:Infinity};app.tour=autoTour;
 let nebula;
 const stage=$('stage');
 MODULES.forEach((m,i)=>{let b=document.createElement('button');b.className='module-hit';b.id='module-'+m.id;b.setAttribute('aria-label',m.name+'，播放英文简报');b.innerHTML='<span class="sr">'+m.name+'</span>';b.disabled=true;b.onclick=()=>select(i);$('modules').appendChild(b);});
 function setText(id,text){if($(id).textContent!==text)$(id).textContent=text;}
 function subtitle(id){const v=id?audio.voice(id):{zh:'',en:''};setText('zh',v.zh);setText('en',v.en);}
 function speak(id){spoken=id;voiceStart=clock;audio.play(id);subtitle(id);}
 function voiceOver(){return !spoken||clock-voiceStart>=audio.duration(spoken)+.12;}
 function phase(name){app.phase=name;phaseStart=clock;app.interactive=false;}
 function select(i){if(!app.interactive||enterPending)return;queue.push(i);processQueue();}
 function processQueue(){if(!voiceOver())return;if(enterPending){queue=[];beginEnter();return;}if(queue.length){const i=queue.shift();app.active=i;speak(MODULES[i].id);}}
 function tourEntry(){return autoTour.state==='done'?smooth(autoTour.doneAt+ENTRY_DELAY,autoTour.doneAt+ENTRY_DELAY+ENTRY_FADE,clock):0;}
 function updateTour(t){
  if(!hereDone||enterPending||enterStarted||capture)return;
  if(autoTour.state==='idle'){
   const panelAt=S.nebula.voice+audio.duration('here')+.35;
   const panelsReadyAt=panelAt+(Math.ceil(MODULES.length/2)-1)*S.nebula.panelStep+S.nebula.panelFade+.25;
   if(t<panelsReadyAt)return;
   autoTour.state='running';autoTour.index=0;app.active=0;speak(MODULES[0].id);
   autoTour.nextAt=clock+audio.duration(MODULES[0].id)+.12+TOUR_GAP;return;
  }
  if(autoTour.state==='running'&&clock>=autoTour.nextAt&&voiceOver()){
   const next=autoTour.index+1;
   if(next>=MODULES.length){autoTour.state='done';autoTour.doneAt=clock;autoTour.index=-1;app.active=-1;spoken=null;subtitle(null);return;}
   autoTour.index=next;app.active=next;speak(MODULES[next].id);
   autoTour.nextAt=clock+audio.duration(MODULES[next].id)+.12+TOUR_GAP;
  }
 }
 function beginEnter(){if(enterStarted)return;enterStarted=true;app.interactive=false;$('enter').disabled=true;speak('enter');phase('entryVoice');}
 function enter(){if(!app.interactive||enterPending)return;enterPending=true;processQueue();}
 function skip(){queue=[];spoken=null;audio?.stop();audio?.humLevel(0);subtitle(null);app.interactive=false;phase('waiting');showWait('正在等待 DeepSeek Harness 工作台…');send('skip');requested=true;}
 function showWait(text,error=false){setText('wait-text',text);$('wait').style.opacity=1;$('wait').style.pointerEvents='auto';$('wait').classList.toggle('error',error);}
 function hideWait(){$('wait').style.opacity=0;$('wait').style.pointerEvents='none';}
 function previewComplete(){showWait('预览完成 · 双击 JARVIS.exe 可交接到真实 DeepSeek Harness');$('wait').classList.add('error');$('retry').textContent='重新播放';$('choose').style.display='none';$('quit').textContent='关闭预览';$('retry').onclick=()=>location.reload();}
 $('enter').onclick=enter;$('skip').onclick=skip;$('close').onclick=()=>{audio?.stop();audio?.humLevel(0);if(bridge)send('close');else window.close();};$('quit').onclick=$('close').onclick;
 $('audio').onclick=()=>{setText('audio',audio.toggle()?'AUDIO OFF':'AUDIO ON');};
 $('retry').onclick=()=>{showWait('正在重新连接 DeepSeek Harness…');send('retry');};$('choose').onclick=()=>send('choose');
 $('fallback-enter').onclick=()=>send('skip');$('fallback-close').onclick=()=>send('close');
 window.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();skip();}else if(e.key.toLowerCase()==='m')$('audio').click();});
 if(bridge)bridge.addEventListener('message',e=>{
  const msg=e.data;
  if(msg==='workspace-ready'){app.workspaceReady=true;setText('link-state','LOCAL WORKSPACE / READY');}
  else if(msg==='connecting')setText('link-state','LOCAL WORKSPACE / CONNECTING');
  else if(msg==='waiting')showWait('正在等待 DeepSeek Harness 工作台…');
  else if(msg==='stop-audio'){audio?.stop();audio?.humLevel(0);}else if(msg==='handoff'){hideWait();phase('handoff');audio.stop();audio.humLevel(0);}
  else if(msg==='preview-ready'&&requested)previewComplete();
  else if(msg.startsWith('alignment:')){try{app.alignment=JSON.parse(msg.slice(10));}catch{}}
  else if(msg.startsWith('error:'))showWait(msg.slice(6),true);
 });
 try {
  gfx=new JarvisGraphics($('universe'));gfx.externalNebula=true;nebula=new JarvisNebula.NebulaRenderer($('nebula3d'),{eventTarget:$('universe')});app.nebula=nebula;hud=new HelmetHUD($('hud'));audio=await new JarvisAudio().init();app.audio=audio;app.graphics=gfx;
  const assets=[...document.querySelectorAll('#reactor img,#helmet')];await Promise.all(assets.map(x=>x.decode()));
  app.ready=true;phase('reactor');start=performance.now();last=start;if(capture)audio.silent=true;send('ready');
 }catch(e){app.errors.push(String(e));$('fallback').hidden=false;console.error(e);send('ready');return;}
 function blank(){return{phase:'nebula',nebulaAlpha:0,warp:0,speech:0,spread:0,reactorAlpha:0,scale:1,white:0,header:1,title:0,label:0,entry:0,hudAlpha:0,hudTime:0,panelAlpha:Array(8).fill(0),active:app.active??-1,passes:{metal:0,core:0,triangle:0,segments:0,rings:0}};}
 function reactorState(t){let s=blank();s.phase='reactor';s.reactorAlpha=1;s.header=smooth(.3,1.8,t);s.label=smooth(2.6,3.8,t);s.passes.metal=smooth(.2,3,t)*.85;for(const id of ['core','triangle','segments','rings'])s.passes[id]=smooth(S.reactor[id],S.reactor[id]+.65,t);s.panelAlpha=s.panelAlpha.map((_,i)=>smooth(.9+[.2,.8,1.35,1.7,.55,1,1.5,2][i],2+[.2,.8,1.35,1.7,.55,1,1.5,2][i],t)*[.62,.78,.48,.68,.56,.72,.47,.61][i]);return s;}
 function travelState(t){let s=reactorState(9);s.scale=1+Math.pow(smooth(0,1.5,t),2)*8;s.reactorAlpha=1-smooth(.7,1.7,t);s.panelAlpha=s.panelAlpha.map(v=>v*(1-smooth(0,.8,t)));s.label=1-smooth(0,.45,t);s.white=smooth(.5,1.15,t)*(1-smooth(1.45,2.5,t));s.header=1-smooth(.2,.7,t);s.warp=smooth(1.7,2.45,t)*(1-smooth(2.9,3.4,t));s.nebulaAlpha=smooth(2.8,3.5,t)*.3;return s;}
 function nebulaState(t,awake=true){let s=blank();s.nebulaAlpha=smooth(0,1.5,t);s.spread=Math.sin(clamp(t/1.5)*Math.PI)*.18;s.title=smooth(.5,2,t)*.85;const panelAt=S.nebula.voice+audio.duration('here')+.35;s.panelAlpha=s.panelAlpha.map((_,i)=>smooth(panelAt+(i%4)*S.nebula.panelStep,panelAt+(i%4)*S.nebula.panelStep+S.nebula.panelFade,t)*[.78,.9,.65,.75,.7,.76,.68,.85][i]);s.entry=app.fixed?smooth(panelAt+1.4,panelAt+2.2,t):0;return s;}
 function hudState(t){let s=blank();s.nebulaAlpha=1-smooth(0,1.5,t);s.spread=smooth(0,1.5,t)*2;s.hudAlpha=smooth(.45,2,t);s.hudTime=t;s.title=0;s.header=1-smooth(4.5,6.8,t)*.5;s.panelAlpha=s.panelAlpha.map(()=>0);return s;}
 function renderState(t,s){
  const entryReady=app.phase==='nebula'&&autoTour.state==='done'&&clock>=autoTour.doneAt+ENTRY_DELAY+ENTRY_FADE;
  app.interactive=entryReady&&!enterPending&&!enterStarted&&!capture;app.renderState=s;
  for(const [id,opacity]of Object.entries(s.passes))document.querySelector('[data-pass='+id+']').style.opacity=opacity;
  $('reactor').style.opacity=s.reactorAlpha;$('reactor').style.transform=`translate(-50%,-50%) scale(${s.scale})`;
  $('white').style.opacity=s.white;$('helmet').style.opacity=s.hudAlpha;$('center-title').style.opacity=s.title;$('reactor-label').style.opacity=s.label;
  document.querySelector('header').style.opacity=s.header;$('enter').style.opacity=s.entry;$('enter').style.pointerEvents=app.interactive?'auto':'none';$('link-state').style.opacity=s.entry;$('subtitles').style.bottom=s.phase==='reactor'?'6.7%':'16.9%';
  for(const b of document.querySelectorAll('.module-hit'))b.disabled=!app.interactive;
  setText('top-time',new Date(Math.floor(t)*1000).toISOString().slice(11,19));setText('mode',s.phase==='reactor'?'CORE INITIALIZATION':s.hudAlpha>0?'CONTROL TRANSFER':autoTour.state==='running'?'AUTO BRIEFING '+String(autoTour.index+1).padStart(2,'0')+' / '+String(MODULES.length).padStart(2,'0'):'NEURAL INTERFACE ONLINE');
  setText('footer-state',s.phase==='reactor'?'ARC / INITIALIZING':s.hudAlpha>0?'ARMOR / LINK ESTABLISHED':autoTour.state==='running'?'BRIEFING / '+(autoTour.index+1)+' OF '+MODULES.length:autoTour.state==='done'&&!enterStarted?'WORKSPACE / AWAITING ENTRY':spoken?'VOICE / TRANSMITTING':'NEURAL / STANDBY');
  nebula.render(t,{opacity:s.warp>0?s.warp*.7:s.nebulaAlpha,speech:s.speech,spread:s.spread,warp:s.warp,interactive:app.interactive,fixed:app.fixed});gfx.render(t,s);hud.render(s.hudTime,s.hudAlpha,app.alignment);audio.humLevel(s.phase==='reactor'?smooth(.2,2,t)*(1-smooth(.2,2,app.phase==='travel'?t-phaseStart:0)):s.warp*.3);
 }
 function loop(now){if(app.fixed)return;clock=(now-start)/1000;const t=clock-phaseStart;let s;
  if(app.phase==='reactor') {s=reactorState(t);if(t>=S.reactor.sir&&!playedSir){playedSir=true;speak('sir');}if(t>=Math.max(S.reactor.travel,S.reactor.sir+audio.duration('sir')+.7)){phase('travel');}}
  else if(app.phase==='travel'){s=travelState(t);if(t>S.transition.duration){phase('nebula');}}
  else if(app.phase==='nebula'){s=nebulaState(t);if(t>=S.nebula.voice&&!playedHere){playedHere=true;speak('here');}if(playedHere&&voiceOver()){hereDone=true;processQueue();}updateTour(t);s.entry=tourEntry();}
  else if(app.phase==='entryVoice'){s=nebulaState(20);s.entry=0;if(voiceOver()){subtitle(null);spoken=null;phase('hud');send('stage-workspace');}}
  else if(app.phase==='hud'){s=hudState(t);if(t>S.hud.duration&&!requested){requested=true;phase('waiting');showWait('正在连接 DeepSeek Harness…');send('enter');}}
  else if(app.phase==='waiting'||app.phase==='handoff'){s=hudState(S.hud.duration);}
  else s=blank();
  if(spoken&&!voiceOver())s.speech=audio.level(spoken,clock-voiceStart);else if(spoken&&voiceOver()){subtitle(null);spoken=null;}
  renderState(clock,s);last=now;requestAnimationFrame(loop);
 }
 app.select=select;app.enter=enter;app.skip=skip;
 app.segments=()=>[
  {id:1,name:'反应堆启动',duration:Math.max(6.2,S.reactor.sir+audio.duration('sir')+.8),voices:[{id:'sir',at:S.reactor.sir}]},
  {id:2,name:'白光穿越与星云唤醒',duration:S.transition.duration+S.nebula.voice+audio.duration('here')+3.5,voices:[{id:'here',at:S.transition.duration+S.nebula.voice}]},
  ...MODULES.map((m,i)=>({id:i+3,name:m.name,duration:audio.duration(m.id)+2.8,voices:[{id:m.id,at:1.2}]})),
  {id:11,name:'进入工作台与战甲 HUD',duration:1.2+audio.duration('enter')+.3+S.hud.duration,voices:[{id:'enter',at:1.2}]}
 ];
 app.renderFrame=async(frame,segment=2)=>{
  app.fixed=true;audio.silent=true;audio.stop();app.interactive=false;const t=frame/60;clock=t;let s,voice=null,voiceTime=0;hideWait();$('capture-cursor').style.display='none';
  if(segment===1){s=reactorState(t);if(t>=S.reactor.sir&&t<S.reactor.sir+audio.duration('sir')){voice='sir';voiceTime=t-S.reactor.sir;}}
  else if(segment===2){if(t<S.transition.duration)s=travelState(t);else{s=nebulaState(t-S.transition.duration);if(t>=S.transition.duration+S.nebula.voice&&t<S.transition.duration+S.nebula.voice+audio.duration('here')){voice='here';voiceTime=t-S.transition.duration-S.nebula.voice;}}}
  else if(segment>=3&&segment<=10){const i=segment-3;s=nebulaState(20);s.active=t>=1.2?i:-1;if(t>=1.2&&t<1.2+audio.duration(MODULES[i].id)){voice=MODULES[i].id;voiceTime=t-1.2;}gfx.layout();const r=gfx.panels[i].rect,k=smooth(.15,.95,t),x=innerWidth*.5+(r[0]+r[2]*.55-innerWidth*.5)*k,y=innerHeight*.65+(r[1]+r[3]*.45-innerHeight*.65)*k;cursor(x,y,t);}
  else {const end=1.2+audio.duration('enter')+.3;s=t<end?nebulaState(20):hudState(t-end);if(t>=1.2&&t<end-.3){voice='enter';voiceTime=t-1.2;}if(t<end){const r=$('enter').getBoundingClientRect(),k=smooth(.1,.95,t);cursor(innerWidth*.52+(r.x+r.width*.5-innerWidth*.52)*k,innerHeight*.7+(r.y+r.height*.5-innerHeight*.7)*k,t);}}
  subtitle(voice);spoken=voice;s.speech=voice?audio.level(voice,voiceTime):0;s.fixed=true;renderState(t,s);audio.humLevel(0);return {frame,segment,time:t,voice,phase:s.phase};
 };
 function cursor(x,y,t){const e=$('capture-cursor');e.style.display='block';e.style.left=x+'px';e.style.top=y+'px';e.style.transform=`scale(${t>=1.18&&t<1.4?.82:1})`;}
 if(!capture)requestAnimationFrame(loop);else await app.renderFrame(0,1);
})();
