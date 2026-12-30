'use strict';
// Use the screen normal relative to its pose on activation. This also handles
// the beta/gamma sign flip when the phone passes through vertical.
const tilt=$('tilt'),sky=$('stars'),moonButton=$('moon');
const layers=[document.querySelector('.lake'),sky,constellation,moonButton,
  $('intro'),$('letter'),$('heavens'),document.querySelector('.ending')];
let baseline,tilting=false,tx=0,ty=0,dx=0,dy=0,frame=0,lastFrame=0,noSignal;
const clampUnit=n=>Math.max(-1,Math.min(1,n));
function shift(x,y){
  tx=motion.matches?0:clampUnit(x);
  ty=motion.matches?0:clampUnit(y);
  if (!frame && !document.hidden) frame=requestAnimationFrame(moveLayers);
}
function moveLayers(now){
  const amount=motion.matches?1:1-Math.exp(-Math.min(44,now-lastFrame)/85);
  lastFrame=now;
  dx+=(tx-dx)*amount;
  dy+=(ty-dy)*amount;
  const moving=Math.abs(tx-dx)+Math.abs(ty-dy)>.002;
  if(!moving){dx=tx;dy=ty}
  const px=(x,y)=>'translate3d('+(x*dx).toFixed(2)+'px,'+(y*dy).toFixed(2)+'px,0)';
  const rotate=(x,y)=>' rotateX('+(-dy*x).toFixed(2)+'deg) rotateY('+(dx*y).toFixed(2)+'deg)';
  const [lake,stars,cluster,moon,introLayer,page,canvas,end]=layers;
  lake.style.transform=px(-5,-5)+' scale(1.04)';
  stars.style.transform=px(11,10);
  cluster.style.transform=px(17,13)+' rotate(12deg)';
  moon.style.transform='translate(-50%,-50%) '+px(7,6);
  introLayer.style.setProperty('--pose',px(10,9)+rotate(5,6));
  page.style.setProperty('--pose',px(4,4)+rotate(1.8,2.4));
  canvas.style.transform=end.style.transform=px(8,6);
  frame=moving?requestAnimationFrame(moveLayers):0;
}
function orient(e){
  if(e.gamma==null || e.beta==null || document.hidden)return;
  const rad=Math.PI/180,a=(e.alpha||0)*rad,b=e.beta*rad,g=e.gamma*rad;
  const sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b),sg=Math.sin(g),cg=Math.cos(g);
  const normal=[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg];
  if(!baseline){
    clearTimeout(noSignal);
    baseline=[[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],[-sa*cb,ca*cb,sb]];
  }
  const project=axis=>axis[0]*normal[0]+axis[1]*normal[1]+axis[2]*normal[2];
  const x=project(baseline[0]),y=-project(baseline[1]);
  const angle=(screen.orientation?.angle ?? window.orientation ?? 0)*rad;
  const axis=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.012)*2.85;
  shift(axis(x*Math.cos(angle)+y*Math.sin(angle)),axis(y*Math.cos(angle)-x*Math.sin(angle)));
}
function updateTiltLabel(){
  tilt.setAttribute('aria-label',tilting?tr('إيقاف الإمالة','Disable tilt'):tr('تفعيل الإمالة','Enable tilt'));
}
function toggleTilt(active,requested=false){
  clearTimeout(noSignal);
  tilting=active;
  baseline=null;
  window[active?'addEventListener':'removeEventListener']('deviceorientation',orient);
  tilt.setAttribute('aria-pressed',String(active));
  updateTiltLabel();
  shift(0,0);
  if(active) noSignal=setTimeout(()=>{
    if(!baseline){
      toggleTilt(false);
      if(requested && !document.hidden)messageInSky(tr('لم تصل إشارة الحركة. اسحبي على السماء لتحريكها.','No motion detected. Drag the sky to move it.'));
    }
  },2800);
}
const sensors='DeviceOrientationEvent' in window && navigator.maxTouchPoints>0;
const needsPermission=sensors && typeof DeviceOrientationEvent.requestPermission==='function';
function configureMotion(){
  tilt.hidden=motion.matches || !sensors;
  toggleTilt(!tilt.hidden && !needsPermission);
}
tilt.onclick=async()=>{
  if(tilting){toggleTilt(false);return}
  try{
    if(needsPermission && await DeviceOrientationEvent.requestPermission()!=='granted')throw Error();
    toggleTilt(true,true);
    messageInSky(tr('أميلي الهاتف برفق في أيّ اتجاه.','Gently tilt your phone in any direction.'));
  }catch{messageInSky(tr('يمكنكِ تحريك المشهد بسحب إصبعكِ على السماء.','Drag your finger across the sky to move the scene.'))}
};
function recalibrate(){baseline=null;shift(0,0)}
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
