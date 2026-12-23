/* Original simulation viewer and surface shared with permission.
   Only xyz, faces, and vr from the approved example are included. */
(async () => {
'use strict';
const figure=document.querySelector('[data-cme-explorer]');
if(!figure)return;
const $=id=>figure.querySelector('#'+id);
try {
const response=await fetch(figure.dataset.meshUrl);
if(!response.ok)throw new Error('Surface unavailable');
const D=await response.json();
function buffer(s){let b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<a.length;i++)a[i]=b.charCodeAt(i);return a.buffer}
function surface(){
const c=$('mesh'),ctx=c.getContext('2d'),w=c.width,h=c.height,verts=new Float32Array(buffer(D.xyz)),idx=new Uint16Array(buffer(D.faces)),vr=new Float32Array(buffer(D.vr)),num=vr.length;
let normal=new Float32Array(verts.length),xyz=new Float32Array(verts.length),colors=new Float32Array(verts.length),depth=new Float32Array(w*h);
for(let i=0;i<idx.length;i+=3){
 const a=3*idx[i],b=3*idx[i+1],d=3*idx[i+2],u=verts[b]-verts[a],v=verts[b+1]-verts[a+1],s=verts[b+2]-verts[a+2],x=verts[d]-verts[a],y=verts[d+1]-verts[a+1],z=verts[d+2]-verts[a+2];
 for(const j of [a,b,d]){normal[j]+=s*y-v*z;normal[j+1]+=u*z-s*x;normal[j+2]+=v*x-u*y}
}
for(let i=0;i<normal.length;i+=3){let f=Math.hypot(normal[i],normal[i+1],normal[i+2])||1;for(let j=0;j<3;j++)normal[i+j]/=f}
const px=ctx.createImageData(w,h),B=px.data;
function render(){
 const angle=Number($('spin').value),a=angle*Math.PI/180,co=Math.cos(a),si=Math.sin(a),cb=Math.cos(.19),sb=Math.sin(.19);
 $('deg').textContent=angle+'°';
 const scale=60;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<num;i++){
 const j=i*3,x=verts[j],y=verts[j+1],z=verts[j+2],f=co*x+si*y;
 const X=(co*y-si*x)*scale,Y=(sb*f-cb*z)*scale;
 xyz[j]=X;xyz[j+1]=Y;xyz[j+2]=(cb*f+sb*z)*scale;
 minX=Math.min(minX,X,-scale);maxX=Math.max(maxX,X,scale);minY=Math.min(minY,Y,-scale);maxY=Math.max(maxY,Y,scale);
 let l=normal[j],m=normal[j+1],n=normal[j+2],p=l*co+m*si,nx=co*m-si*l,ny=cb*n-sb*p,nz=cb*p+sb*n;
 const shade=.48+.55*Math.max(0,ny*.66-nx*.47+nz*.58),edge=42*Math.pow(1-Math.abs(nz),3);
 let t=Math.min(1,Math.max(0,(vr[i]+50)/200)),s=Math.min(t*2,1),t2=Math.max(0,t*2-1);
 colors[j]=(31+9*s+215*t2)*shade+edge;colors[j+1]=(75+116*s+37*t2)*shade+edge;colors[j+2]=(157+22*s-24*t2)*shade+edge;
 }
 const ox=(w-minX-maxX)/2,oy=(h-minY-maxY)/2;
 for(let i=0;i<xyz.length;i+=3){xyz[i]+=ox;xyz[i+1]+=oy}
 depth.fill(-Infinity);B.fill(0);
 for(let i=0;i<idx.length;i+=3){
 const A=idx[i]*3,H=idx[i+1]*3,C=idx[i+2]*3,x1=xyz[A],y1=xyz[A+1],x2=xyz[H],y2=xyz[H+1],x3=xyz[C],y3=xyz[C+1];
 const det=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);if(Math.abs(det)<.00001)continue;
 const xmin=Math.max(0,Math.ceil(Math.min(x1,x2,x3))),xmax=Math.min(w-1,Math.floor(Math.max(x1,x2,x3))),ymin=Math.max(0,Math.ceil(Math.min(y1,y2,y3))),ymax=Math.min(h-1,Math.floor(Math.max(y1,y2,y3)));
 for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
 const u=((y2-y3)*(x-x3)+(x3-x2)*(y-y3))/det,v=((y3-y1)*(x-x3)+(x1-x3)*(y-y3))/det,t=1-u-v;if(u<-.00001||v<-.00001||t<-.00001)continue;
 let k=y*w+x,z=u*xyz[A+2]+v*xyz[H+2]+t*xyz[C+2];if(z<=depth[k])continue;
 depth[k]=z;k*=4;for(let j=0;j<3;j++)B[k+j]=u*colors[A+j]+v*colors[H+j]+t*colors[C+j];B[k+3]=255;
 }}
 for(let y=Math.floor(oy-scale);y<=oy+scale;y++)for(let x=Math.floor(ox-scale);x<=ox+scale;x++){
 let dx=(x-ox)/scale,dy=(y-oy)/scale,q=1-dx*dx-dy*dy;if(q<0)continue;
 let z=Math.sqrt(q),k=y*w+x;if(depth[k]>z*scale)continue;
 let b=.54*z-.18*dx-.24*dy;B[k*4]=255;B[k*4+1]=147+b*106;B[k*4+2]=53+119*b;B[k*4+3]=255;
 }
 ctx.putImageData(px,0,0);ctx.globalCompositeOperation='destination-over';
 ctx.lineWidth=1;ctx.strokeStyle='#6abdc050';ctx.setLineDash([5,7]);
 for(const R of [2,3.7,6,9]){ctx.beginPath();ctx.arc(ox,oy,scale*R,0,Math.PI*2);ctx.stroke()}
 ctx.setLineDash([]);ctx.globalCompositeOperation='source-over';ctx.strokeStyle='#bfdfeb';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(42,h-48);ctx.lineTo(42,h-39);ctx.lineTo(42+scale*2,h-39);ctx.lineTo(42+scale*2,h-48);ctx.stroke();ctx.fillStyle='#b5d5db';ctx.font='21px monospace';ctx.fillText('2 R☉',74,h-55)
}
const slider=$('spin'),play=figure.querySelector('.cme-play');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!motion.matches,visible=false,raf=0,renderRaf=0,last=0,angle=Number(slider.value);
function sync(){play.textContent=playing?'Pause rotation':'Play rotation';play.setAttribute('aria-pressed',String(playing));}
function stop(){playing=false;last=0;cancelAnimationFrame(raf);raf=0;sync();}
function update(){cancelAnimationFrame(renderRaf);renderRaf=requestAnimationFrame(render);}
function animate(time){
 raf=0;
 if(!playing||!visible||document.hidden){last=0;return;}
 if(!last)last=time;
 const elapsed=time-last;
 // Render at most 20 frames per second; keep the original depth-buffer renderer.
 if(elapsed>=50){angle+=Math.min(elapsed,100)*.008;if(angle>180)angle-=360;slider.value=Math.round(angle);render();last=time;}
 raf=requestAnimationFrame(animate);
}
function start(){if(playing&&visible&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(animate);}}
let drag=null;
c.onpointerdown=e=>{stop();drag=[e.clientX,Number(slider.value)];c.setPointerCapture(e.pointerId)};
c.onpointermove=e=>{if(!drag)return;slider.value=Math.round((drag[1]+(e.clientX-drag[0])*300/c.clientWidth+540)%360-180);angle=Number(slider.value);update()};
c.onlostpointercapture=()=>drag=null;c.onpointercancel=()=>drag=null;
slider.oninput=()=>{stop();angle=Number(slider.value);update()};
play.onclick=()=>{if(playing)stop();else{playing=true;angle=Number(slider.value);sync();start();}};
motion.addEventListener('change',()=>{if(motion.matches)stop();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;}else start();});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)start();else{cancelAnimationFrame(raf);raf=0;last=0;}}).observe(c);
sync();render();

}
surface();
} catch(error) { figure.querySelector('.cme-status').hidden=false; }
})();
