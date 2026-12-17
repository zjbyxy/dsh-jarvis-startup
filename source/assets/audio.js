/* Offline audio. RMS envelopes are extracted from the very same files for
   deterministic 60 Hz exports and for matching realtime particle articulation. */
class JarvisAudio {
 constructor(){this.ctx=null;this.data={};this.voices=[];this.current=null;this.muted=false;this.start=0;this.gain=null;this.activeId=null;this.silent=false;}
 async init(){
  this.ctx=new AudioContext();this.gain=this.ctx.createGain();this.gain.gain.value=JARVIS_SETTINGS.volume;this.gain.connect(this.ctx.destination);
  this.voices=await(await fetch('voices.json')).json();
  await Promise.all(this.voices.map(async v=>{try{const r=await fetch('audio/'+v.id+'.wav');if(!r.ok)throw Error(v.id);const b=await this.ctx.decodeAudioData(await r.arrayBuffer());
   const ch=b.getChannelData(0),envelope=[];for(let f=0;f<Math.ceil(b.duration*60);f++){let sum=0,n=0;for(let j=Math.floor(f*b.sampleRate/60);j<Math.min(ch.length,(f+1)*b.sampleRate/60);j++){sum+=ch[j]*ch[j];n++;}envelope.push(Math.sqrt(sum/Math.max(n,1)));}this.data[v.id]={buffer:b,duration:b.duration,envelope};
  }catch(e){console.warn('Audio unavailable:',v.id);this.data[v.id]={duration:Math.max(1,v.en.split(' ').length*.37),envelope:[]};}}));
  this.makeHum();return this;
 }
 makeHum(){this.hum=this.ctx.createGain();this.hum.gain.value=0;this.hum.connect(this.gain);for(const f of [48,72,121]){const o=this.ctx.createOscillator();o.type='sine';o.frequency.value=f;o.connect(this.hum);o.start();}}
 humLevel(v){if(this.hum)this.hum.gain.setTargetAtTime(v*JARVIS_SETTINGS.humGain,this.ctx.currentTime,.1);}
 duration(id){return this.data[id]?.duration||1;}
 voice(id){return this.voices.find(v=>v.id===id)||{en:'',zh:''};}
 level(id,t){const e=this.data[id]?.envelope||[];return e.length?Math.min(1,(e[Math.min(e.length-1,Math.max(0,Math.floor(t*60)))]||0)*7):0;}
 async play(id){
  this.stop();if(!this.ctx)return;await this.ctx.resume();const d=this.data[id];this.activeId=id;
  if(d?.buffer&&!this.silent){const src=this.ctx.createBufferSource();src.buffer=d.buffer;src.connect(this.gain);src.start();this.current=src;this.start=this.ctx.currentTime;}
 }
 stop(){if(this.current){try{this.current.stop();}catch{}this.current=null;}this.activeId=null;}
 toggle(){this.muted=!this.muted;if(this.gain)this.gain.gain.setTargetAtTime(this.muted?0:JARVIS_SETTINGS.volume,this.ctx.currentTime,.03);return this.muted;}
}
