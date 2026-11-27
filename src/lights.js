const TAU=Math.PI*2;
const smooth=(a,b,t)=>{const v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*(3-2*v)};

// The light field uses the bouquet's cell spacing and font, but keeps its own
// transparent canvas and animation clock.
const GLYPHS='.:+*xX#@';
const hash=(x,y)=>((Math.imul(x+371,73856093)^Math.imul(y+919,19349663))>>>0)/4294967296;
export class LightField{
 constructor(canvas,{reducedMotion=false,width,height,dpr,onMetrics}={}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.reducedMotion=reducedMotion;
  this.cssWidth=width;this.cssHeight=height;this.requestedDpr=dpr;this.onMetrics=onMetrics;
  this.seed=0x5a17c3e1;this.lights=[];this.raf=0;this.running=false;this.pausedAt=0;
  this.schedule=typeof requestAnimationFrame==='function'?callback=>requestAnimationFrame(callback):callback=>setTimeout(()=>callback(performance.now()),1000/60);
  this.unschedule=typeof cancelAnimationFrame==='function'?id=>cancelAnimationFrame(id):id=>clearTimeout(id);
  this.frameCount=0;this.frameStart=0;this.nextFrame=0;this.startTime=0;
  this.resize();
  for(let i=0;i<31;i++)this.lights.push(this.makeLight(i));
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 position(large){
  for(let i=0;i<20;i++){
   const x=.08+this.random()*.84,y=.07+this.random()*.72;
   if(!large||x<.21||x>.79||y<.22||y>.67)return[x,y];
  }
  return[this.random()<.5?.12:.88,.1+this.random()*.65];
 }
 makeLight(i){
  const large=i<11,arms=i%4===0?8:4;
  const radius=large?20+this.random()*25:4+this.random()*8;
  const tint=[[255,221,170],[245,235,219],[255,211,220]][i%3];
  const light={large,arms,radius,tint,
   intensity:large?.83+this.random()*.17:.58+this.random()*.33,
   angle:this.random()*TAU,spin:(this.random()-.5)*(large?.21:.1),
   driftX:(this.random()-.5)*(large?8:4),driftY:(this.random()-.5)*(large?6:3),
   x:0,y:0,birth:0,duration:0};
  const [r,g,b]=tint;
  light.colors=Array.from({length:8},(_,level)=>{
   const blend=(level/7)**1.5*.8,brightness=.74+level/7*.26;
   return `rgb(${Math.round((r+(255-r)*blend)*brightness)},${Math.round((g+(255-g)*blend)*brightness)},${Math.round((b+(255-b)*blend)*brightness)})`;
  });
  this.rebirth(light,performance.now(),true);return light;
 }
 rebirth(light,now,initial=false){
  [light.x,light.y]=this.position(light.large);
  light.duration=2000+this.random()*3000;
  light.birth=now+(initial?this.random()*1300:250+this.random()*1600);
  light.angle=this.random()*TAU;
 }
 resize(width=this.cssWidth,height=this.cssHeight,dpr=this.requestedDpr){
  const rect=width===undefined?this.canvas.getBoundingClientRect():{width,height};
  this.cssWidth=rect.width;this.cssHeight=rect.height;this.requestedDpr=dpr;
  this.width=rect.width;this.height=rect.height;
  this.dpr=Math.min(dpr||((typeof devicePixelRatio==='undefined'?1:devicePixelRatio)||1),2);
  this.canvas.width=Math.round(rect.width*this.dpr);this.canvas.height=Math.round(rect.height*this.dpr);
  this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
  const factor=1/1.5,mobile=rect.width<600;
  this.cellW=(mobile?4.55:5.0)*factor;this.cellH=(mobile?6.65:7.35)*factor;
  this.cols=Math.floor(rect.width/this.cellW);this.rows=Math.floor(rect.height/this.cellH);
  this.offsetX=(rect.width-this.cols*this.cellW)/2;this.offsetY=(rect.height-this.rows*this.cellH)/2;
  this.ctx.font=`${(mobile?7.5:8.2)*factor}px TerminalMono, monospace`;
  this.ctx.textAlign='center';this.ctx.textBaseline='middle';
 }
 drawLight(light,x,y,scale,rotation,alpha){
  const ctx=this.ctx,radius=light.radius*scale;
  const startCol=Math.max(0,Math.floor((x-radius-this.offsetX)/this.cellW));
  const endCol=Math.min(this.cols-1,Math.ceil((x+radius-this.offsetX)/this.cellW));
  const startRow=Math.max(0,Math.floor((y-radius-this.offsetY)/this.cellH));
  const endRow=Math.min(this.rows-1,Math.ceil((y+radius-this.offsetY)/this.cellH));
  const rayWidth=(light.large?1.95:1.35)*Math.max(.7,scale);
  const rays=Array.from({length:light.arms},(_,arm)=>{
   const angle=rotation+arm*TAU/light.arms,diagonal=light.arms===8&&arm%2===1;
   return {cos:Math.cos(angle),sin:Math.sin(angle),length:radius*(diagonal?.67:1)*(arm%3===0?1:.86),power:diagonal?.72:.98};
  });
  for(let row=startRow;row<=endRow;row++)for(let col=startCol;col<=endCol;col++){
   const px=this.offsetX+(col+.5)*this.cellW,py=this.offsetY+(row+.5)*this.cellH;
   const dx=px-x,dy=py-y,d=Math.hypot(dx,dy);
   if(d>radius)continue;
   let energy=1.28*Math.exp(-((d/(light.large?3.4:2.4))**2));
   energy=Math.max(energy,.29*Math.exp(-((d/(radius*.38+1))**2)));
   for(const rayAxis of rays){
    const along=dx*rayAxis.cos+dy*rayAxis.sin;
    if(along<0||along>rayAxis.length)continue;
    const across=Math.abs(-dx*rayAxis.sin+dy*rayAxis.cos);
    if(across>rayWidth*2)continue;
    const ray=rayAxis.power*Math.exp(-((across/rayWidth)**2))*(1-along/rayAxis.length)**.72;
    if(ray>energy)energy=ray;
   }
   energy*=alpha;
   if(energy<.095)continue;
   if(energy<.20&&hash(col,row)>(energy-.08)/.12)continue;
   const level=Math.min(7,Math.floor(Math.min(1,energy)*7.9));
   ctx.fillStyle=light.colors[level];ctx.globalAlpha=Math.min(1,.68+energy*.5);
   ctx.shadowBlur=energy>.92?1.6:0;ctx.shadowColor=light.colors[level];
   ctx.fillText(GLYPHS[level],px,py);
  }
 }
 draw(now){
  const ctx=this.ctx;ctx.clearRect(0,0,this.width,this.height);
  ctx.globalCompositeOperation='lighter';let active=0;
  for(const light of this.lights){
   if(now<light.birth)continue;
   const t=(now-light.birth)/light.duration;
   if(t>=1){this.rebirth(light,now);continue}
   const envelope=smooth(0,.31,t)*(1-smooth(.43,1,t));
   const alpha=envelope*light.intensity;if(alpha<.008)continue;
   const scale=.2+1.1*Math.sin(Math.PI*t)**.82;
   const x=light.x*this.width+light.driftX*Math.sin(t*Math.PI),y=light.y*this.height+light.driftY*Math.sin(t*Math.PI);
   this.drawLight(light,x,y,scale,light.angle+light.spin*(now-light.birth)/1000,alpha);active++;
  }
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.shadowBlur=0;
  this.active=active;this.elapsed=((now-this.startTime)/1000).toFixed(2);
  if(this.canvas.dataset){this.canvas.dataset.active=String(active);this.canvas.dataset.time=this.elapsed}
 }
 tick=(now)=>{
  if(!this.running||(typeof document!=='undefined'&&document.hidden))return;
  if(!this.nextFrame)this.nextFrame=now;
  if(now>=this.nextFrame){const before=performance.now();this.draw(now);this.renderMs=(performance.now()-before).toFixed(1);if(this.canvas.dataset)this.canvas.dataset.renderMs=this.renderMs;this.nextFrame+=1000/60;if(this.nextFrame<now-1000/60)this.nextFrame=now+1000/60;
   this.frameCount++;if(!this.frameStart)this.frameStart=now;
   if(now-this.frameStart>=2000){const fps=(this.frameCount*1000/(now-this.frameStart)).toFixed(1);if(this.canvas.dataset)this.canvas.dataset.fps=fps;this.onMetrics?.({fps,time:this.elapsed,active:this.active,renderMs:this.renderMs});this.frameCount=0;this.frameStart=now}}
  this.raf=this.schedule(this.tick);
 }
 start(){if(this.running)return;this.running=true;this.startTime=performance.now();
  if(this.reducedMotion){for(const light of this.lights)light.birth=this.startTime-light.duration*.37;this.draw(this.startTime);return}
  this.nextFrame=0;this.raf=this.schedule(this.tick)}
 pause(){if(!this.running)return;this.unschedule(this.raf);this.running=false;this.pausedAt=performance.now()}
 resume(){if(this.running||!this.pausedAt)return;const delta=performance.now()-this.pausedAt;
  for(const light of this.lights)light.birth+=delta;this.startTime+=delta;this.pausedAt=0;this.start()}
}
