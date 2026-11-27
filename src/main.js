import {createBouquet} from './geometry.js';
import {GardenRenderer} from './renderer.js';
import {LightField} from './lights.js';
const app=document.querySelector('#app'),card=document.querySelector('#card'),canvas=document.querySelector('#garden'),lightsCanvas=document.querySelector('#lights');
const letter=document.querySelector('#letter'),reveal=document.querySelector('#reveal'),finalTitle=document.querySelector('#final-title');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines=[...letter.querySelectorAll('h1,p')].map(element=>{
 const full=element.textContent,ghost=document.createElement('span'),typed=document.createElement('span'),cursor=document.createElement('span');
 ghost.className='type-ghost';ghost.textContent=full;typed.className='type-ink';cursor.className='type-cursor';cursor.setAttribute('aria-hidden','true');
 element.textContent='';element.append(ghost,typed);element.setAttribute('aria-label',full);
 return {element,full,typed,cursor};
});
let typeTimer=0,typeLine=0,typeIndex=0,typing=false,finished=false;
function finishTyping(){clearTimeout(typeTimer);typing=false;finished=true;for(const line of lines){line.typed.textContent=line.full;line.typed.classList.add('done')}reveal.classList.add('ready');reveal.disabled=false;letter.dataset.typing='done'}
function typeNext(){if(!typing)return;if(typeLine>=lines.length){finishTyping();return}
 const line=lines[typeLine];if(typeIndex===0){line.element.classList.add('active');line.typed.append(line.cursor)}
 if(typeIndex<line.full.length){const char=line.full[typeIndex++];line.typed.insertBefore(document.createTextNode(char),line.cursor);let delay=char==='.'||char==='!'||char==='?'?140:char===','?75:18;typeTimer=setTimeout(typeNext,reduced?0:delay)}
 else{line.cursor.remove();line.typed.classList.add('done');typeLine++;typeIndex=0;typeTimer=setTimeout(typeNext,reduced?0:220)}
}
document.querySelector('#open').addEventListener('click',()=>{if(app.dataset.scene!=='cover')return;card.classList.add('open');app.dataset.scene='letter';document.querySelector('#open').setAttribute('aria-hidden','true');typing=true;typeTimer=setTimeout(typeNext,reduced?0:850)});
card.addEventListener('click',e=>{if(app.dataset.scene==='letter'&&!finished&&!e.target.closest('#open'))finishTyping()});
reveal.disabled=true;
let renderer,lights,raf=0,origin=0,last=0,pausedAt=0,nextFrame=0,frameCount=0,fpsStart=0,turn=[0,0],target=[0,0];
const inspect=new URLSearchParams(location.search).get('inspect'),frameStep=1000/24;
function startLights(){
 if(lights)return;
 if(typeof Worker==='function'&&typeof lightsCanvas.transferControlToOffscreen==='function'){
  const worker=new Worker(new URL('./light-worker.js',import.meta.url),{type:'module'});
  const offscreen=lightsCanvas.transferControlToOffscreen();
  const size=()=>{const rect=lightsCanvas.getBoundingClientRect();return {width:rect.width,height:rect.height,dpr:Math.min(devicePixelRatio||1,2)}};
  worker.onmessage=({data})=>{if(data.type==='metrics'){lightsCanvas.dataset.fps=data.fps;lightsCanvas.dataset.time=data.time;lightsCanvas.dataset.active=data.active;lightsCanvas.dataset.renderMs=data.renderMs}else if(data.type==='ready')lightsCanvas.dataset.clock=data.clock};
  worker.postMessage({type:'init',canvas:offscreen,...size(),reducedMotion:reduced},[offscreen]);
  lights={resize(){worker.postMessage({type:'resize',...size()})},pause(){worker.postMessage({type:'pause'})},resume(){worker.postMessage({type:'resume'})}};
 }else{lights=new LightField(lightsCanvas,{reducedMotion:reduced});lights.start()}
}
function resize(){if(renderer)renderer.resize();if(lights)lights.resize()}
function frame(now){if(document.hidden)return;const dt=Math.min(.1,(now-last)/1000);last=now;turn=turn.map((v,i)=>v+(target[i]-v)*(1-Math.exp(-dt*4)));
 if(!nextFrame)nextFrame=now;
 if(now>=nextFrame){const time=inspect!==null?Math.max(0,Number(inspect)||0):(now-origin)/1000;const start=performance.now();renderer.render(time,turn);canvas.dataset.time=time.toFixed(2);canvas.dataset.renderMs=(performance.now()-start).toFixed(1);nextFrame+=frameStep;if(nextFrame<now-frameStep)nextFrame=now+frameStep;frameCount++;if(!fpsStart)fpsStart=now;if(now-fpsStart>=2000){canvas.dataset.fps=(frameCount*1000/(now-fpsStart)).toFixed(1);frameCount=0;fpsStart=now}if(time>=12.1){const count=Math.min(15,Math.max(0,Math.floor((time-12.1)/.25)+1));finalTitle.textContent='С Днём матери!'.slice(0,count);finalTitle.classList.add('visible')}}
 raf=requestAnimationFrame(frame)}
reveal.addEventListener('click',async()=>{if(app.dataset.scene!=='letter'||!finished)return;app.dataset.scene='transition';startLights();await document.fonts.load('12px TerminalMono').catch(()=>{});renderer=new GardenRenderer(canvas,createBouquet());origin=performance.now()+550;last=origin;nextFrame=0;raf=requestAnimationFrame(frame);setTimeout(()=>app.dataset.scene='bouquet',reduced?0:1500)},{once:true});
window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons){const r=canvas.getBoundingClientRect();target=[((e.clientX-r.left)/r.width-.5)*.23,((e.clientY-r.top)/r.height-.5)*.09]}});
canvas.addEventListener('pointerleave',()=>target=[0,0]);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pausedAt=performance.now();cancelAnimationFrame(raf);lights?.pause()}else{lights?.resume();if(renderer){origin+=performance.now()-pausedAt;last=performance.now();nextFrame=0;raf=requestAnimationFrame(frame)}}});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);lights?.pause();clearTimeout(typeTimer)});
window.addEventListener('pageshow',e=>{if(e.persisted){lights?.resume();if(renderer){last=performance.now();nextFrame=0;raf=requestAnimationFrame(frame)}}});
// Local visual inspection keeps the production sequence unchanged.
if(['localhost','127.0.0.1'].includes(location.hostname)){
 const qa=new URLSearchParams(location.search).get('qa');
 if(qa==='bouquet'){document.documentElement.classList.add('qa-static');app.dataset.scene='bouquet';startLights();document.fonts.load('12px TerminalMono').catch(()=>{}).finally(()=>{renderer=new GardenRenderer(canvas,createBouquet());origin=performance.now()-(Number(inspect)||16)*1000;last=performance.now();raf=requestAnimationFrame(frame)})}
 if(qa==='letter'){card.classList.add('open');app.dataset.scene='letter';finishTyping();document.body.dataset.viewport=String(innerWidth);document.body.dataset.cardWidth=String(card.getBoundingClientRect().width)}
 if(qa==='typing')document.querySelector('#open').click();
 const font=new URLSearchParams(location.search).get('titlefont');
 if(font==='georgia')finalTitle.style.fontFamily='Georgia,serif';
 if(font==='courier')finalTitle.style.fontFamily='Courier New,monospace';
}
