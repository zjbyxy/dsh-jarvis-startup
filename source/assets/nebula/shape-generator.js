// Pure geometry. No Three.js or DOM scene dependencies.
// A shape is an array of closed, equally sampled Float32Array xyz paths.
export function resample(points,count=1024){
 const lengths=[0];for(let i=1;i<=points.length;i++){const a=points[i-1],b=points[i%points.length];lengths.push(lengths[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1],(b[2]||0)-(a[2]||0)));}
 const total=lengths.at(-1),out=new Float32Array(count*3);let j=0;
 for(let i=0;i<count;i++){const d=i/count*total;while(j<points.length-1&&lengths[j+1]<d)j++;const f=(d-lengths[j])/(lengths[j+1]-lengths[j]||1),a=points[j],b=points[(j+1)%points.length];for(let k=0;k<3;k++)out[i*3+k]=(a[k]||0)+((b[k]||0)-(a[k]||0))*f;}return out;
}
export function makeNebula(){
 const paths=[];for(let lane=0;lane<12;lane++){let pts=[];const tilt=.2+lane*.39,yaw=lane*.71;
  for(let j=0;j<360;j++){const a=j/360*Math.PI*2,r=1.02+.12*Math.sin(lane*.9)+.035*Math.sin(a*3+lane),x=Math.cos(a)*r,y=Math.sin(a)*r*(.65+(lane%3)*.12),z=Math.sin(a*2+lane)*.04;const yy=y*Math.cos(tilt)-z*Math.sin(tilt),zz=y*Math.sin(tilt)+z*Math.cos(tilt);pts.push([x*Math.cos(yaw)+zz*Math.sin(yaw),yy,-x*Math.sin(yaw)+zz*Math.cos(yaw)]);}paths.push(resample(pts));
 }return {name:'J.A.R.V.I.S.',kind:'nebula',paths,thickness:.038};
}
export function makeTriangle(){const paths=[];for(const radius of [1.1,.86,.4]){let p=[];for(let i=0;i<3;i++){const a=Math.PI/2+i*Math.PI*2/3;p.push([Math.cos(a)*radius,Math.sin(a)*radius,0]);}paths.push(resample(p));}return {name:'ARC CORE',kind:'contour',paths,thickness:.3};}

// Trace every visible silhouette rather than raster scattering: closed loops
// are retained, so particles travel along a contour instead of jumping pixels.
function trace(mask,w,h){
 const edges=new Map(),key=(x,y)=>y*(w+1)+x;
 const add=(x,y,xx,yy)=>{const a=key(x,y);if(!edges.has(a))edges.set(a,[]);edges.get(a).push(key(xx,yy));};
 const at=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&mask[y*w+x];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(at(x,y)){
  if(!at(x,y-1))add(x,y,x+1,y);if(!at(x+1,y))add(x+1,y,x+1,y+1);if(!at(x,y+1))add(x+1,y+1,x,y+1);if(!at(x-1,y))add(x,y+1,x,y);
 }
 const paths=[];while(edges.size){let first=edges.keys().next().value,node=first,p=[],guard=0;do{p.push([node%(w+1),Math.floor(node/(w+1))]);const a=edges.get(node);if(!a)break;const next=a.pop();if(!a.length)edges.delete(node);node=next;}while(node!==first&&guard++<w*h*4);if(p.length>35)paths.push(p);}
 return paths.sort((a,b)=>b.length-a.length).slice(0,16);
}
export function shapeFromImageData(image,{name='CUSTOM CONTOUR'}={}){
 const {width:w,height:h,data:d}=image;const outer=new Uint8Array(w*h),bright=new Uint8Array(w*h);let transparent=0;for(let i=3;i<d.length;i+=4)if(d[i]<50)transparent++;
 const alphaMode=transparent>w*h*.02;let corners=[0,w-1,(h-1)*w,w*h-1],bg=corners.reduce((s,i)=>s+(d[i*4]+d[i*4+1]+d[i*4+2])/3,0)/4;
 for(let i=0;i<w*h;i++){const a=d[i*4+3],l=(d[i*4]+d[i*4+1]+d[i*4+2])/3;outer[i]=a>70&&(alphaMode||Math.abs(l-bg)>55)?1:0;bright[i]=outer[i]&&Math.min(d[i*4],d[i*4+1],d[i*4+2])>210?1:0;}
 let loops=trace(outer,w,h);if(alphaMode)loops.push(...trace(bright,w,h).filter(p=>p.length<loops[0]?.length*.85));
 if(!loops.length)throw new Error('没有检测到清晰轮廓，请使用透明背景或明暗对比明显的图标。');
 const all=loops.flat(),minX=Math.min(...all.map(p=>p[0])),maxX=Math.max(...all.map(p=>p[0])),minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1]));const scale=2.2/Math.max(maxX-minX,maxY-minY);
 return {name,kind:'contour',thickness:.32,paths:loops.slice(0,12).map(p=>resample(p.map(([x,y])=>[(x-(minX+maxX)/2)*scale,((minY+maxY)/2-y)*scale,0])))};
}
export async function shapeFromURL(url,name){
 const img=new Image();img.src=url;await img.decode();const scale=256/Math.max(img.width,img.height),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);return shapeFromImageData(ctx.getImageData(0,0,c.width,c.height),{name});
}
