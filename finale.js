'use strict';
(() => {
  const finale=$('finale'),canvas=$('heavens'),c=canvas.getContext('2d');
  const heart=$('star-heart'),bond=heart.querySelector('.bond'),surprise=$('surprise');
  const forever=$('forever'),ending=finale.querySelector('.ending');
  let promiseAt=null,automatic=true,infinityBox;
  const tau=Math.PI*2,clamp=n=>Math.max(0,Math.min(1,n));
  let w,h,dpr,box,raf,last,start,elapsed,paused;
  let points=[],bursts=[],eventIndex=0,letters=[],flock=[],beatAt=-Infinity;
  const palette=['#ff80ab','#ffbbcb','#ffde87','#fff1c8','#ffe0e6'];
  // Reuse small light sprites instead of blurring each star each frame.
  const lights=palette.map(color=>{
    const map=document.createElement('canvas');
    map.width=map.height=48;
    const g=map.getContext('2d'),glow=g.createRadialGradient(24,24,0,24,24,24);
    glow.addColorStop(0,'#fff');
    glow.addColorStop(.13,'#fffaf1');
    glow.addColorStop(.2,color);
    glow.addColorStop(.34,color+'85');
    glow.addColorStop(1,color+'00');
    g.fillStyle=glow;g.fillRect(0,0,48,48);
    return map;
  });
  function light(x,y,size,index,alpha=1){
    c.globalAlpha=clamp(alpha);
    c.drawImage(lights[index],x-size/2,y-size/2,size,size);
  }
  function gleam(x,y,r,index){
    c.fillStyle=palette[index];
    c.beginPath();
    c.moveTo(x-r*.72,y);
    c.quadraticCurveTo(x,y,x,y-r);
    c.quadraticCurveTo(x,y,x+r*.72,y);
    c.quadraticCurveTo(x,y,x,y+r);
    c.quadraticCurveTo(x,y,x-r*.72,y);
    c.fill();
  }
  function outline(t){
    const x=Math.sin(t)**3;
    const y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);
    return [x*.48,(2.5-y)*.0298-.148];
  }
  // Cache the wide glow so the steady heartbeat only scales one small texture.
  const halo=document.createElement('canvas'),rim=new Path2D();
  for(let i=0;i<=160;i++)rim.lineTo(...outline(i*tau/160));
  rim.closePath();
  function prepareHalo(){
    const size=Math.min(900,Math.ceil(box.s*dpr*1.2));
    if(halo.width===size && halo.height===size)return;
    halo.width=halo.height=size;
    const g=halo.getContext('2d');
    g.translate(size/2,size/2);g.scale(size/1.2,size/1.2);
    g.lineJoin='round';g.strokeStyle='#ff5591';g.globalCompositeOperation='lighter';
    for(const [width,alpha] of [[.14,.012],[.105,.021],[.078,.036],[.055,.048],[.04,.08],[.027,.11],[.018,.17],[.008,.43]]){
      g.lineWidth=width;g.globalAlpha=alpha;g.stroke(rim);
    }
    g.globalAlpha=.75;g.strokeStyle='#ffe1b7';g.lineWidth=1/box.s;g.stroke(rim);
  }
  function measure(){
    const r=canvas.getBoundingClientRect(),slot=heart.getBoundingClientRect();
    w=r.width;h=r.height;
    dpr=Math.min(devicePixelRatio || 1,effectsQuality.low?1.15:1.75,Math.sqrt(2200000/(w*h)));
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    box={x:slot.left-r.left+slot.width/2,y:slot.top-r.top+slot.height/2,s:slot.width};
    prepareHalo();
    if(!forever.hidden)measureInfinity();
    if(!motion.matches && (!elapsed || elapsed<13800))sampleWords(r);
  }
  // Sample shaped glyphs once per layout. The same particles form the lettering
  // and then converge on the moving centres of the butterfly wings.
  function sampleWords(origin){
    const mask=document.createElement('canvas'),g=mask.getContext('2d',{willReadFrequently:true});
    const targets=[];
    for(const el of document.querySelectorAll('#her-name span,#our-date,.vow p span')){
      const rect=el.getBoundingClientRect(),style=getComputedStyle(el);
      const width=Math.ceil(rect.width),height=Math.ceil(rect.height);
      if(!width || !height)continue;
      mask.width=width*2;mask.height=height*2;g.scale(2,2);
      g.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      g.direction=style.direction;g.textAlign='center';g.fillStyle='white';
      const text=el.textContent;
      const metrics=g.measureText(text);
      const base=(height+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
      g.fillText(text,width/2,base,width);
      const pixels=g.getImageData(0,0,mask.width,mask.height).data;
      const vow=!!el.closest('.vow');
      for(let y=0;y<mask.height;y+=2)for(let x=0;x<mask.width;x+=2){
        if(pixels[(y*mask.width+x)*4+3]<86)continue;
        targets.push({x:rect.left-origin.left+x/2,y:rect.top-origin.top+y/2,vow});
      }
    }
    mask.width=mask.height=1;
    letters=[];
    if(!targets.length)return;
    const names=targets.filter(p=>!p.vow),lines=targets.filter(p=>p.vow);
    const count=effectsQuality.low?1600:w<700?2900:4100;
    for(let i=0;i<count;i++){
      const pool=i<count*.7?names:lines;
      if(!pool.length)continue;
      const point=pool[Math.floor(Math.random()*pool.length)];
      const a=between(0,tau);
      const radius=between(.35,.82);
      letters.push({...point,ox:Math.cos(a)*radius*w,oy:Math.sin(a)*radius*h,
        wait:Math.random(),bend:between(-.32,.32),k:i%5,group:i%flock.length});
    }
  }
  function butterflies(t){
    for(const b of flock){
      const v=clamp((t-11600-b.lag)/betweenFlight);
      b.x=b.fromX*w+Math.sin(b.angle+v*7)*v*w*.14+b.sway*v*w;
      b.y=b.fromY*h-v*v*h*1.15-v*h*.18;
      b.alpha=clamp((v-.08)*5)*clamp((1-v)*6);
    }
  }
  const betweenFlight=4300;
  function lettering(t){
    const lift=t>=11200;
    if(t<1250 || (!lift && t>4900) || t>13800)return;
    if(lift)butterflies(t);
    const fade=lift?clamp((t-11200)/450):clamp((4900-t)/800);
    const scale=Math.min(w,h);
    for(let i=0;i<letters.length;i++){
      const p=letters[i];
      if(!lift && p.vow)continue;
      const v=clamp(lift?(t-11200-p.wait*940)/1340:(t-1250-p.wait*980)/2160);
      if(!v || (lift && v===1))continue;
      const ease=v*v*(3-2*v),arc=scale*p.bend*Math.sin(Math.PI*v);
      const b=flock[p.group];
      const x=lift?p.x+(b.x-p.x)*ease+arc:p.x+p.ox*(1-ease)+arc;
      const y=lift?p.y+(b.y-p.y)*ease-arc*.65:p.y+p.oy*(1-ease)-arc;
      const sparkle=.7+.3*Math.sin(t*.005+p.wait*25);
      const alpha=fade*sparkle*(lift?1-ease:clamp(v*4));
      if(i%6===0)light(x,y,5+5*sparkle,p.k,alpha*.85);
      else{
        c.globalAlpha=alpha;c.fillStyle=palette[p.k];
        c.fillRect(x,y,1.35,1.35);
      }
    }
  }
  function drawFlock(t){
    if(t<11600 || t>17700)return;
    butterflies(t);
    for(const b of flock){
      if(!b.alpha || b.y<-55)continue;
      light(b.x,b.y,b.size*1.8,b.k,b.alpha*.55);
      drawButterfly(c,b.x,b.y,b.size,.45*Math.sin(b.angle+t*.003),b.angle+t*.016,b.alpha);
    }
  }
  function stars(){
    const count=innerWidth<700?380:560;
    return Array.from({length:count},(_,i)=>{
      const t=i/count*tau, [x,y]=outline(t);
      const depth=i%7===0?between(.72,1.18):between(.95,1.05);
      const angle=between(0,tau),radius=between(.35,.88);
      return {
        x:x*depth,y:y*depth,ox:Math.cos(angle)*radius,oy:Math.sin(angle)*radius,
        bend:between(-.28,.28),phase:angle,delay:between(0,.91),
        size:between(3,12),index:i%5===0?2:i%2,major:i%21===0
      };
    });
  }

  function drawHeart(t){
    if(t<3500)return;
    const intensity=1-clamp((t-11200)/1400)+clamp((t-15300)/1400);
    if(!intensity)return;
    const lock=clamp((t-3920)/1300)*intensity;
    // Peaks measured from the bundled heartbeat sample, in milliseconds.
    const hits=motion.matches?[]:[120,450,1340,1650].map(ms=>t-beatAt-ms);
    const pulse=hits.reduce((value,dt)=>Math.max(value,Math.exp(-((dt/105)**2))),0);
    bond.style.transform='scale('+(1+pulse*.24)+')';
    const s=box.s*(1+.045*pulse);
    const x=box.x,y=box.y;
    c.save();c.translate(x,y);
    if(lock){
      for(const dt of hits){
        if(dt<0 || dt>1080)continue;
        const u=dt/1080;
        const radius=s*(1+.35*u);
        c.save();c.scale(radius,radius);
        c.strokeStyle='#ff5a9f';c.globalAlpha=.38*(1-u)*lock;c.lineWidth=(2.4*(1-u)+.3)/radius;
        c.stroke(rim);c.restore();
      }
      c.globalAlpha=lock*(.88+.12*pulse);
      c.drawImage(halo,-s*.6,-s*.6,s*1.2,s*1.2);
      if(!motion.matches){
        for(const side of [-1,1]){
          const angle=side*t*.00085+(side===1?0:Math.PI);
          for(let j=0;j<12;j++){
            const [u,v]=outline(angle-side*j*.019);
            light(u*s,v*s,20-j,side===1?2:1,lock*(1-j/12)*.7);
            if(!j)gleam(u*s,v*s,12+4*Math.sin(t*.006),3);
          }
        }
      }
    }
    for(let i=0;i<points.length;i+=effectsQuality.low?2:1){
      const p=points[i];
      const v=clamp((t-3500-p.delay*500)/1320);
      const ease=v*v*(3-2*v);
      const arc=4*v*(1-v)*p.bend;
      const px=p.ox*w*(1-ease)+p.x*s*ease+arc*s;
      const py=p.oy*h*(1-ease)+p.y*s*ease-arc*s*.8;
      const flash=.5+.5*Math.sin(p.phase*5+t*(.0035+p.delay*.003));
      const bright=clamp((t-3500)/1280)*(.25+.75*flash+.12*pulse)*intensity;
      const size=p.major?11+flash*16:p.size*(.62+flash*.70);
      light(px,py,size,p.index,bright);
      if(p.major)gleam(px,py,size*.48,3);
    }
    c.restore();
  }
  function launch(x,y,color,delay=0,instant=false){
    if(bursts.length>=7 || motion.matches)return;
    const speed=Math.min(w,h)*between(.39,.51);
    const count=effectsQuality.low?66:w<700?92:124;
    const parts=Array.from({length:count},(_,i)=>{
      const [hx,hy]=outline(i*tau/count);
      const r=speed*between(.965,1.035);
      return {vx:r*hx,vy:r*(hy+.12),life:between(1.56,2.12),k:i%4?color:3,phase:between(0,tau)};
    });
    bursts.push({at:elapsed+delay+(instant?0:660),x,y,color,parts,instant});
    if(!raf) schedule();
  }
  function drawFireworks(){
    for(const b of bursts){
      const t=(elapsed-b.at)/1000;
      if(t<-.66)continue;
      if(t<0){
        if(b.instant)continue;
        for(let j=0;j<16;j++){
          const v=1-clamp(1+t/.66-j*.009);
          light(b.x+v*w*.05,b.y+(h-b.y)*v*v,11-j*.42,b.color,1-j/16);
        }
        continue;
      }
      if(t<.32)light(b.x,b.y,64+160*t,b.color,.67*(1-t/.32));
      for(const p of b.parts){
        if(t>p.life)continue;
        const fade=1-t/p.life;
        const d=1-Math.exp(-2.5*t),g=Math.min(w,h)*.052;
        const x=b.x+p.vx*d,y=b.y+p.vy*d+g*t*t;
        const tail=Math.min(d,.25*(1-d));
        c.beginPath();c.moveTo(x,y);
        c.lineTo(x-p.vx*tail,y-p.vy*tail-g*t*.2);
        c.strokeStyle=palette[p.k];c.lineWidth=1.05;
        c.globalAlpha=fade*.84;c.stroke();
        light(x,y,4+fade*6,p.k,fade*(.8+.2*Math.sin(p.phase+t*28)));
      }
    }
    bursts=bursts.filter(b=>elapsed-b.at<2150);
  }
  function beat(){beatAt=elapsed;cue('beat',.32)}
  function measureInfinity(){
    const r=$('infinity').getBoundingClientRect(),origin=canvas.getBoundingClientRect();
    infinityBox={x:r.left+r.width/2-origin.left,y:r.top+r.height/2-origin.top,width:r.width};
  }
  function showPromise(){
    if(promiseAt!==null)return;
    automatic=false;promiseAt=elapsed;bursts=[];stopCues();
    finale.classList.add('eternal');
    ending.inert=true;
    forever.hidden=false;
    finale.setAttribute('aria-labelledby','forever-title');
    measureInfinity();
    if(!motion.matches)cue('bell',.2);
    schedule();
  }
  function leavePromise(){
    promiseAt=null;forever.hidden=true;ending.inert=false;
    finale.classList.remove('eternal');
    forever.classList.remove('promised');
    finale.setAttribute('aria-labelledby','her-name');
  }
  // Two mirrored paths meet at the centre and leave a continuous figure eight.
  function drawInfinity(time){
    const {x,y,width}=infinityBox;
    const scale=width*.448;
    const approach=clamp(time/1950),v=approach*approach*(3-2*approach);
    const traced=clamp((time-1950)/2650);
    const cycle=traced*Math.PI+Math.max(0,time-4600)*.00073;
    const curve=a=>[scale*Math.sin(a),scale*.46*Math.sin(2*a)];
    if(time>=4050 && !forever.classList.contains('promised')){
      forever.classList.add('promised');
      $('forever-title').focus({preventScroll:true});
    }
    c.save();c.translate(x,y);
    for(const sign of [-1,1]){
      const tint=sign===1?2:0;
      c.save();c.scale(sign,1);
      if(traced){
        c.beginPath();c.moveTo(0,0);
        for(let j=1;j<=96;j++)c.lineTo(...curve(Math.PI*traced*j/96));
        c.lineCap='round';c.strokeStyle=palette[tint];
        for(const [thickness,alpha] of [[.125,.035],[.072,.095],[.035,.22],[.012,.9]]){
          c.lineWidth=Math.max(.8,scale*thickness);c.globalAlpha=alpha;c.stroke();
        }
        const n=effectsQuality.low?115:210;
        for(let j=0;j<n*traced;j++){
          const [u,r]=curve(j/n*Math.PI);
          const twinkle=(1+Math.sin(j*12.85+time*.0032))*.5;
          light(u+Math.cos(j*23)*4,r+Math.sin(j*61)*5,3+twinkle*7,j%3?tint:3,.26+.68*twinkle);
          if(j%19===0)gleam(u,r,2+twinkle*7,3);
        }
        for(let j=1;j<18;j++){
          const [u,r]=curve(Math.max(0,cycle-j*.019));
          light(u,r,17-j*.75,tint,1-j/18);
        }
      }
      const [sx,sy]=curve(cycle);
      const px=sx+(1-v)*w*.39,py=sy+sign*Math.sin(v*Math.PI)*scale*.21;
      const flash=1+.23*Math.cos(time*.005)+1.12*Math.exp(-(((time-1950)/220)**2));
      light(px,py,56*flash,tint,clamp(time/600));
      gleam(px,py,13*flash,3);
      c.restore();
    }
    c.restore();
  }
  function reveal(){
    finale.classList.remove('scatter');
    finale.classList.add('show-name','show-verse','show-vow');
    $('skip-show').hidden=true;
  }
  const events=[
    [1320,()=>cue('bell',.2)],
    [3970,()=>finale.classList.add('show-name')],
    [4560,beat],
    [5720,()=>finale.classList.add('show-verse')],
    [7060,beat],[9560,beat],
    [11200,()=>{finale.classList.add('scatter');cue('bell',.3)}],
    [12600,()=>launch(w*.26,h*.34,0)],
    [13200,()=>cue('fireworks',.52)],
    [13580,()=>launch(w*.74,h*.26,2)],
    [14250,()=>launch(w*.5,h*.46,0)],
    [15020,()=>launch(w*.19,h*.22,2)],
    [15500,()=>launch(w*.82,h*.23,1)],
    [16000,reveal],[16250,beat]
  ];
  function schedule(){if(!raf && !document.hidden)raf=requestAnimationFrame(render)}
  function render(now){
    if(stage!=='finale'){raf=0;return}
    const settled=elapsed>=19100 && !bursts.length;
    const fps=effectsQuality.low?(settled?19:26):(settled?24:40);
    if(last && now-last<1000/fps-1){raf=requestAnimationFrame(render);return}
    last=now;
    elapsed=motion.matches?19000:now-start;
    if(motion.matches){
      eventIndex=events.length;bursts=[];
      reveal();
    }
    while(eventIndex<events.length && elapsed>=events[eventIndex][0])events[eventIndex++][1]();
    if(automatic && !motion.matches && elapsed>=25200 && !bursts.length)showPromise();
    if(promiseAt===null && !motion.matches && elapsed>=18750 && elapsed-beatAt>=2500){
      beatAt=elapsed;
      cue('beat',.18);
    }
    c.clearRect(0,0,w+1,h+1);
    c.globalCompositeOperation='lighter';
    if(promiseAt!==null)drawInfinity(motion.matches?5500:elapsed-promiseAt);
    else{
      lettering(elapsed);
      drawHeart(elapsed);
      drawFlock(elapsed);
    }
    drawFireworks();
    raf=0;
    if(!motion.matches)schedule();
  }
  function begin(){
    clearTimeout(surpriseTimer);
    bookmark.store();
    leavePromise();automatic=true;elapsed=0;
    $('promise').hidden=false;
    stopCues();unlockSounds();
    startedAudio();
    stage='finale';
    pulsePaper();
    updateSound();
    document.body.classList.add('finale-active');
    letter.inert=true;
    $('moon').disabled=true;
    $('whisper').hidden=true;
    finale.hidden=false;
    finale.classList.remove('show-name','show-vow','show-verse','scatter','instant');
    $('skip-show').hidden=motion.matches;
    $('her-name').focus({preventScroll:true});
    flock=Array.from({length:24},(_,i)=>({
      fromX:between(.16,.84),fromY:between(.36,.78),angle:between(0,tau),k:i%5,
      lag:between(0,1350),sway:between(-.35,.35),size:between(22,53),alpha:0
    }));
    measure();
    start=performance.now();elapsed=0;last=0;paused=0;beatAt=-Infinity;
    points=stars();eventIndex=0;bursts=[];
    schedule();
  }
  function startedAudio(){
    scoreRamp(scoreGain?.gain.value ?? music.volume,0,1.55);
  }
  $('skip-show').onclick=()=>{
    automatic=false;
    eventIndex=events.length;bursts=[];beatAt=-Infinity;stopCues();
    start=performance.now()-19100;
    finale.classList.add('instant');
    reveal();schedule();$('again').focus({preventScroll:true});
  };
  function back(){
    if(stage!=='finale')return;
    cancelAnimationFrame(raf);raf=0;
    stopCues();
    stage='read';
    leavePromise();
    updateSound();
    finale.hidden=true;
    document.body.classList.remove('finale-active');
    $('moon').disabled=false;
    letter.inert=false;
    canvas.width=canvas.height=1;
    halo.width=halo.height=1;
    points=[];bursts=[];letters=[];flock=[];
    scoreRamp(0,quietReading() ? .12 : .4,1);
    pulsePaper();
    releaseButterfly(true);
    surprise.focus({preventScroll:true});
  }
  surprise.onclick=begin;
  $('again').onclick=begin;
  $('return').onclick=back;
  $('promise').onclick=showPromise;
  $('letter-back').onclick=back;
  $('heart-back').onclick=()=>{
    leavePromise();
    beatAt=-Infinity;
    measure();schedule();
    $('promise').focus({preventScroll:true});
  };
  finale.addEventListener('click',e=>{
    if(e.target.closest('button') || elapsed<3750 || motion.matches)return;
    if(!raf) elapsed=performance.now()-start;
    launch(e.clientX,e.clientY,Math.random()<.5?0:2,0,true);
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')back()});
  for(const event of ['resize','qualitychange'])window.addEventListener(event,()=>{
    if(stage==='finale'){measure();schedule()}
  });
  document.addEventListener('visibilitychange',()=>{
    if(stage!=='finale')return;
    if(document.hidden){
      paused=performance.now();cancelAnimationFrame(raf);raf=0;
    }else if(paused){
      start+=performance.now()-paused;paused=0;schedule();
    }
  });
})();
