'use strict';
// Local clock only. Refresh on return from the lock screen as well as on the hour.
function paintSky(){
  const hour=new Date().getHours();
  document.body.dataset.sky=hour<5 || hour>=20?'night':hour<10?'dawn':hour<16?'day':'sunset';
}
paintSky();
setInterval(paintSky,60000);
document.addEventListener('visibilitychange',paintSky);

let surpriseTimer;
function queueSurprise(){
  clearTimeout(surpriseTimer);
  surpriseTimer=setTimeout(()=>{
    if(stage==='read' && !document.hidden && !document.querySelector('dialog[open]') &&
       !quietReading() && !motion.matches && pane.scrollTop+pane.clientHeight>=pane.scrollHeight-4)
      $('surprise').click();
  },5600);
}
// Anyone scrolling back or using another control gets to choose when to continue.
for(const event of ['pointerdown','keydown','wheel','visibilitychange']){
  document.addEventListener(event,()=>clearTimeout(surpriseTimer),{passive:true,capture:true});
}
(() => {
  const reader=$('reader'),calm=$('calm'),size=$('text-size'),speed=$('speed');
  function apply(){
    const fraction=pane.scrollTop/Math.max(1,pane.scrollHeight-pane.clientHeight);
    document.body.classList.toggle('quiet',calm.checked);
    words.style.setProperty('--zoom',size.value);
    $('reader-tools').classList.toggle('selected',calm.checked);
    if(calm.checked)$('ink-sparks').replaceChildren();
    if(stage==='writing' || stage==='read'){
      scoreRamp(scoreGain?.gain.value ?? music.volume,calm.checked ? .12 : .42,.65);
      if(!calm.checked && $('butterfly').hidden)releaseButterfly(true);
      reflow();
      if(stage==='read' || !following)pane.scrollTop=fraction*(pane.scrollHeight-pane.clientHeight);
    }
  }
  try{
    const preferences=JSON.parse(localStorage.getItem('aya-read'));
    if(preferences){
      calm.checked=preferences.quiet===true;
      if(['1','1.15','1.3'].includes(preferences.size))size.value=preferences.size;
      if(['0.65','1','1.75'].includes(preferences.speed))speed.value=preferences.speed;
    }
  }catch{}
  apply();
  $('reader-tools').onclick=()=>reader.showModal();
  $('reader-done').onclick=()=>reader.close();
  reader.onchange=()=>{
    apply();
    try{localStorage.setItem('aya-read',JSON.stringify({quiet:calm.checked,size:size.value,speed:speed.value}))}catch{}
  };
})();

// One painted wing, mirrored and foreshortened independently on each wingbeat.
const drawButterfly=(()=>{
  const wing=document.createElement('canvas');
  wing.width=128;wing.height=196;
  const g=wing.getContext('2d');
  const dye=g.createLinearGradient(0,15,94,177);
  ['#fff5b4','#ffbcab','#fe6899','#a04197','#ffc271'].forEach((color,i)=>dye.addColorStop(i/4,color));
  g.fillStyle=dye;g.strokeStyle='#fff1bd';g.lineWidth=4;
  const shape=new Path2D('M5 98 C14 56 74 8 117 6 Q128 40 107 76 Q99 89 70 98 C104 105 103 139 79 151 Q59 158 53 181 Q45 168 49 153 Q8 158 5 98Z');
  g.fill(shape);g.stroke(shape);
  g.lineWidth=2;g.strokeStyle='#fff9da99';
  g.stroke(new Path2D('M5 98 Q72 67 117 6 M5 98 Q77 93 116 52 M5 98 L70 98 M5 98 Q58 105 81 147 M5 98 Q49 118 51 153'));
  g.fillStyle='#fffae4';
  for(const [x,y,r] of [[105,24,6],[95,38,3],[103,63,4],[92,77,2],[81,119,6],[78,132,3],[58,143,4]]){
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
  }
  return (c,x,y,width,heading,phase,opacity=1)=>{
    c.save();c.translate(x,y);c.rotate(heading);
    c.globalAlpha=opacity;
    c.scale(width/256,width/256);
    const flap=.59+.39*Math.cos(phase);
    for(const side of [-1,1]){
      c.save();c.scale(side*(flap+side*.07*Math.sin(phase)),1);
      c.rotate(.11*Math.sin(phase));c.drawImage(wing,0,-98);c.restore();
    }
    c.strokeStyle='#fff7cd';c.lineWidth=3;
    c.beginPath();c.moveTo(-20,-54);c.quadraticCurveTo(-6,-47,0,-19);c.quadraticCurveTo(6,-47,20,-54);c.stroke();
    c.fillStyle='#fff4ae';c.beginPath();c.ellipse(0,4,6,34,0,0,Math.PI*2);c.fill();
    c.restore();
  };
})();

let butterflyFrame;
function releaseButterfly(resume=false){
  if(motion.matches || quietReading())return;
  const canvas=$('butterfly'),c=canvas.getContext('2d'),wax=document.querySelector('.envelope').getBoundingClientRect();
  const other=$('companion'),second=other.getContext('2d');
  const dpr=Math.min(devicePixelRatio,effectsQuality.low?1:2);
  canvas.width=canvas.height=120*dpr;
  other.width=other.height=120*dpr;
  second.scale(dpr,dpr);
  c.scale(dpr,dpr);canvas.hidden=false;
  let then=performance.now(),t=resume?1.85:0,prev=0;
  cancelAnimationFrame(butterflyFrame);
  function flight(now){
    if(motion.matches || stage==='sealed' || stage==='finale' || quietReading()){
      other.hidden=canvas.hidden=true;return;
    }
    butterflyFrame=requestAnimationFrame(flight);
    if(now-then<(effectsQuality.low?54:30))return;
    t+=Math.min(now-then,90)/1000;then=now;
    if(document.querySelector('dialog[open]')){other.hidden=canvas.hidden=true;return}
    canvas.hidden=false;
    const w=innerWidth,h=innerHeight;
    const angle=Math.max(0,t-1.85)*.58-.54;
    const rect=letter.getBoundingClientRect();
    function rest(offset){
      const phase=(t+offset)%15;
      const f=Math.max(0,Math.min(1,(phase-3)/1.9,(10-phase)/1.8));
      return f*f*(3-2*f);
    }
    const landing=rest(0);
    // Follow the paper's perimeter, keeping the reading column clear.
    const edge=v=>v/Math.pow(Math.cos(angle)**8+Math.sin(angle)**8,.125);
    const rx=Math.min(w/2-17,(letter.offsetWidth || Math.min(590,w-32))/2+14);
    const ry=Math.min(h/2-32,(letter.offsetHeight || Math.min(h*.8,820))/2+12);
    const mix=Math.min(1,t/1.85),s=mix*mix*(3-2*mix);
    const destX=w/2+rx*edge(Math.cos(angle)),destY=(letter.hidden?h/2:letter.offsetTop+letter.offsetHeight/2)+ry*edge(Math.sin(angle));
    const x=(wax.left+wax.width/2)*(1-s)+s*destX+30*Math.sin(t*5)*(1-s)+dx*14+Math.sin(t*3)*5;
    const y=(wax.top+wax.height*.35)*(1-s)+s*destY-65*Math.sin(mix*Math.PI)+dy*24+Math.cos(t*3.6)*6;
    const cx=Math.min(w-21,Math.max(21,x+(rect.right-8-x)*landing));
    const cy=Math.min(h-16,Math.max(16,y+(rect.top+rect.height*.28-y)*landing));
    canvas.style.transform='translate3d('+(cx-60)+'px,'+(cy-60)+'px,0)';
    c.clearRect(0,0,120,120);
    for(let i=0;i<7*(1-landing);i++){
      const p=(t*1.4+i/7)%1;
      c.fillStyle='rgba(255,191,140,'+(1-p)+')';
      c.beginPath();c.arc(60+Math.sin(i*7)*20*p,65+46*p,1.9*(1-p),0,7);c.fill();
    }
    const size=(78-36*s)*Math.min(1,t*3);
    prev+=.12*((Math.sin(angle)*-.48+dx*.42+Math.sin(t*3)*.26)-prev);
    const pose=(time,land)=>Math.acos(Math.cos(time*17)*(1-land)+(.46+.35*Math.sin(time*2.8))*land);
    drawButterfly(c,60,60,size,prev*(1-landing)+.53*landing,pose(t,landing));
    other.hidden=t<2.6;
    if(!other.hidden){
      const sit=rest(-1.7);
      const sideX=rect.left+9,sideY=rect.top+rect.height*.72;
      const xx=sideX+(1-sit)*(Math.sin(t*1.4)*18-8+dx*18);
      const yy=sideY+(1-sit)*(Math.cos(t*.68)*rect.height*.32+dy*20);
      other.style.transform='translate3d('+(Math.max(16,xx)-60)+'px,'+(yy-60)+'px,0)';
      second.clearRect(0,0,120,120);
      drawButterfly(second,60,60,36,-.48+Math.sin(t)*.15,pose(t+.23,sit),Math.min(1,(t-2.6)*1.35));
    }
  }
  butterflyFrame=requestAnimationFrame(flight);
}
