'use strict';

const memories={date:'2021-08-10',photos:JSON.parse($('album-data').textContent)};
function refreshMemories(){renderMemories(memories)}
refreshMemories();

// Safari needs a user gesture before the mixer and the media element start.
let mixer,scoreGain,effectsGain;
const decoded = {}, playingCues = new Set();
function unlockSounds(){
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  if (mixer) {
    if(mixer.state!=='running') mixer.resume().catch(()=>{});
    return;
  }
  try {
    mixer = new AudioEngine();
    mixer.resume().catch(()=>{});
    effectsGain = mixer.createGain();
    effectsGain.connect(mixer.destination);
    if (location.protocol!=='file:' || music.src.startsWith('data:')) {
      scoreGain = mixer.createGain();
      scoreGain.gain.value = .55;
      scoreGain.connect(mixer.destination);
      mixer.createMediaElementSource(music).connect(scoreGain);
      music.volume=1;
    }
    for (const [name,src] of Object.entries(samples)){
      const raw=atob(src.split(',')[1]), bytes=new Uint8Array(raw.length);
      for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
      decoded[name]=mixer.decodeAudioData(bytes.buffer).catch(()=>null);
    }
  } catch { /* Media element playback remains available without the mixer. */ }
}
function setEffectsMuted(muted){
  if (effectsGain) effectsGain.gain.value=muted?0:1;
  if (muted) stopCues();
}
function stopCues(){
  for(const src of playingCues) src.stop();
  playingCues.clear();
}
async function cue(name,volume){
  if (!mixer || music.muted || !effectsGain || document.hidden) return;
  const start=performance.now();
  const buffer=await decoded[name];
  if(!buffer || music.muted || document.hidden || performance.now()-start>800) return;
  const voice=mixer.createBufferSource(),gain=mixer.createGain();
  voice.buffer=buffer;
  gain.gain.value=volume;
  voice.connect(gain).connect(effectsGain);
  playingCues.add(voice);
  voice.onended=()=>{playingCues.delete(voice);gain.disconnect();voice.disconnect()};
  voice.start();
}
let volumeFrame;
function scoreRamp(from,to,time){
  if(!scoreGain){
    cancelAnimationFrame(volumeFrame);
    const start=performance.now();
    const fade=now=>{
      const t=Math.min(1,Math.max(0,(now-start)/(time*1000)));
      music.volume=from+(to-from)*t;
      if(t<1)volumeFrame=requestAnimationFrame(fade);
    };
    volumeFrame=requestAnimationFrame(fade);
    return;
  }
  const now=mixer.currentTime,level=scoreGain.gain;
  level.cancelScheduledValues(now);
  level.setValueAtTime(from,now);
  level.linearRampToValueAtTime(to,now+time);
}
function initialVolume(){scoreRamp(.08,quietReading() ? .12 : .39,4)}
function swell(){scoreRamp(scoreGain?.gain.value ?? music.volume,quietReading() ? .12 : .69,2.35)}
document.addEventListener('visibilitychange',()=>{if(document.hidden) stopCues()});

const whisper=$('whisper');
let whisperTimer;
function messageInSky(text){
  clearTimeout(whisperTimer);
  whisper.textContent=text;
  whisper.hidden=false;
  whisperTimer=setTimeout(()=>whisper.hidden=true,4200);
}
const thoughts=[
  'يا اية، حتى القمر يعرف كم أحبّكِ.',
  'منذ أن عرفتكِ، صار لكلّ أغنية معنى.',
  'أنتِ أوّل من أودّ أن أخبره بفرحتي.',
  'كلّ أمنية تمنّيتها تحت هذا القمر كانت أنتِ.',
  'أحبّ فيكِ أنّ ضحكتكِ تصلني قبل صوتكِ.',
  'أينما كنتِ، هناك بيتي.'
];
const thoughtsEn=[
  'Aya, even the moon knows how much I love you.',
  'Since I met you, every song has meant something to me.',
  'When something makes me happy, you’re the first person I want to tell.',
  'Every wish I’ve made under this moon has been for you.',
  'I love how I can hear your smile before you even speak.',
  'Wherever you are, I’m home.'
];
let previous=-1;
$('moon').onclick=()=>{
  previous=(previous+1+Math.floor(Math.random()*(thoughts.length-1)))%thoughts.length;
  messageInSky(tr(thoughts,thoughtsEn)[previous]);
  const rect=$('moon').getBoundingClientRect();
  sparkle(rect.left+rect.width/2,rect.top+rect.height/2);
  unlockSounds();
  cue('bell',.24);
};
const constellation=$('constellation');
for(const point of constellation.querySelector('path').getAttribute('d').matchAll(/(\d+) (\d+)/g)){
  const star=document.createElementNS('http://www.w3.org/2000/svg','circle');
  star.setAttribute('cx',point[1]);star.setAttribute('cy',point[2]);
  star.setAttribute('r',between(1.4,2.7));
  constellation.append(star);
}

document.addEventListener('pointerdown',e=>{
  if(motion.matches || quietReading() || e.target.closest('dialog,#finale,button,a,#reading-pane'))return;
  if(!baseline)shift(2*e.clientX/innerWidth-1,2*e.clientY/innerHeight-1);
  const x=e.clientX,y=e.clientY;
  sparkle(x,y);
  for(let i=0;i<6;i++){
    const petal=addEffect('touches',i%2?'kiss':'kiss rose',x+'px',y+'px',between(1.25,2.1),{
      '--drift-x':between(-82,82)+'px','--drift-y':between(64,158)+'px','--spin':between(-130,130)+'deg'
    });
    if(i%2)petal.textContent='♥';
  }
},{passive:true});
