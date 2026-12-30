'use strict';
const intro = $('intro'), openButton = $('open'), letter = $('letter');
const action = $('action'), sound = $('sound'), music = $('music');
const paragraphs = [...$('words').querySelectorAll('p')];
const words = $('words');
const pane = $('reading-pane'),follow=$('follow');
let following=true, nextTurn=0;
function trackReading(){
  const total=pane.scrollHeight-pane.clientHeight;
  $('read-progress').style.transform='scaleX('+(total>0?Math.min(1,(pane.scrollTop+pane.clientHeight)/pane.scrollHeight):1)+')';
}
pane.addEventListener('scroll',trackReading,{passive:true});
function pauseFollowing(){
  if(stage!=='writing')return;
  following=false;
  follow.hidden=false;
}
for(const event of ['touchmove','wheel','keydown'])pane.addEventListener(event,pauseFollowing,{passive:true});
function followLine(y,jump=false){
  if(!following || (!jump && y<nextTurn))return;
  const height=pane.clientHeight;
  if(jump || y>pane.scrollTop+height-32){
    const top=Math.max(0,Math.min(pane.scrollHeight-height,y-height*.49));
    pane.scrollTo({top,behavior:jump?'auto':'smooth'});
    nextTurn=top+height-32;
  }
}
follow.onclick=()=>{
  following=true;
  follow.hidden=true;
  followLine(steps[position-1]?.y||0,true);
};
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ar') : null;
let stage = 'sealed';
let timer, steps, position = 0, loopTimeout;

// Audio always starts as a direct consequence of a tap.
music.volume = .55;
function updateSound() {
  setEffectsMuted(music.muted);
  const ended = music.ended && stage !== 'sealed' && stage !== 'finale';
  sound.classList.toggle('ended', ended);
  sound.classList.toggle('playing', !music.paused && !music.muted);
  sound.setAttribute('aria-pressed', String(!music.muted && !ended));
  sound.title = ended ? tr('إعادة اللحن','Replay music') : music.muted ? tr('تشغيل الصوت','Unmute') : tr('كتم الصوت','Mute');
  sound.setAttribute('aria-label', ended ? sound.title : tr('الصوت','Sound'));
}
function playMusic() {
  music.play().catch(error => {
    if (error.name === 'AbortError') return;
    music.muted = true;
    updateSound();
  });
}
for (const name of ['play','pause','ended','volumechange']) music.addEventListener(name,updateSound);
sound.onclick = () => {
  unlockSounds();
  if (stage !== 'sealed' && stage !== 'finale' && (music.ended || music.paused)) {
    music.muted = false;
    playMusic();
  } else {
    music.muted = !music.muted;
  }
  updateSound();
};
let resumeAudio = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resumeAudio = !music.paused && !music.muted;
    music.pause();
  } else if (resumeAudio && stage !== 'sealed') {
    resumeAudio = false;
    playMusic();
  }
});

// Keep the fully shaped Arabic words in place. Reveal one grapheme at a
// time along each rendered line so ligatures never jump to the next row.
function writingSteps() {
  // Measure the flat sheet. Screen rectangles otherwise include the phone tilt.
  letter.classList.add('measuring');
  const sequence = [];
  const range = document.createRange();
  const origin = words.getBoundingClientRect();
  for (const p of paragraphs) {
    const walker = document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
    const box = p.getBoundingClientRect();
    const lineHeight = parseFloat(getComputedStyle(p).lineHeight);
    let node;
    while ((node=walker.nextNode())) {
      const parts = segmenter ? Array.from(segmenter.segment(node.data), x=>x.segment)
        : node.data.match(/.\p{Mark}*/gu);
      let offset = 0;
      for (const part of parts) {
        range.setStart(node,offset);
        offset += part.length;
        range.setEnd(node,offset);
        const rect = range.getBoundingClientRect();
        const row = Math.max(0,Math.floor((rect.top + rect.height/2 - box.top)/lineHeight));
        const top = row*lineHeight;
        const bottom = top + lineHeight;
        const x = Math.max(0,(english?rect.right:rect.left)-box.left);
        const edge = row === 0 ? -8 : top;
        const clip = english
          ? 'polygon(-8px -8px,105% -8px,105% '+edge+'px,'+x+'px '+edge+'px,'+x+'px '+bottom+'px,-8px '+bottom+'px)'
          : 'polygon(-8px -8px,105% -8px,105% '+bottom+'px,'+x+'px '+bottom+'px,'+x+'px '+edge+'px,-8px '+edge+'px)';
        const last = offset === node.length && node === (p.lastChild.firstChild || p.lastChild);
        if(p.classList.contains('signed')){
          // Trace the shaped ink in small strokes, preserving joined Arabic letters.
          const up=/[الكدAldth]/.test(part);
          const strokes=6;
          for(let i=1;i<=strokes;i++){
            const f=i/strokes;
            const nib=english?rect.left+rect.width*f:rect.right-rect.width*f;
            const lift=Math.sin(f*Math.PI)*(up ? .27 : .1);
            sequence.push({p,clip:english?'inset(-6px '+(box.right-nib)+'px -6px -6px)':'inset(-6px -6px -6px '+(nib-box.left)+'px)',
              x:nib-origin.left,y:box.top-origin.top+lineHeight*(row+.58-lift+.05*Math.sin(f*6.28)),
              pen:true,visible:false,pause:last && i===strokes?600:up?32:23});
          }
          continue;
        }
        sequence.push({
          p,clip:last ? 'none' : clip,
          chime:offset===part.length && (node.parentElement.tagName==='EM' || p.classList.contains('signature')),
          visible: part.trim().length > 0 && rect.width > 0,
          x:english ? rect.right-origin.left+1 : rect.left-origin.left-5,
          y:box.top-origin.top+top+lineHeight*.6,
          pause: last ? 390 : /[،.؛,;?!]/.test(part) ? 180 : p.classList.contains('signed') ? 110 : part === ' ' ? 30 : english?36:48
        });
      }
    }
  }
  letter.classList.remove('measuring');
  return sequence;
}
function finish(complete=false) {
  clearTimeout(timer);
  const auto=complete && following && !quietReading() && !motion.matches;
  // Keep the score available through the last line and its fade, even at a loop boundary.
  if(auto)loopTimeout=setTimeout(()=>music.loop=false,7500);
  else music.loop=false;
  follow.hidden=true;
  const before=letter.getBoundingClientRect().top;
  stage = 'read';
  $('pen-nib').style.opacity='0';
  $('ink-sparks').replaceChildren();
  words.style.removeProperty('--pen');
  for (const p of paragraphs) p.style.clipPath = '';
  letter.classList.add('finished');
  action.querySelector('span').textContent = tr('من البداية','Start over');
  $('save').hidden = false;
  $('surprise').hidden = false;
  if(complete && following)pane.scrollTop=pane.scrollHeight;
  trackReading();
  const dy=before-letter.getBoundingClientRect().top;
  if(dy && !motion.matches && letter.animate){
    letter.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],
      {duration:470,easing:'cubic-bezier(.2,.72,.24,1)'});
  }
  swell();
  cascade();
  if(auto)queueSurprise();
  bookmark.store();
}
function ink(step) {
  step.p.style.clipPath = step.clip;
  const nib=$('pen-nib');
  nib.style.opacity=step.pen && !quietReading()?'1':'0';
  if(step.pen)nib.style.transform='translate3d('+(step.x-1)+'px,'+(step.y-34)+'px,0) rotate('+Math.sin(step.x*.27)*6+'deg)';
  words.style.setProperty('--pen-x',step.x+'px');
  words.style.setProperty('--pen-y',step.y+'px');
  words.style.setProperty('--pen',step.pause > 300 ? '0' : '.85');
}
function writeNext() {
  if (stage !== 'writing') return;
  if($('reader').open || document.hidden){timer=setTimeout(writeNext,180);return}
  if (motion.matches) return finish();
  if (position >= steps.length) return finish(true);
  const step = steps[position++];
  followLine(step.y);
  ink(step);
  if (step.chime && !quietReading()) {
    cue('bell',.28);
    if (step.p.classList.contains('signature')) swell();
  }
  if (step.visible) pinkInk(step.x,step.y,step.clip === 'none');
  timer = setTimeout(writeNext,step.pause/Number($('speed').value));
}
function reflow() {
  trackReading();
  if (stage !== 'writing') return;
  $('ink-sparks').replaceChildren();
  steps = writingSteps();
  const current = steps[position-1];
  if (current){ink(current);followLine(current.y,true)}
}
if ('ResizeObserver' in window) {
  const resize=new ResizeObserver(reflow);
  resize.observe(words);resize.observe(pane);
}
else window.addEventListener('resize',reflow);

async function unfold() {
  const sheet = $('sheet'), flap = $('flap');
  const ease = 'cubic-bezier(.25,.75,.2,1)';
  intro.classList.add('opening');
  cue('paper',.46);
  const wax = document.querySelector('.seal').getBoundingClientRect();
  sparkle(wax.left+wax.width/2,wax.top+wax.height/2,true);
  const lift = flap.animate([
    {transform:'perspective(1100px) rotateX(0deg)'},
    {transform:'perspective(1100px) rotateX(180deg)'}
  ],{delay:280,duration:720,easing:'ease-in-out',fill:'forwards'});
  await lift.finished;
  flap.style.zIndex = '-1';
  releaseButterfly();
  const slide = sheet.animate([
    {transform:'translateY(0)'},{transform:'translateY(-116%)'}
  ],{duration:860,easing:ease,fill:'forwards'});
  await slide.finished;
  const start = sheet.getBoundingClientRect();
  const origin = intro.getBoundingClientRect();
  Object.assign(intro.style,{position:'fixed',transform:'none',left:origin.left+'px',
    top:origin.top+'px',width:origin.width+'px'});
  letter.classList.add('revealing');
  letter.hidden = false;
  sheet.style.visibility = 'hidden';
  const end = letter.getBoundingClientRect();
  const dx = start.left-end.left, dy = start.top-end.top;
  const fade = intro.animate([{opacity:1},{opacity:0,transform:'translateY(10vh)'}],
    {duration:530,fill:'forwards'});
  const expand = letter.animate([
    {transformOrigin:'0 0',transform:'translate('+dx+'px,'+dy+'px) scale('+start.width/end.width+','+start.height/end.height+')'},
    {transformOrigin:'0 0',transform:'none'}
  ],{duration:795,easing:ease});
  await expand.finished;
  intro.hidden = true;
  for (const animation of [lift,slide,fade]) animation.cancel();
  sheet.style.visibility = '';
  flap.style.zIndex = '';
  intro.removeAttribute('style');
}

openButton.onclick=()=>openLetter(false);
async function openLetter(resuming) {
  if (stage !== 'sealed') return;
  if(!resuming)bookmark.reset();
  $('resume').hidden=true;
  openButton.disabled = true;
  $('whisper').hidden=true;
  document.body.classList.add('reading');
  stage = 'opening';
  requestTiltOnOpen();
  unlockSounds();
  initialVolume();
  music.loop=true;
  music.currentTime = 0;
  if (!music.muted) playMusic();
  for (const p of paragraphs) p.style.clipPath = 'inset(100%)';
  try {
    if (!resuming && !motion.matches && intro.animate) {
      if(!quietReading())cue('beat',.34);
      intro.classList.add('anticipate');
      await new Promise(resolve=>setTimeout(resolve,1120));
      intro.classList.remove('anticipate');
      await unfold();
    }
  } finally {
    intro.hidden = true;
    intro.classList.remove('opening');
    letter.hidden = false;
    letter.classList.remove('revealing');
    $('greeting').focus({preventScroll:true});
    stage = 'writing';
    position = 0;
    nextTurn=0;
    following=true;
    pane.scrollTop=0;
    trackReading();
    pulsePaper();
    if(resuming)releaseButterfly(true);
    if (!window.CSS?.supports('clip-path','inset(10%)')) finish();
    else {
      if(!motion.matches)steps=writingSteps();
      if(resuming)bookmark.restore();
      if(stage==='writing')writeNext();
    }
  }
};
action.onclick = () => {
  if (stage === 'writing') return finish();
  if (stage !== 'read') return;
  stage = 'sealed';
  bookmark.reset();
  pulsePaper();
  clearTimeout(loopTimeout);
  music.pause();
  stopCues();
  music.currentTime = 0;
  updateSound();
  letter.hidden = true;
  document.body.classList.remove('reading');
  letter.classList.remove('finished');
  $('save').hidden = true;
  $('surprise').hidden = true;
  action.querySelector('span').textContent = tr('عرض الرسالة كاملة','Read the full letter');
  intro.hidden = false;
  openButton.disabled = false;
  openButton.focus({preventScroll:true});
};
