import {smooth} from './geometry.js';

// Reference alphabet: slashes/marks on edges, brackets and digits in surfaces.
// Exactly one glyph occupies each cell; projected samples never draw directly.
const INK=['.',':','-','/','\\','|','(',')','[',']','{','}','<','>','r','c','v','x','o','0','8','$','@','+','*','=','_','F','y','u','B','Q','✦','✧'];
const PETAL='rcvx<>[]{}o0088$@BQ',STEM='|/\\()08$Q',PAPER='..::--/\\|_';
function hash(n){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0;}
export class GardenRenderer{
 constructor(canvas,geometry){
  this.canvas=canvas;this.context=canvas.getContext('2d',{alpha:true});this.geometry=geometry;
  this.colors=[];this.colorMap=new Map();this.fontFamily='TerminalMono, monospace';this.resize();
 }
 resize(){
  const r=this.canvas.getBoundingClientRect();this.width=r.width;this.height=r.height;
  this.dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(r.width*this.dpr);this.canvas.height=Math.round(r.height*this.dpr);
  const density=Number(new URLSearchParams(location.search).get('density'))||1.5;
  const factor=1/Math.max(1,Math.min(2,density));
  this.cellW=(r.width<600?4.55:5.0)*factor;this.cellH=(r.width<600?6.65:7.35)*factor;
  this.fontSize=(r.width<600?7.5:8.2)*factor;
  this.cols=Math.floor(r.width/this.cellW);this.rows=Math.floor(r.height/this.cellH);
  this.offsetX=(r.width-this.cols*this.cellW)/2;this.offsetY=(r.height-this.rows*this.cellH)/2;
  this.scale=Math.min(r.width*.94/9.2,r.height*.82/11.65);this.originY=r.height*.39;
  const count=this.cols*this.rows;
  this.depth=new Float32Array(count);this.glyph=new Uint8Array(count);this.color=new Uint16Array(count);
  this.noise=new Uint32Array(count);for(let i=0;i<count;i++)this.noise[i]=hash(i+917);
  this.canvas.dataset.density=String(density);this.canvas.dataset.dpr=String(this.dpr);
  const ctx=this.context;ctx.setTransform(this.dpr,0,0,this.dpr,0,0);ctx.font=`${this.fontSize}px ${this.fontFamily}`;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.imageSmoothingEnabled=false;
 }
 colorId(r,g,b){
  // Quantized terminal palette, without photographic tonal gradients.
  r=Math.max(0,Math.min(248,Math.round(r/8)*8));g=Math.max(0,Math.min(248,Math.round(g/8)*8));b=Math.max(0,Math.min(248,Math.round(b/8)*8));
  const key=(r<<16)|(g<<8)|b;
  if(!this.colorMap.has(key)){this.colorMap.set(key,this.colors.length);this.colors.push(`rgb(${r},${g},${b})`);}
  return this.colorMap.get(key);
 }
 project(x,y,z){const p=18/(18-z);return [(this.width*.5+x*this.scale*p*1.12-this.offsetX)/this.cellW,(this.originY-y*this.scale*p-this.offsetY)/this.cellH];}
 render(time,turn=[0,0]){
  const ctx=this.context,{data,groups}=this.geometry,{depth,glyph,color,noise,cols,rows}=this;
  depth.fill(-Infinity);glyph.fill(0);
  const yaw=turn[0]+Math.sin(time*.3)*.055,pitch=turn[1],roll=Math.sin(time*.23)*.008;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
  const originX=this.width*.5-this.offsetX,originY=this.originY-this.offsetY;
  for(const group of groups){
   const growth=smooth(group.grow,group.grow+group.duration,time);if(growth<.025)continue;
   const bloom=group.bloom?smooth(group.bloom,group.bloom+group.bloomDuration,time):1;
   const {kind,anchor}=group;
   if((kind==='filament'||kind==='anther')&&bloom<.3)continue;
   const flower=kind.startsWith('petal')||kind==='filament'||kind==='anther';
   const isPaper=kind==='paper'||kind==='paperFront',isEdge=kind==='edge';
   const end=(group.start+group.count)*12;
   for(let i=group.start*12;i<end;i+=12){
    let x=data[i+3]+(data[i]-data[i+3])*bloom,y=data[i+4]+(data[i+1]-data[i+4])*bloom,z=data[i+5]+(data[i+2]-data[i+5])*bloom;

    if(growth<1&&!flower){x=anchor[0]+(x-anchor[0])*growth;y=anchor[1]+(y-anchor[1])*growth;z=anchor[2]+(z-anchor[2])*growth;}
    const xx=x*cy+z*sy,zz=-x*sy+z*cy,yy=y*cx-zz*sx;
    z=y*sx+zz*cx;x=xx*cr-yy*sr;y=xx*sr+yy*cr;
    const perspective=18/(18-z),col=Math.floor((originX+x*this.scale*perspective*1.12)/this.cellW),row=Math.floor((originY-y*this.scale*perspective)/this.cellH);
    if(col<1||col>=cols-1||row<1||row>=rows-1)continue;
    const cell=row*cols+col,h=noise[cell];
    // Preserve the approved front; let flowers show through the rear tissue.
    if(isPaper&&h%100<(kind==='paper'?77:72))continue;
    if(z<depth[cell])continue;
    const nx=data[i+6],ny=data[i+7],nz=data[i+8],light=Math.abs(-.3*nx+.48*ny+.83*nz),shade=.64+Math.round(light*5)/5*.38;
    let char;
    if(isPaper||isEdge)char=isEdge?(Math.abs(nx)>.65?'|':ny>.2?'/':'\\'):PAPER[h%PAPER.length];
    else if(kind==='stem'||kind==='leaf'||kind==='bud')char=kind==='leaf'?(light>.6?'xv<>/\\'[h%6]:'./\\()'[h%6]):STEM[h%STEM.length];
    else if(kind==='filament')char=Math.abs(ny)>.6?'-':'/';
    else if(kind==='anther'||kind==='ribbon')char='08$@'[h%4];
    else if(kind==='petalRim')char=ny>.45?'_':Math.abs(nx)>.5?'|':nx*nz>0?'/':'\\';
    else if(kind==='petalInner')char=light>.65?'08BQ@'[h%5]:'co8()'[h%5];
    else if(kind==='petalOuter')char=light>.68?'o80x'[h%4]:'rvx<>[]{}'[h%9];
    else if(kind==='petalMiddle')char=light>.68?'o08B'[h%4]:'rcvx<>[]{}'[h%10];
    else char=light<.22?'/:()'[h%4]:light>.7?'0B8@Q'[h%5]:PETAL[h%PETAL.length];
    const intensity=(flower?growth:1)*((kind==='filament'||kind==='anther')?smooth(.3,.55,bloom):1)*(isPaper?.8:isEdge?.9:kind==='filament'?1.12:1)*shade;
    depth[cell]=z;glyph[cell]=INK.indexOf(char)+1;color[cell]=this.colorId(data[i+9]*intensity,data[i+10]*intensity,data[i+11]*intensity);
   }
  }
  ctx.clearRect(0,0,this.width,this.height);
  let count=0,drawn=0,lastColor=-1;
  for(let cell=0;cell<glyph.length;cell++)if(glyph[cell]){
   if(color[cell]!==lastColor){lastColor=color[cell];ctx.fillStyle=this.colors[lastColor];}
   this.draw(INK[glyph[cell]-1],cell%cols,Math.floor(cell/cols));drawn++;if(depth[cell]>-Infinity)count++;
  }
  this.canvas.dataset.cells=String(count);this.canvas.dataset.drawn=String(drawn);this.canvas.dataset.grid=`${cols}x${rows}`;this.canvas.dataset.font=`${this.fontSize}px`;
 }
 draw(char,col,row){this.context.fillText(char,this.offsetX+(col+.5)*this.cellW,this.offsetY+(row+.5)*this.cellH);}
}
