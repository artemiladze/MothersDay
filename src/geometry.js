// Procedural surfaces feed a fixed terminal cell buffer, never point sprites.
const PI=Math.PI,TAU=PI*2;
export const palette={ivory:[239,224,199],pink:[223,151,169],rose:[169,50,76],leaf:[42,132,67],gold:[179,154,77],paper:[106,103,91]};
export const smooth=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const length=Math.hypot(...a)||1;return a.map(x=>x/length);};
function rotate(p,rx=0,ry=0,rz=0){let[x,y,z]=p;[y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];[x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];return[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz),z];}

export function createBouquet(){
 const data=[],groups=[];
 // Samples: open.xyz, closed.xyz, normal.xyz, color.rgb. Groups share clocks.
 function surface(fn,color,options={}){
  const {nu=42,nv=15,kind='leaf',anchor=[0,-4.5,0],grow=1,duration=1.2,bloom=0,bloomDuration=1}=options;
  const start=data.length/12;
  for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
   const u=(i+.025)/(nu+.05),v=(j+.025)/(nv+.05),p=fn(u,v,1),q=fn(u,v,0);
   const du=sub(fn(Math.min(.9999,u+.001),v,1),fn(Math.max(.0001,u-.001),v,1));
   const dv=sub(fn(u,Math.min(.9999,v+.001),1),fn(u,Math.max(.0001,v-.001),1));
   data.push(...p,...q,...norm(cross(du,dv)),...color(u,v));
  }
  groups.push({start,count:data.length/12-start,kind,anchor,grow,duration,bloom,bloomDuration});
 }
 function tube(path,radius,color,options={}){
  surface((u,v,opened)=>{
   const p=path(u,opened),d=norm(sub(path(Math.min(1,u+.002),opened),path(Math.max(0,u-.002),opened)));
   const a=norm(cross(d,Math.abs(d[2])<.9?[0,0,1]:[0,1,0])),b=cross(d,a);
   return p.map((x,i)=>x+radius*(a[i]*Math.cos(v*TAU)+b[i]*Math.sin(v*TAU)));
  },()=>color,{nu:54,nv:5,...options});
 }
 const flowers=[
  [-2.35,1.65,-.35,.75,0,4.0],[-1.05,2.65,-.6,.72,1,4.5],[.42,2.9,-.6,.76,0,4.9],[1.85,2.22,-.45,.76,2,5.3],
  [-2.72,.28,.1,.78,2,6.1],[-1.38,.87,.7,.81,1,6.5],[.05,1.18,.8,.84,2,6.9],[1.5,.65,.75,.8,0,7.3],[2.72,.55,.05,.72,1,7.7],
  [-.87,-.48,1.05,.85,0,8.2],[.87,-.65,1.2,.83,1,8.6]
 ].map(([x,y,z,s,c,bloom],i)=>({p:[x,y,z],s,c,bloom,
  openness:[1,.94,.9,1,.89,1.06,.93,1,.91,1.08,1.02][i],
  r:[-.24+(i%3)*.20,(i%4-1.5)*.17,(i%5-2)*.12]}));
 flowers.forEach(({p,s,c,bloom,r,openness},f)=>{
  const tr=q=>add(p,rotate(q.map(x=>x*s),...r));
  const base=[(f-5)*.045,-4.5,-.15];
  tube(t=>mix(base,p,t),.047,palette.leaf,{kind:'stem',grow:f*.025,duration:2.15,anchor:base,nu:85});
  const timing={anchor:p,grow:1.7+f*.04,duration:.55,bloom,bloomDuration:2.8};
  const baseColor=[palette.ivory,palette.pink,palette.rose][c];
  // A continuous rolled heart remains visible between the innermost petals.
  surface((u,v,opened)=>{
   const a=u*TAU*2.45+f*.73,spread=opened?openness:.12,rad=(.018+.31*u)*spread;
   const width=(v-.5)*(.045+.11*u)*spread;
   return tr([Math.cos(a)*rad-Math.sin(a)*width,Math.sin(a)*rad+Math.cos(a)*width,.97-.11*u+.035*Math.sin(u*TAU*2.45)]);
  },(u,v)=>mix(baseColor,c===2?[72,12,29]:[105,57,64],.2+.35*v),{...timing,kind:'petalInner',bloom:bloom,bloomDuration:1.45,nu:100,nv:5});
  tube((u,opened)=>{
   const a=u*TAU*2.45+f*.73,rad=(.025+.29*u)*(opened?openness:.12);
   return tr([Math.cos(a)*rad,Math.sin(a)*rad,1.035-.1*u]);
  },.009,c===2?[82,16,35]:[108,64,70],{...timing,kind:'petalRim',bloom:bloom+.08,bloomDuration:1.5,nu:90,nv:3});
  // Overlapping cupped petals use staggered angles and unequal tips. The
  // outer contour is lobed, while the rolled heart remains in front.
  for(let ring=0;ring<4;ring++)for(let k=0;k<3+ring*2;k++){
   const n=3+ring*2,serial=ring*11+k;
   const angle=(k+.38*ring)*TAU/n+ring*.4+.09*Math.sin(serial*1.7+f);
   const inner=ring/3,rad=.045+ring*.20+.035*Math.sin(serial*1.3+f);
   const width=(.27+ring*.07)*(1+.12*Math.sin(serial*1.97+f));
   const length=(.35+.055*ring)*(1+(ring>=2?.36:.16)*Math.sin(serial*2.31+f));
   const point=(u,v,opened)=>{
    const spread=opened?openness:.14,a=angle+u*(.3-ring*.025)+(v-.5)*.16;
    const rr=(rad+u*length)*spread;
    const w=width*Math.sin(PI*u)**.64*(v*2-1)*spread;
    const lip=ring>1?Math.max(0,u-.67)**2*(.9+ring*.22):0;
    const curl=.22*Math.sin(PI*u)+.15*u*u*inner-.13*Math.abs(v-.5)-lip;
    return tr([Math.cos(a)*rr-Math.sin(a)*w,Math.sin(a)*rr+Math.cos(a)*w,.88-ring*.135+curl]);
   };
   const petalBloom=bloom+.2+ring*.16+k*.015;
   surface(point,(u,v)=>{
    const edge=Math.abs(v-.5)*.24+(1-u)*.18+ring*.025;
    return mix(baseColor,c===2?[70,16,34]:[125,77,82],Math.min(.52,edge));
   },{...timing,bloom:petalBloom,kind:ring===0?'petalInner':ring===3?'petalOuter':'petalMiddle',nu:28,nv:13});
   tube((v,opened)=>add(point(.96,v,opened),[0,0,.045]),.014,c===2?[214,104,121]:[119,77,78],
    {...timing,bloom:petalBloom+.08,kind:'petalRim',nu:20,nv:3});
  }
 });
 tube(u=>[0,-4.5+u*1.6,.25],.22,palette.leaf,{kind:'stem',anchor:[0,-4.5,.25],grow:0,duration:1.25,nu:65,nv:10});
 const leaves=[[-2,-.8,.1,-3.8,-1.3,.3],[2,-.8,.1,3.8,-1.35,.3]];
 // Short alternating leaves along the stems produce the reference's compact
 // green fan instead of a second bouquet of very long grass-like blades.
 flowers.forEach(({p},f)=>{
  for(let j=0;j<3;j++){
   const a=mix([0,-4.5,-.2],p,.43+j*.15),side=(f+j)%2?1:-1;
   const b=add(a,[side*(.78+.16*(f%3)),.6+.13*j,.16]);
   leaves.push([...a,...b]);
  }
 });
 leaves.forEach((l,i)=>{
  const a=l.slice(0,3),b=l.slice(3),d=sub(b,a),side=norm([-d[1],d[0],0]);
  surface((u,v)=>{
   const serration=1+.055*Math.sin(u*PI*18)*Math.abs(v*2-1);
   const w=.37*Math.sin(PI*u)*serration*(v*2-1),p=mix(a,b,u);
   return add(p,[side[0]*w,side[1]*w,.29*Math.sin(PI*u)-.16*Math.abs(v*2-1)*Math.sin(PI*u)]);
  },(u,v)=>mix([25,91,44],[61,159,82],.22+.5*Math.exp(-Math.pow((v-.5)*9,2))),{kind:'leaf',anchor:a,grow:.75+(i%6)*.075,duration:1.35,nu:42,nv:13});
  tube(u=>add(mix(a,b,u),[0,0,.3*Math.sin(PI*u)]),.009,[77,169,89],{kind:'leaf',anchor:a,grow:.9+(i%6)*.075,duration:1.2,nu:42,nv:3});
 });
 [[-2.8,2.35,-.15,.3],[2.75,2.45,-.25,-.25],[-.4,3.15,-.3,.12]].forEach(([x,y,z,tilt],i)=>{
  const p=[x,y,z],base=[0,-4.5,-.1];
  tube(t=>mix(base,p,t),.035,palette.leaf,{kind:'stem',anchor:base,grow:.15,duration:2.05});
  surface((u,v)=>add(p,rotate([.18*Math.sin(PI*u)*Math.cos(v*TAU),u*.6,.18*Math.sin(PI*u)*Math.sin(v*TAU)],0,0,tilt)),(u,v)=>mix(palette.leaf,[169,159,133],u*.7),{kind:'bud',anchor:p,grow:1.9+i*.12,duration:.75,nu:24,nv:15});
 });
 // Tall angular tissue surrounds the head of the bouquet as in the reference.
 const rim=[[-4.05,.4,-1.0],[-3.55,2.9,-1.3],[-2.7,4.0,-1.4],[-.8,4.4,-1.5],[1.6,4.15,-1.4],[3.5,2.7,-1.2],[4.1,.1,-.8]];
 const tie=[0,-2.85,.05];
 function edge(v){const section=Math.min(rim.length-2,Math.floor(v*(rim.length-1)));return mix(rim[section],rim[section+1],v*(rim.length-1)-section);}
 surface((u,v)=>{const p=mix(tie,edge(v),u);p[2]+=.11*Math.sin(v*38)*u;return p;},(u,v)=>palette.paper.map(x=>x*(.6+.35*Math.abs(Math.sin(v*23)))),{kind:'paper',anchor:tie,grow:1.6,duration:1.2,nu:70,nv:100});
 tube(v=>edge(v),.018,[104,112,102],{kind:'edge',anchor:tie,grow:1.6,duration:1.2,nu:190,nv:3});
 for(const side of [-1,1]){
  surface((u,v)=>{
   const wide=.26+u*3.8;
   return [side*wide*(.22+.78*v),-2.85+u*(1.1+1.3*v),.65+.12*Math.sin(v*16)+u*.25+.07*Math.sin(v*PI*3)*u];
  },(u,v)=>palette.paper.map(x=>x*(.8+.3*Math.sin(v*12))),{kind:'paperFront',anchor:tie,grow:1.4,duration:1,nu:50,nv:55});
  tube(t=>[side*(.15+3.8*t),-2.65+2.18*t,.9],.018,[94,105,97],{kind:'edge',anchor:tie,grow:1.4,duration:1,nu:100,nv:3});
 }
 for(const side of [-1,1]){
  surface((u,v)=>[side*(.08+.46*Math.sin(u*PI)), -2.9+.22*Math.sin(u*TAU)+(v-.5)*.14,.95+.08*Math.sin(u*TAU)],()=>palette.gold,{kind:'ribbon',anchor:[0,-2.9,.95],grow:3.15,duration:.55,nu:32,nv:8});
  surface((u,v)=>[side*(.09+.19*u+.08*Math.sin(u*5))+(v-.5)*.16,-2.98-.6*u,1+.06*Math.sin(u*5)],()=>palette.gold,{kind:'ribbon',anchor:[0,-2.9,1],grow:3.3,duration:.6,nu:25,nv:7});
 }
 tube(t=>[.24*Math.cos(t*TAU),-2.9,.5+.45*Math.sin(t*TAU)],.06,palette.gold,{kind:'ribbon',anchor:[0,-2.9,.9],grow:3.1,duration:.55,nu:35,nv:6});
 return {data:new Float32Array(data),groups,flowerCount:flowers.length};
}
