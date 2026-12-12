import {pinchRatio, nextPinch} from './gesture.mjs';
const el = id => document.getElementById(id);
const board = el('board'), video = document.querySelector('video');
const designs = [
  ['round', '#ffc382', .72], ['square', '#a7ded1', .25], ['diamond', '#cbbaf6', .50]
];
let pieces, held, started, ended, misses, drops, mode = 'Pointer', cursor;
let stream, detector, active = false, closed = false, armed = false, point, lastFrame = -1;
function position(node,x,y) {
  node.style.left = (x*100)+'%';
  node.style.top = (y*100)+'%';
}
function reset() {
  held = null; started = ended = null; misses = 0; drops = []; armed = false; closed = false;
  board.replaceChildren();
  pieces = designs.map(([shape,color,targetX],i) => {
    const target = document.createElement('div'), node = document.createElement('div');
    target.className = 'target '+shape; node.className = 'shape '+shape;
    for (const item of [target,node]) item.style.setProperty('--color',color);
    position(target,targetX,.28); position(node,.25+i*.25,.72);
    board.append(target,node);
    return {shape,node,x:.25+i*.25,y:.72,targetX,placed:false};
  });
  cursor = document.createElement('div'); cursor.id='cursor'; cursor.hidden=true; board.append(cursor);
  el('feedback').textContent = mode==='Hand' ? 'Open your hand, then pinch a shape to begin.' : 'Drag a shape to begin the timer.';
  el('placed').textContent='0 / 3'; el('miss').textContent='0'; el('elapsed').textContent='0.0 s';
  el('save').disabled=true;
}
function grab(x,y) {
  if (ended!==null) return;
  const rect = board.getBoundingClientRect();
  held = pieces.slice().reverse().find(p=>!p.placed && Math.hypot(x-p.x,(y-p.y)*rect.height/rect.width)<.068);
  if (held) {
    started ??= performance.now();
    held.dx=held.x-x; held.dy=held.y-y;
    el('feedback').textContent='Holding '+held.shape+' · move into its matching outline.';
  }
}
const clamp = (n,min,max)=>Math.min(max,Math.max(min,n));
function move(x,y) {
  if (!held) return;
  held.x=clamp(x+held.dx,.08,.92); held.y=clamp(y+held.dy,.13,.87);
  position(held.node,held.x,held.y);
}
function release() {
  if (!held) return;
  const rect=board.getBoundingClientRect();
  const error=Math.hypot(held.x-held.targetX,(held.y-.28)*rect.height/rect.width);
  held.placed=error<=.045;
  drops.push([mode.toLowerCase(),held.shape,held.placed?'hit':'miss',error.toFixed(4),((performance.now()-started)/1000).toFixed(2)]);
  if (held.placed) {
    held.x=held.targetX; held.y=.28; position(held.node,held.x,held.y);
  } else misses++;
  const count=pieces.filter(p=>p.placed).length;
  el('placed').textContent=count+' / 3'; el('miss').textContent=misses;
  el('feedback').textContent=held.placed ? 'Placed. Pick up the next shape.' : 'Missed. Align the centers and try again.';
  if (count===3) { ended=performance.now(); el('feedback').textContent='Trial complete. Download your results or restart.'; }
  held=null; el('save').disabled=false;
}
function coords(e) {
  const r=board.getBoundingClientRect();
  return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
}
board.onpointerdown=e=>{
  if (mode!=='Pointer'||!e.isPrimary||e.button!==0) return;
  board.setPointerCapture(e.pointerId); grab(...coords(e));
};
board.onpointermove=e=>{if(mode==='Pointer' && e.isPrimary) move(...coords(e));};
board.onpointerup=e=>{if(mode==='Pointer' && e.isPrimary){move(...coords(e));release();}};
board.onpointercancel=()=>{held=null;};
el('restart').onclick=reset;
el('save').onclick=()=>{
  const csv=['input,shape,result,center_error_fraction_of_board_width,elapsed_seconds',...drops.map(row=>row.join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const a=document.createElement('a'); a.href=url; a.download='gesture-trial-'+Date.now()+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function stopCamera(message) {
  active=false; mode='Pointer'; held=null; stream?.getTracks().forEach(t=>t.stop()); stream=null;
  video.srcObject=null; video.hidden=true; cursor.hidden=true; point=null; closed=false; armed=false;
  el('mode').textContent='Pointer input'; el('camera').textContent='Enable camera'; el('hint').textContent=message;
}
function track() {
  if (!active) return;
  try {
    if (video.readyState>=2 && video.currentTime!==lastFrame) {
      lastFrame=video.currentTime;
      const hand=detector.detectForVideo(video,performance.now()).landmarks[0];
      if (!hand) {
        if (held) el('feedback').textContent='Tracking lost. Open your hand and pick up the shape again.';
        cursor.hidden=true; point=null; held=null; armed=false; closed=false;
      } else {
        const x=1-hand[8].x, y=hand[8].y;
        point=point ? [point[0]+.55*(x-point[0]),point[1]+.55*(y-point[1])] : [x,y];
        position(cursor,...point); cursor.hidden=false;
        const nowClosed=nextPinch(closed,pinchRatio(hand,video.videoWidth,video.videoHeight));
        if (!nowClosed) armed=true;
        if (nowClosed && !closed && armed) grab(...point);
        if (nowClosed) move(...point);
        if (!nowClosed && closed) release();
        closed=nowClosed;
      }
    }
    requestAnimationFrame(track);
  } catch { stopCamera('Tracking stopped. Try enabling the camera again or use your pointer.'); }
}
let attempt=0;
function timed(task,ms,message) {
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms);});
  return Promise.race([task,timeout]).finally(()=>clearTimeout(timer));
}
async function loadDetector(){
  const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
  const {FilesetResolver,HandLandmarker}=await import(base+'/vision_bundle.mjs');
  return HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base+'/wasm'),{
    baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},
    runningMode:'VIDEO',numHands:1
  });
}
el('camera').onclick=async()=>{
  if(active||stream){attempt++;stopCamera('Camera off. Drag shapes with your mouse or touch.');return;}
  const id=++attempt;
  el('camera').disabled=true;
  let phase='camera';
  try {
    el('hint').textContent='Waiting for webcam access. Choose Allow in the browser camera prompt.';
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Open the local address printed by run.py in Chrome or Edge.');
    const opening=navigator.mediaDevices.getUserMedia({video:true,audio:false}).then(s=>{
      if(id!==attempt){s.getTracks().forEach(t=>t.stop());throw new Error('Request expired.');}
      return s;
    });
    stream=await timed(opening,25000,'No camera response. Check the camera permission beside the address bar, then retry.');
    stream.getVideoTracks()[0].onended=()=>{if(id===attempt){attempt++;stopCamera('Camera disconnected. Reconnect it and retry.');el('camera').disabled=false;}};
    video.srcObject=stream;video.hidden=false;
    el('hint').textContent='Camera connected. Starting the live preview…';
    await timed(video.play(),12000,'Camera connected but no preview started. Check the camera shutter and selected webcam.');
    if(id!==attempt)return;
    phase='model';el('hint').textContent='Camera preview is on. Loading the hand-tracking model over the internet…';
    el('camera').disabled=false;el('camera').textContent='Stop camera';
    if(!detector){
      const loading=loadDetector().then(model=>{
        if(id!==attempt){model.close();throw new Error('Request expired.');}
        return model;
      });
      detector=await timed(loading,60000,'Hand tracking timed out.');
    }
    if(id!==attempt)return;
    active=true;held=null;mode='Hand';lastFrame=-1;
    el('hint').textContent='Open your hand, then pinch a shape to move it.';
    el('feedback').textContent=ended===null?'Aim at a shape and pinch to pick it up.':'Select Restart trial to play with your hand.';
    el('mode').textContent='Hand input';track();
  } catch(e) {
    if(id!==attempt)return;
    attempt++;
    if(phase==='model'){
      el('hint').textContent='Camera preview is working. The hand tracker could not load. Check access to cdn.jsdelivr.net and storage.googleapis.com, then stop and enable the camera to retry. '+e.message;
      stream.getVideoTracks()[0].onended=()=>stopCamera('Camera disconnected. Reconnect it and retry.');
    }else{
      const tips={NotAllowedError:'Camera access was denied. Allow camera access for this site and for desktop apps in Windows camera settings.',NotFoundError:'No webcam was found. Check that it is connected and enabled.',NotReadableError:'Windows could not start the webcam. Close other apps using it and retry.'};
      stopCamera(tips[e.name]||e.message);el('camera').disabled=false;
    }
  } finally {if(id===attempt)el('camera').disabled=false;}
};
reset();
setInterval(()=>{if(started!==null) el('elapsed').textContent=(((ended??performance.now())-started)/1000).toFixed(1)+' s';},100);
