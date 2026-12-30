'use strict';
const tilt=$('tilt'),sky=$('stars'),moonButton=$('moon');
const layers=[document.querySelector('.lake'),sky,constellation,moonButton,
  $('intro'),$('letter'),$('heavens'),document.querySelector('.ending')];
let baseline,tilting=false,tx=0,ty=0,dx=0,dy=0,frame=0,lastFrame=0,noSignal;
let lastOrientation=-Infinity,asking=false,attempted=false,motionNotice='';
const clampUnit=n=>Math.max(-1,Math.min(1,n));
function shift(x,y){
  tx=motion.matches&&!tilting?0:clampUnit(x);
  ty=motion.matches&&!tilting?0:clampUnit(y);
  if (!frame && !document.hidden) frame=requestAnimationFrame(moveLayers);
}
function moveLayers(now){
  const amount=motion.matches&&!tilting?1:1-Math.exp(-Math.min(44,now-lastFrame)/74);
  lastFrame=now;
  dx+=(tx-dx)*amount;
  dy+=(ty-dy)*amount;
  const moving=Math.abs(tx-dx)+Math.abs(ty-dy)>.002;
  if(!moving){dx=tx;dy=ty}
  const px=(x,y)=>'translate3d('+(x*dx).toFixed(2)+'px,'+(y*dy).toFixed(2)+'px,0)';
  const rotate=(x,y,z)=>' rotateX('+(-dy*x).toFixed(2)+'deg) rotateY('+(dx*y).toFixed(2)+'deg) rotateZ('+(dx*z).toFixed(2)+'deg)';
  const [lake,stars,cluster,moon,introLayer,page,canvas,end]=layers;
  lake.style.transform=px(-9,-9)+' scale(1.065)';
  stars.style.transform=px(18,15);
  cluster.style.transform=px(23,18)+' rotate(12deg)';
  moon.style.transform='translate(-50%,-50%) '+px(10,9);
  introLayer.style.setProperty('--pose',px(16,13)+rotate(8,10,3));
  page.style.setProperty('--pose',px(6,6)+rotate(3,4,.85));
  canvas.style.transform=end.style.transform=px(12,9);
  frame=moving?requestAnimationFrame(moveLayers):0;
}
const radians=Math.PI/180;
const screenAngle=()=> (screen.orientation?.angle ?? window.orientation ?? 0)*radians;
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
const sensitivity=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.009)*3.6;
function calibrate(reference){
  baseline=reference;
  clearTimeout(noSignal);
  if(motionNotice && $('whisper').textContent===motionNotice)$('whisper').hidden=true;
  motionNotice='';
  updateTiltLabel();
  shift(0,0);
}
function orient(e){
  if(!Number.isFinite(e.gamma) || !Number.isFinite(e.beta) || document.hidden)return;
  lastOrientation=performance.now();
  const a=(e.alpha||0)*radians,b=e.beta*radians,g=e.gamma*radians;
  const sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b),sg=Math.sin(g),cg=Math.cos(g);
  // Rotate the device axes into screen coordinates before measuring relative tilt.
  const angle=screenAngle(),c=Math.cos(angle),s=Math.sin(angle);
  const u=[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],v=[-sa*cb,ca*cb,sb];
  const right=u.map((n,i)=>c*n-s*v[i]);
  if(!baseline?.right){
    return calibrate({right,up:v.map((n,i)=>c*n+s*u[i])});
  }
  const normal=[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg];
  // Rolling an upright phone toward either shoulder leaves its normal unchanged.
  const roll=-dot(right,baseline.up)*baseline.up[2];
  shift(sensitivity(dot(normal,baseline.right)+roll),sensitivity(-dot(normal,baseline.up)));
}
function gravityTilt(e){
  if(document.hidden || performance.now()-lastOrientation<650)return;
  const a=e.accelerationIncludingGravity;
  if(!a || ![a.x,a.y,a.z].every(Number.isFinite))return;
  const magnitude=Math.hypot(a.x,a.y,a.z);
  if(magnitude<6 || magnitude>14)return;
  const angle=screenAngle(),c=Math.cos(angle),s=Math.sin(angle);
  const x=(a.x*c-a.y*s)/magnitude,y=(a.y*c+a.x*s)/magnitude,z=a.z/magnitude;
  // Gravity signs differ across platforms. Calibrate with the display facing up or upright.
  if(baseline?.sign==null)return calibrate({x,y,z,sign:Math.sign(Math.abs(y)>Math.abs(z)?y:z)||1});
  shift(sensitivity((baseline.x-x)*baseline.sign),sensitivity(y*baseline.z-z*baseline.y));
}
function updateTiltLabel(){
  tilt.setAttribute('aria-pressed',String(!!baseline));
  tilt.setAttribute('aria-label',baseline?tr('إيقاف الإمالة','Disable tilt'):tr('تفعيل الإمالة','Enable tilt'));
  tilt.dataset.short=tr('إمالة','Tilt');
}
function recalibrate(){
  clearTimeout(noSignal);
  lastOrientation=-Infinity;
  baseline=null;
  updateTiltLabel();
  shift(0,0);
}
function toggleTilt(active){
  tilting=active;
  window.removeEventListener('deviceorientation',orient);
  window.removeEventListener('devicemotion',gravityTilt);
  recalibrate();
  if(active){
    window.addEventListener('deviceorientation',orient);
    window.addEventListener('devicemotion',gravityTilt);
  }
}
const permissionAPI=[window.DeviceOrientationEvent,window.DeviceMotionEvent]
  .find(api=>typeof api?.requestPermission==='function');
const hasMotionAPI=!!(window.DeviceOrientationEvent || window.DeviceMotionEvent);
const touchDevice=navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches;
function configureMotion(){
  tilt.hidden=!touchDevice && !permissionAPI;
  toggleTilt(!motion.matches && hasMotionAPI && window.isSecureContext);
}
function motionHelp(){
  motionNotice=tr('افتحي رابط الموقع الآمن (HTTPS) في المتصفح واسمحي بالوصول إلى الحركة.','Open the HTTPS link in your browser and allow motion access.');
  messageInSky(motionNotice);
}
async function enableTilt(fromButton=false){
  if(asking)return;
  attempted=true;
  if(!window.isSecureContext || !hasMotionAPI)return motionHelp();
  asking=true;
  try{
    if(permissionAPI && await permissionAPI.requestPermission()!=='granted')throw Error();
    toggleTilt(true);
    // A slow first reading must not disable the listeners.
    if(fromButton)noSignal=setTimeout(()=>{if(!baseline && !document.hidden)motionHelp()},4500);
  }catch{
    toggleTilt(false);
    messageInSky(tr('تعذّر تفعيل الإمالة. اسمحي للموقع بالوصول إلى الحركة في المتصفح ثم حاولي مجددًا.','Allow motion access for this site in your browser, then try again.'));
  }finally{asking=false}
}
tilt.onclick=()=>{
  attempted=true;
  if(baseline)toggleTilt(false);
  else enableTilt(true);
};
// Safari needs a real gesture to show its permission dialog. Keep audio in the same click.
function requestTiltOnOpen(){
  if(!tilt.hidden && !motion.matches && !attempted && !baseline && permissionAPI)enableTilt();
}
configureMotion();
motion.addEventListener?.('change',configureMotion);
window.addEventListener('orientationchange',recalibrate);
screen.orientation?.addEventListener?.('change',recalibrate);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=0;clearTimeout(noSignal)}
  else recalibrate();
});
window.addEventListener('pointermove',e=>{
  if(!baseline && !e.target.closest('dialog,#reading-pane'))shift(2*e.clientX/innerWidth-1,2*e.clientY/innerHeight-1);
},{passive:true});
window.addEventListener('pointerup',e=>{if(!baseline && e.pointerType==='touch')shift(0,0)},{passive:true});
