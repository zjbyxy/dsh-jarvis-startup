const MODULES=[
 {id:'stark',name:'史塔克工业简报',en:'STARK INDUSTRIES',tag:'PERSONAL SYSTEMS',type:'stark'},
 {id:'reactor',name:'反应堆',en:'ARC REACTOR',tag:'CONTAINMENT / STABLE',type:'reactor'},
 {id:'thermal',name:'温度遥测',en:'THERMAL TELEMETRY',tag:'COOLANT CIRCUIT / 04',type:'thermal'},
 {id:'log',name:'启动日志',en:'STARTUP LOG',tag:'SEQUENCE / VERIFIED',type:'log'},
 {id:'radar',name:'近距雷达',en:'PROXIMITY RADAR',tag:'LOCAL PERIMETER',type:'radar'},
 {id:'heading',name:'航向',en:'INERTIAL GUIDANCE',tag:'HEADING / LOCKED',type:'heading'},
 {id:'comms',name:'通信',en:'COMMUNICATIONS',tag:'VOICE CHANNEL / OPEN',type:'comms'},
 {id:'workspace',name:'工作台连接',en:'WORKSPACE LINK',tag:'DEEPSEEK HARNESS / LOCAL',type:'workspace'}
];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function seedRng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

class JarvisGraphics {
 constructor(canvas){
  this.canvas=canvas;this.gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:false});if(!this.gl)throw Error('WebGL2 unavailable');
  this.rotation=[0,0];this.velocity=[0,0];this.dragging=false;this.lastPoint=null;this.panels=[];this.active=-1;
  this.setup();this.resize();window.addEventListener('resize',()=>this.resize());
  canvas.addEventListener('pointerdown',e=>{if(!window.jarvis?.interactive)return;this.dragging=true;this.lastPoint=[e.clientX,e.clientY];this.velocity=[0,0];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!this.dragging)return;const dx=(e.clientX-this.lastPoint[0])*.004,dy=(e.clientY-this.lastPoint[1])*.004;this.rotation[0]+=dy;this.rotation[1]+=dx;this.velocity=[dy,dx];this.lastPoint=[e.clientX,e.clientY];});
  const release=()=>{this.dragging=false;};canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
 }
 program(vs,fs){const g=this.gl;const sh=(type,code)=>{const s=g.createShader(type);g.shaderSource(s,code);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s;};let p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,vs));g.attachShader(p,sh(g.FRAGMENT_SHADER,fs));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p;}
 setup(){const g=this.gl;
  this.points=this.program(`#version 300 es
  precision highp float;in vec4 aSeed;uniform vec2 uResolution;uniform float uTime,uAlpha,uSpeech,uSpread,uWarp,uDpr;uniform vec2 uRotation;out vec4 vColor;
  mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
  void main(){float lane=floor(aSeed.z*9.);float a=aSeed.x*6.283185+uTime*(.045+lane*.006);float band=(aSeed.y-.5)*.13;
   float r=.73+lane*.043+band+sin(a*3.+uTime*.22+lane)*.034;
   vec3 p=vec3(cos(a)*r,sin(a)*r*(.53+mod(lane,3.)*.12),sin(a*2.+lane)*.07+band*.4);
   p=rx(lane*.37+.22)*ry(lane*.69)*p;
   float breath=1.+sin(uTime*.9)*.025+uSpeech*(.13+.06*sin(a*2.+uTime*3.));p*=breath;
   p=rx(uRotation.x+.12*sin(uTime*.075))*ry(uRotation.y+uTime*.035)*p;
   p*=1.+uSpread*(1.7+aSeed.y*2.);p.z+=uSpread*(aSeed.z-.5)*3.;
   float perspective=3.4/(3.4-p.z);vec2 pos=p.xy*perspective*min(uResolution.x,uResolution.y)*.29;
   if(uWarp>0.){float depth=fract(aSeed.y+uTime*.27);float rad=(.02+pow(depth,4.)*3.5)*min(uResolution.x,uResolution.y);pos=vec2(cos(aSeed.x*6.283185),sin(aSeed.x*6.283185))*rad;perspective=1.+depth*2.;}
   gl_Position=vec4(pos.x/uResolution.x*2.,pos.y/uResolution.y*2.+.025,0,1);
   gl_PointSize=(.75+aSeed.w*1.35+uSpeech*.7)*uDpr*perspective;
   float lit=.14+aSeed.w*.4;vec3 col=mix(vec3(.08,.56,.77),vec3(.73,.93,1.),step(.93,aSeed.w));
   vColor=vec4(col,lit*uAlpha*(1.+uSpeech*.7));
  }`, `#version 300 es
  precision highp float;in vec4 vColor;out vec4 frag;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;frag=vec4(vColor.rgb,vColor.a*pow(1.-d,1.2));}`);
  const random=seedRng(1701),arr=new Float32Array(JARVIS_SETTINGS.particles*4);for(let i=0;i<arr.length;i++)arr[i]=random();
  this.pointVAO=g.createVertexArray();g.bindVertexArray(this.pointVAO);let b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,arr,g.STATIC_DRAW);let loc=g.getAttribLocation(this.points,'aSeed');g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,4,g.FLOAT,false,0,0);g.bindVertexArray(null);
  this.quad=this.program(`#version 300 es
  precision highp float;in vec2 aPos;uniform vec4 uRect;uniform vec2 uResolution;out vec2 uv;void main(){uv=aPos;vec2 pos=uRect.xy+aPos*uRect.zw;gl_Position=vec4(pos.x/uResolution.x*2.-1.,1.-pos.y/uResolution.y*2.,0,1);}`,`#version 300 es
  precision highp float;in vec2 uv;uniform sampler2D uTexture;uniform float uAlpha;out vec4 frag;void main(){vec4 c=texture(uTexture,uv);frag=vec4(c.rgb,c.a*uAlpha);}`);
  this.quadVAO=g.createVertexArray();g.bindVertexArray(this.quadVAO);let qb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,qb);g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),g.STATIC_DRAW);loc=g.getAttribLocation(this.quad,'aPos');g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,2,g.FLOAT,false,0,0);g.bindVertexArray(null);
  MODULES.forEach((m,i)=>{const surface=document.createElement('canvas');surface.width=660;surface.height=236;const tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);this.panels.push({surface,ctx:surface.getContext('2d'),tex,rect:[0,0,0,0],last:-1,alpha:0});});
 }
 resize(){this.w=innerWidth;this.h=innerHeight;this.dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(this.w*this.dpr);this.canvas.height=Math.round(this.h*this.dpr);this.gl.viewport(0,0,this.canvas.width,this.canvas.height);this.layout();}
 layout(phase='nebula') {this.panels.forEach((p,i)=>{const left=i<4,row=i%4;const w=this.w*(phase==='reactor'?[.215,.235,.209,.226][row]:.225),h=this.h*.132;const x=left?this.w*(phase==='reactor'?[.047,.027,.055,.036][row]:.042):this.w*(phase==='reactor'?[.737,.72,.748,.728][row]:.733);p.rect=[x,this.h*(.185+row*.157),w,h];const hit=document.querySelectorAll('.module-hit')[i];if(hit){Object.assign(hit.style,{left:x+'px',top:p.rect[1]+'px',width:w+'px',height:h+'px',opacity:p.alpha,pointerEvents:window.jarvis?.interactive&&p.alpha>.4?'auto':'none'});}});}
 paintPanel(i,t,active){let p=this.panels[i],c=p.ctx,m=MODULES[i],w=660,h=236;const cyan=active?'#b9faff':'#6cbacb',dim='#376b79';c.clearRect(0,0,w,h);
  c.beginPath();c.moveTo(1,1);c.lineTo(w-29,1);c.lineTo(w-1,29);c.lineTo(w-1,h-1);c.lineTo(20,h-1);c.lineTo(1,h-20);c.closePath();let bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,active?'#0c3446dc':'#051821bd');bg.addColorStop(1,'#03101855');c.fillStyle=bg;c.fill();c.strokeStyle=active?'#85e9fc':'#32677b';c.lineWidth=1.1;c.stroke();
  c.fillStyle=active?'#c4f7ff':'#64bed1';c.fillRect(0,0,active?210:85,2);c.fillStyle=dim;c.font='13px Consolas';c.fillText(String(i+1).padStart(2,'0')+' / '+m.tag,23,27);c.fillStyle=cyan;c.font='20px "Segoe UI"';c.fillText(m.en,23,56);
  c.font='12px "Microsoft YaHei"';c.fillStyle='#53828e';c.textAlign='right';c.fillText(m.name,w-24,28);c.textAlign='left';c.strokeStyle='#1d4553';c.beginPath();c.moveTo(22,70);c.lineTo(638,70);c.stroke();
  const line=(pts,color=cyan,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();pts.forEach((p,j)=>j?c.lineTo(...p):c.moveTo(...p));c.stroke();};
  const text=(s,x,y,size=13,color=cyan)=>{c.font=size+'px Consolas';c.fillStyle=color;c.fillText(s,x,y);};
  if(m.type==='stark') {text('S I',24,145,62,'#86c4d2');line([[162,96],[162,192]],dim);text('AUTHORIZED PERSONAL INTERFACE',184,106,13);text('J.A.R.V.I.S. / MARK VII',184,134,18);text('NEURAL LINK',184,166,12,dim);text('ESTABLISHED',391,166,12);for(let j=0;j<28;j++)c.fillRect(185+j*14,184,6,4+(j%3)*3);}
  if(m.type==='reactor'){const x=94,y=144;c.strokeStyle=dim;c.lineWidth=2;for(const r of [29,43,55]){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();}line([[94,116],[70,157],[118,157],[94,116]],cyan,2);text('CORE OUTPUT',180,105,12,dim);text('3.0',180,158,46);text('GW',280,155,16);text('CONTAINMENT   100%',370,114,14);text('FIELD         STABLE',370,143,14);text('CELL SYNC     54 / 54',370,172,14);line([[181,185],[620,185]],dim);line([[181,185],[590,185]],cyan,3);}
  if(m.type==='thermal'){text('32.4',24,137,47);text('°C / NOMINAL',25,164,13,dim);for(let j=0;j<4;j++)line([[202,96+j*30],[625,96+j*30]],'#153943');let pts=[];for(let j=0;j<110;j++)pts.push([202+j*3.84,145+Math.sin(j*.13+t*.2)*12+Math.sin(j*.6)*3]);line(pts,cyan,1.8);text('T−30',202,210,11,dim);text('NOW',594,210,11,dim);}
  if(m.type==='log'){['00.001  CORE SEED ............ ONLINE','00.850  CONTAINMENT .......... STABLE','02.100  NEURAL MESH .......... READY','03.600  INTERFACE ............ LINKED'].forEach((s,j)=>{text(s,24,100+j*30,15,j===3?cyan:'#4e8797');});}
  if(m.type==='radar'){let x=105,y=147;for(let r of [25,45,62]){c.strokeStyle=dim;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();}line([[43,y],[167,y]],dim);line([[x,85],[x,209]],dim);let a=t*.5;line([[x,y],[x+60*Math.cos(a),y+60*Math.sin(a)]],cyan,2);c.fillStyle='#a9e8f3';for(let j=0;j<3;j++){let q=j*2.2;c.beginPath();c.arc(x+Math.cos(q)*42,y+Math.sin(q)*38,2,0,Math.PI*2);c.fill();}text('SCAN RADIUS',212,108,12,dim);text('250 m',212,147,32);text('PERIMETER CLEAR',212,181,14);text('NO ACTIVE TRACKS',432,181,12,dim);}
  if(m.type==='heading'){text('037',24,143,50);text('°',117,120,20);text('TRUE NORTH',24,176,12,dim);for(let j=0;j<28;j++){const x=205+j*15;line([[x,110],[x,110+(j%4===0?30:14)]],j===13?cyan:dim);if(j%4===0)text(String(j*10).padStart(3,'0'),x-8,165,11,dim);}line([[400,88],[391,76],[409,76],[400,88]],cyan);text('PITCH  +00.0°       ROLL  +00.0°',205,204,14);}
  if(m.type==='comms'){let pts=[];for(let j=0;j<160;j++){let v=Math.sin(j*.4+t*2)*Math.sin(j*.069-t*.8)*(active?42:15);pts.push([25+j*3.8,133+v]);}line(pts,cyan,1.5);text('J.A.R.V.I.S.',25,202,14);text(active?'TRANSMITTING':'LISTENING / STANDBY',369,202,13,active?cyan:dim);}
  if(m.type==='workspace'){text('DEEPSEEK HARNESS',25,134,24);text('LOCAL CLIENT',25,158,12,dim);text('CONVERSATIONS   NATIVE',270,108,14);text('INPUT CONTROL   NATIVE',270,140,14);text(window.jarvis?.workspaceReady?'CONNECTION      READY':'CONNECTION      STANDBY',270,172,14);line([[25,209],[632,209]],dim);c.fillStyle=cyan;c.fillRect(25,208,active?605:370,2);}
  const touring=window.jarvis?.tour?.state==='running';text(active?'●  '+(touring?'AUTO BRIEFING':'VOICE BRIEFING'):(window.jarvis?.tour?.state==='done'?'/  REPLAY BRIEFING':'/  AUTO SEQUENCE'),23,225,10,active?cyan:'#356574');text('SI–'+(701+i),570,225,10,dim);
  const g=this.gl;g.bindTexture(g.TEXTURE_2D,p.tex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,p.surface);
 }
 render(t,state,dt=1/60){const g=this.gl;g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);
  if(!this.dragging&&!state.fixed){this.rotation[0]+=this.velocity[0]*Math.min(dt*60,2);this.rotation[1]+=this.velocity[1]*Math.min(dt*60,2);this.velocity[0]*=Math.pow(.94,dt*60);this.velocity[1]*=Math.pow(.94,dt*60);}
  const uniform=(p,n)=>g.getUniformLocation(p,n);
  if(!this.externalNebula&&(state.nebulaAlpha>0||state.warp>0)){g.useProgram(this.points);g.bindVertexArray(this.pointVAO);g.blendFunc(g.SRC_ALPHA,g.ONE);g.uniform2f(uniform(this.points,'uResolution'),this.w,this.h);g.uniform1f(uniform(this.points,'uTime'),t);g.uniform1f(uniform(this.points,'uAlpha'),state.warp>0?state.warp*.6:state.nebulaAlpha);g.uniform1f(uniform(this.points,'uSpeech'),state.speech||0);g.uniform1f(uniform(this.points,'uSpread'),state.spread||0);g.uniform1f(uniform(this.points,'uWarp'),state.warp||0);g.uniform1f(uniform(this.points,'uDpr'),this.dpr);g.uniform2f(uniform(this.points,'uRotation'),...this.rotation);g.drawArrays(g.POINTS,0,state.warp>0?1800:JARVIS_SETTINGS.particles);}
  this.layout(state.phase);g.useProgram(this.quad);g.bindVertexArray(this.quadVAO);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.uniform2f(uniform(this.quad,'uResolution'),this.w,this.h);g.uniform1i(uniform(this.quad,'uTexture'),0);
  this.panels.forEach((p,i)=>{p.alpha=state.panelAlpha?.[i]||0;if(p.alpha<.001)return;const frame=Math.floor(t*15),selected=state.active===i;if(frame!==p.last||p.selected!==selected){this.paintPanel(i,t,selected);p.last=frame;p.selected=selected;}g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,p.tex);g.uniform4f(uniform(this.quad,'uRect'),...p.rect);g.uniform1f(uniform(this.quad,'uAlpha'),p.alpha);g.drawArrays(g.TRIANGLES,0,6);});g.bindVertexArray(null);
 }
}

class HelmetHUD {
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.logo=[];this.image=new Image();this.image.src='harness-logo.png';this.image.onload=()=>this.sampleLogo();}
 sampleLogo(){const c=document.createElement('canvas');c.width=c.height=120;const x=c.getContext('2d');x.drawImage(this.image,0,0,120,120);const d=x.getImageData(0,0,120,120).data;for(let y=2;y<118;y+=2)for(let px=2;px<118;px+=2){let i=(y*120+px)*4;if(d[i+3]>120&&d[i]<160&&d[i+1]<160&&d[i+2]<180)this.logo.push([(px-60)/60,(y-60)/60]);}}
 render(t,alpha,alignment=null){const d=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;if(this.canvas.width!==w*d){this.canvas.width=w*d;this.canvas.height=h*d;}const c=this.ctx;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);if(alpha<=0)return;c.globalAlpha=alpha;c.strokeStyle='#4ca3b366';c.fillStyle='#7ac7d6';c.lineWidth=1;
  const ln=(pts)=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();};
  c.font=`${Math.max(9,w*.006)}px Consolas`;c.textAlign='left';
  // Stable camera; instrument scanning is confined to the left console.
  const sx=w*.132,sy=h*.63,scan=h*.49+(t*.09% .29)*h;const grad=c.createLinearGradient(0,scan-30,0,scan+10);grad.addColorStop(0,'#73e2ff00');grad.addColorStop(.9,'#73e2ff25');grad.addColorStop(1,'#73e2ff00');c.fillStyle=grad;c.fillRect(w*.09,scan-30,w*.12,40);c.fillStyle='#77c7d6';c.fillText('ARMOR INTEGRITY',w*.074,h*.36);c.fillText('MARK VII / SCANNING',w*.074,h*.82);
  for(let i=0;i<4;i++){let y=h*(.19+i*.048);c.fillText(['CORE SYNC','NEURAL LINK','OPTICS','FLIGHT CTRL'][i],w*.076,y);ln([[w*.15,y-4],[w*.205,y-4]]);c.fillRect(w*.15,y-6,w*.052,3);}
  c.textAlign='right';c.fillText('SYSTEM TRANSFER / DEEPSEEK HARNESS',w*.936,h*.18);for(let i=0;i<4;i++){let y=h*(.27+i*.13);c.fillText(['PRIMARY SYSTEMS','CONTROL AUTHORITY','WORKSPACE LINK','NATIVE INTERFACE'][i],w*.935,y);c.fillText(['ONLINE','TRANSFERRING','LOCAL / SECURE','READY'][i],w*.935,y+22);for(let j=0;j<32;j++){c.fillStyle=j>27?'#285460':'#71c4d2';c.fillRect(w*(.79+j*.048/10),y+35,2,h*.022*(.5+.5*Math.sin(j*.7+i)));}}
  c.fillStyle='#82d9e6';c.textAlign='center';c.fillText('037  ·  045  ·  060  ·  N  ·  090  ·  105  ·  120',w*.5,h*.14);ln([[w*.35,h*.16],[w*.65,h*.16]]);
  for(const sign of [-1,1]){ln([[w*.5+sign*w*.035,h*.5-h*.018],[w*.5+sign*w*.047,h*.5-h*.018],[w*.5+sign*w*.047,h*.5+h*.018],[w*.5+sign*w*.035,h*.5+h*.018]]);}
  const a=smooth(4.25,6.55,t),target=alignment||{x:w*.5,y:h*.49,size:34};let x=w*.5+(target.x-w*.5)*a,y=h*.49+(target.y-h*.49)*a,r=Math.min(w,h)*.075+(target.size/2-Math.min(w,h)*.075)*a;
  c.fillStyle='#b3f4ff';this.logo.forEach((p,i)=>{let jitter=(1-smooth(.8,3,t))*Math.sin(i*12.3+t)*14;c.globalAlpha=alpha*(.48+.45*Math.sin(i*17.1)**2);c.fillRect(x+p[0]*r+jitter,y+p[1]*r+jitter,1.5,1.5);});c.globalAlpha=alpha*(1-a);c.font=`${w*.006}px Consolas`;c.fillStyle='#76aebc';c.fillText('DEEPSEEK HARNESS / CONTROL LINK',w*.5,h*.64);c.globalAlpha=1;
 }
}
