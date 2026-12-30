'use strict';
let english=false;
const tr=(ar,en)=>english?en:ar;
const $ = id => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const between = (a,b) => a + Math.random() * (b-a);
const quietReading=()=>document.body.classList.contains('quiet') && document.body.classList.contains('reading') && !document.body.classList.contains('finale-active');

function addEffect(layer, type, x, y, seconds, properties) {
  const el = document.createElement('i');
  el.className = type;
  el.style.left = x;
  el.style.top = y;
  el.style.setProperty('--time', seconds+'s');
  for (const [key,value] of Object.entries(properties)) el.style.setProperty(key,value);
  $(layer).append(el);
  if (type !== 'star' && type !== 'star bright') {
    el.onanimationend = () => el.remove();
    setTimeout(() => el.remove(), seconds*1000+400);
  }
  return el;
}

function meteor(x,y) {
  addEffect('trails','meteor', x+'%', y+'%', between(1.35,1.95), {
    '--tilt': -between(18,32)+'deg'
  });
}
function cascade() {
  if (motion.matches || document.hidden || quietReading()) return;
  meteor(79,6);
  setTimeout(() => meteor(42,13),380);
  setTimeout(() => meteor(98,14),810);
}

function sparkle(x,y,large=false) {
  if (motion.matches || document.hidden) return;
  const reach = large ? Math.min(innerWidth*.6,370) : 80;
  for (let i=0; i<(large ? 32 : 9); i++) {
    const angle = between(0,2*Math.PI);
    const radius = reach*between(.4,1);
    const dot = addEffect('trails','mote',x+'px',y+'px',large ? between(1.7,3) : between(.8,1.6),{
      '--dx': radius*Math.cos(angle)+'px',
      '--dy': radius*Math.sin(angle)-reach*.5+'px',
      '--tilt': between(-40,40)+'deg',
      'font-size': between(10,large ? 27 : 18)+'px'
    });
    dot.textContent = i%3 ? '✦' : '♥';
    if (!(i%3)) dot.style.color = '#ffa7b9';
  }
}

// Coordinates are relative to the text, so sparks follow line breaks and scroll.
function pinkInk(x, y, endOfLine) {
  if (motion.matches || document.hidden || quietReading()) return;
  const count = effectsQuality.low ? (endOfLine ? 2 : 1) : (endOfLine ? 5 : 2);
  for (let i=0; i<count; i++) {
    const flare = i === 0 || (endOfLine && i === 3);
    const size = flare ? between(7,12) : between(2,4);
    const dx = between(-36,25);
    const dy = -between(23,58);
    addEffect('ink-sparks',flare ? 'spark flare' : 'spark',
      (x+2)+'px',(y+1)+'px',between(.52,.87),{
        '--size': size+'px',
        '--mid-x': (dx*.55-size/2)+'px',
        '--mid-y': (dy*.62-size/2)+'px',
        '--dx': dx+'px','--dy': dy+'px',
        color: flare ? '#ff438b' : '#f87bad'
      });
  }
}

function fallingPetal(initial=false) {
  const size = between(7,16);
  const duration = between(10,19);
  addEffect('petals','petal',between(5,120)+'%','0px',duration,{
    width:size+'px',height:size*1.55+'px',
    'animation-delay':initial ? -between(0,duration*.88)+'s' : '0s'
  });
}

function startSky() {
  for (let i=0;i<Math.min(86,Math.round(innerWidth/9));i++) {
    const bright = i%6===0;
    addEffect('stars',bright?'star bright':'star',between(1,99)+'%',between(1,69)+'%',between(1.7,4.5),{
      '--size':(bright ? between(2,3.1) : between(1,1.9))+'px',
      'animation-delay':-between(1,5)+'s'
    });
  }
  if(!motion.matches) {
    for(let i=0;i<8;i++) fallingPetal(true);
  }
  function repeat(fn,wait,min,max) {
    setTimeout(()=>{
      if(!motion.matches && !document.hidden && !quietReading() && !document.body.classList.contains('finale-active')) fn();
      repeat(fn,between(min,max),min,max);
    },wait);
  }
  repeat(()=>meteor(between(38,98),between(2,27)),3600,3400,5600);
  repeat(()=>fallingPetal(),1100,1250,2350);
  if(!motion.matches) setTimeout(()=>meteor(72,5),470);
}

// One reusable fine grain tile for all the stationery.
const grain=document.createElement('canvas');
grain.width=grain.height=128;
const ctx=grain.getContext('2d');
const pixels=ctx.createImageData(128,128);
for(let i=0;i<pixels.data.length;i+=4) {
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=Math.random()*255;
  pixels.data[i+3]=190;
}
ctx.putImageData(pixels,0,0);
document.documentElement.style.setProperty('--grain','url('+grain.toDataURL()+')');
startSky();
