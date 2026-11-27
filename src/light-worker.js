import {LightField} from './lights.js';

let field;
self.onmessage=async({data})=>{
 if(data.type==='init'){
  if(typeof FontFace==='function'&&self.fonts){
   try{const face=new FontFace('TerminalMono',`url("${new URL('../assets/terminal-mono.ttf',import.meta.url)}")`);await face.load();self.fonts.add(face)}catch{}
  }
  field=new LightField(data.canvas,{width:data.width,height:data.height,dpr:data.dpr,reducedMotion:data.reducedMotion,onMetrics:metrics=>self.postMessage({type:'metrics',...metrics})});
  field.start();self.postMessage({type:'ready',clock:typeof requestAnimationFrame==='function'?'raf':'timer'});
 }else if(data.type==='resize')field?.resize(data.width,data.height,data.dpr);
 else if(data.type==='pause')field?.pause();
 else if(data.type==='resume')field?.resume();
};
