import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {makeNebula} from './shape-generator.js';
const rng=()=>{let s=1701;return()=>{s=(Math.imul(s,1664525)+1013904223)|0;return(s>>>0)/4294967296;};};
export class NebulaRenderer {
 constructor(canvas,{eventTarget=canvas,count=42000}={}){
  this.canvas=canvas;this.count=count;this.renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});this.renderer.setClearColor(0x000000,0);this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.scene=new THREE.Scene();
  this.camera=new THREE.PerspectiveCamera(39,1,.1,80);this.camera.position.set(0,0,4.7);
  this.controls=new OrbitControls(this.camera,eventTarget);this.controls.enableDamping=true;this.controls.dampingFactor=.055;this.controls.enablePan=false;this.controls.minDistance=2.6;this.controls.maxDistance=9;this.controls.rotateSpeed=.48;this.controls.zoomSpeed=.65;this.controls.target.set(0,0,0);this.controls.update();
  this.uniforms={uTime:{value:0},uPaths:{value:null},uRows:{value:1},uWidth:{value:1024},uOpacity:{value:1},uSpeech:{value:0},uSpread:{value:0},uThickness:{value:.04},uKind:{value:0},uPixelRatio:{value:this.renderer.getPixelRatio()},uSpeed:{value:1},uWarp:{value:0}};
  this.material=new THREE.ShaderMaterial({uniforms:this.uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`
   attribute vec4 aSeed;uniform sampler2D uPaths;uniform float uTime,uRows,uWidth,uOpacity,uSpeech,uSpread,uThickness,uKind,uPixelRatio,uSpeed,uWarp;varying vec4 vColor;
   vec3 onPath(float t,float row){float index=fract(t)*uWidth;float a=(floor(index)+.5)/uWidth,b=(mod(floor(index)+1.,uWidth)+.5)/uWidth;return mix(texture2D(uPaths,vec2(a,(row+.5)/uRows)).xyz,texture2D(uPaths,vec2(b,(row+.5)/uRows)).xyz,fract(index));}
   void main(){float row=floor(aSeed.y*uRows),phase=fract(aSeed.x+uTime*(.014+.006*mod(row,3.))*uSpeed);vec3 p=onPath(phase,row),next=onPath(phase+.002,row);vec3 tangent=normalize(next-p+vec3(.00001));vec3 n=normalize(cross(tangent,vec3(.03,.01,1.)));float radial=(aSeed.z-.5)*.085;
    p+=n*radial;p.z+=(aSeed.w-.5)*uThickness*2.+sin(phase*6.283185+uTime*.4+row)*uThickness*.08;
    float breath=1.+sin(uTime*.75)*.025+uSpeech*(.15+.07*sin(phase*12.566+uTime*2.));p*=breath;p*=1.+uSpread*(1.2+aSeed.z*2.);p.z+=uSpread*(aSeed.y-.5)*3.;
    if(uWarp>0.){float z=fract(aSeed.y+uTime*.35);float angle=aSeed.x*6.283185;p=vec3(cos(angle),sin(angle),0.)*(.03+pow(z,3.)*9.);p.z=z*2.-1.;}
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float bright=step(.977,aSeed.w);gl_PointSize=clamp((1.02+aSeed.z*.92+bright*1.1+uSpeech*.5)*uPixelRatio*4.1/-mv.z,1.,8.);
    vec3 cyan=mix(vec3(.11,.5,.75),vec3(.29,.86,1.),aSeed.z);vColor=vec4(mix(cyan,vec3(.85,.97,1.),bright),(.43+aSeed.z*.45+bright*.3)*uOpacity*(1.+uSpeech*.6));
   }`,fragmentShader:`varying vec4 vColor;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=pow(1.-d,1.35);gl_FragColor=vec4(vColor.rgb,vColor.a*a);}`});
  const random=rng(),geometry=new THREE.BufferGeometry(),seeds=new Float32Array(count*4);for(let i=0;i<seeds.length;i++)seeds[i]=random();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,4));this.particles=new THREE.Points(geometry,this.material);this.particles.frustumCulled=false;this.scene.add(this.particles);
  const starGeo=new THREE.BufferGeometry(),stars=new Float32Array(520*3);for(let i=0;i<520;i++){stars[i*3]=(random()-.5)*24;stars[i*3+1]=(random()-.5)*16;stars[i*3+2]=-3-random()*14;}starGeo.setAttribute('position',new THREE.BufferAttribute(stars,3));this.starMaterial=new THREE.PointsMaterial({color:0x3b6b86,size:.012,transparent:true,opacity:.4,depthWrite:false});this.stars=new THREE.Points(starGeo,this.starMaterial);this.scene.add(this.stars);
  this.setShape(makeNebula());this.resize();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);
 }
 setShape(shape){this.shape=shape;const width=shape.paths[0].length/3,rows=shape.paths.length,data=new Float32Array(width*rows*4);shape.paths.forEach((p,row)=>{for(let i=0;i<width;i++){for(let k=0;k<3;k++)data[(row*width+i)*4+k]=p[i*3+k];data[(row*width+i)*4+3]=1;}});const texture=new THREE.DataTexture(data,width,rows,THREE.RGBAFormat,THREE.FloatType);texture.needsUpdate=true;texture.magFilter=texture.minFilter=THREE.NearestFilter;this.uniforms.uPaths.value?.dispose();this.uniforms.uPaths.value=texture;this.uniforms.uRows.value=rows;this.uniforms.uWidth.value=width;this.uniforms.uThickness.value=shape.thickness;this.uniforms.uKind.value=shape.kind==='contour'?1:0;}
 resize(){const r=this.canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 reset(){this.camera.position.set(0,0,4.7);this.controls.target.set(0,0,0);this.controls.update();}
 render(time,{opacity=1,speech=0,spread=0,warp=0,interactive=true,autoRotate=true,fixed=false}={}){this.uniforms.uTime.value=time;this.uniforms.uOpacity.value=opacity;this.uniforms.uSpeech.value=speech;this.uniforms.uSpread.value=spread;this.uniforms.uWarp.value=warp;this.starMaterial.opacity=opacity*.36;this.controls.enabled=interactive;if(!fixed)this.controls.update();this.particles.rotation.y=autoRotate?time*.024:0;this.particles.rotation.z=autoRotate?Math.sin(time*.07)*.025:0;this.renderer.render(this.scene,this.camera);}
 dispose(){this.resizeObserver.disconnect();this.controls.dispose();this.uniforms.uPaths.value.dispose();this.material.dispose();this.particles.geometry.dispose();this.stars.geometry.dispose();this.starMaterial.dispose();this.renderer.dispose();}
}
