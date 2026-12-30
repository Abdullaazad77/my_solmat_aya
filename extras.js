'use strict';

// Measure display cadence independently of the capped particle renderer.
const effectsQuality=(()=>{
  const constrained=(navigator.deviceMemory || 8)<=2 || (navigator.hardwareConcurrency || 8)<=2;
  let low=constrained,slow=0,smooth=0,previous=0,since=0,count=0;
  function set(value){
    low=value;
    document.body.classList.toggle('light-effects',low);
    window.dispatchEvent(new Event('qualitychange'));
  }
  function sample(now){
    if(!previous || now-previous>500){since=now;count=0}
    else count++;
    previous=now;
    if(now-since>1750){
      const fps=count*1000/(now-since);
      slow=fps<39?slow+1:0;
      smooth=fps>54?smooth+1:0;
      if(!low && slow>=2)set(true);
      if(low && !constrained && smooth>=6)set(false);
      count=0;since=now;
    }
    requestAnimationFrame(sample);
  }
  set(low);
  if(!motion.matches)requestAnimationFrame(sample);
  return {get low(){return low}};
})();

const bookmark=(()=>{
  const key='aya-bookmark-v1:'+location.pathname;
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  const valid=saved && ['read','writing'].includes(saved.stage) &&
    Number.isFinite(saved.scroll) && saved.scroll>=0 && saved.scroll<=1 &&
    Number.isInteger(saved.index) && paragraphs[saved.index] && saved.fraction>0 && saved.fraction<=1;
  $('resume').hidden=!valid;
  function store(){
    if(stage!=='writing' && stage!=='read')return;
    const current=stage==='writing' && steps?.[position-1];
    if(stage==='writing' && !current)return;
    const index=current?paragraphs.indexOf(current.p):0;
    const first=current?steps.findIndex(s=>s.p===current.p):0;
    const fraction=current?(position-first)/steps.filter(s=>s.p===current.p).length:1;
    const ratio=pane.scrollTop/Math.max(1,pane.scrollHeight-pane.clientHeight);
    const scroll=Math.max(0,Math.min(1,ratio));
    try{localStorage.setItem(key,JSON.stringify({stage,index,fraction,scroll,following}))}catch{}
  }
  function reset(){
    saved=null;$('resume').hidden=true;
    try{localStorage.removeItem(key)}catch{}
  }
  function restore(){
    const mark=saved;
    if(!mark)return;
    if(mark.stage==='read' || motion.matches){
      finish();
    }else{
      const active=paragraphs[mark.index];
      const first=steps.findIndex(s=>s.p===active);
      position=first+Math.max(1,Math.round(steps.filter(s=>s.p===active).length*mark.fraction));
      paragraphs.slice(0,mark.index).forEach(p=>p.style.clipPath='');
      ink(steps[position-1]);
      following=mark.following;
      follow.hidden=following;
      if(following)followLine(steps[position-1].y,true);
    }
    if(stage==='read'||!following)pane.scrollTop=mark.scroll*(pane.scrollHeight-pane.clientHeight);
    trackReading();
  }
  let pending;
  pane.addEventListener('scroll',()=>{clearTimeout(pending);pending=setTimeout(store,300)},{passive:true});
  setInterval(()=>{if(stage==='writing' && !document.hidden)store()},1450);
  window.addEventListener('pagehide',store);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)store()});
  $('resume').onclick=()=>openLetter(true);
  return {store,reset,restore};
})();

const viewTools=$('view-tools'),expand=$('expand'),install=$('install'),homeGuide=$('home-guide');
const canExpand=!!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const standalone=matchMedia('(display-mode: standalone)');
let installPrompt;
function labelButton(element,text){
  element.title=text;
  element.setAttribute('aria-label',text);
}
function updateViewTools(){
  const full=!!(document.fullscreenElement || document.webkitFullscreenElement);
  expand.hidden=!canExpand;
  expand.setAttribute('aria-pressed',String(full));
  labelButton(expand,full?tr('مغادرة ملء الشاشة','Exit full screen'):tr('ملء الشاشة','Full screen'));
  install.hidden=standalone.matches || navigator.standalone===true;
  labelButton(install,tr('إضافة إلى الشاشة الرئيسية','Add to Home Screen'));
  viewTools.hidden=install.hidden && expand.hidden;
  $('home-help').textContent=location.protocol==='file:' ?
    tr('افتحي رابط الموقع في المتصفح أولًا. في سفاري، اختاري مشاركة ثم إضافة إلى الشاشة الرئيسية.','Open the hosted link in a browser first. In Safari, tap Share, then Add to Home Screen.') :
    tr('على الآيفون، افتحي قائمة المشاركة في سفاري واختاري «إضافة إلى الشاشة الرئيسية»، ثم «فتح كتطبيق ويب» إن ظهر، واضغطي «إضافة». في المتصفحات الأخرى اختاري التثبيت من القائمة.','On iPhone, use Share in Safari, then Add to Home Screen. Enable Open as Web App if shown and tap Add. In other browsers, use the install option in the menu.');
}
expand.onclick=async()=>{
  try{
    if(document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else{
      const root=document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    }
  }catch{messageInSky(tr('ملء الشاشة غير متاح في هذه النافذة.','Full screen is unavailable in this window.'))}
};
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,updateViewTools);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
window.addEventListener('appinstalled',()=>{install.hidden=true;viewTools.hidden=expand.hidden});
install.onclick=async()=>{
  if(installPrompt){
    const prompt=installPrompt;installPrompt=null;
    try{await prompt.prompt();return}catch{}
  }
  homeGuide.showModal();
};
$('home-close').onclick=()=>homeGuide.close();
$('reader-tools').addEventListener('click',()=>$('reader').insertBefore(viewTools,$('reader-done')));
$('reader').addEventListener('close',()=>document.body.append(viewTools));
updateViewTools();

// A pink wash and its tiny heart share the timing of the existing two-beat sample.
let paperTimer;
function pulsePaper(){
  clearTimeout(paperTimer);
  const light=$('paper-light');
  light.classList.remove('beating');
  if(!['read','writing'].includes(stage) || document.hidden || motion.matches || quietReading())return;
  if(!document.querySelector('dialog[open]')){
    void light.offsetWidth;
    light.classList.add('beating');
    cue('beat',.09);
  }
  paperTimer=setTimeout(pulsePaper,2500);
}
document.addEventListener('visibilitychange',pulsePaper);
$('calm').addEventListener('change',()=>queueMicrotask(pulsePaper));
