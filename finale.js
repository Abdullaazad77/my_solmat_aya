'use strict';
(() => {
  const finale=$('finale'),canvas=$('heavens'),c=canvas.getContext('2d');
  const heart=$('star-heart'),surprise=$('surprise');
  const tau=Math.PI*2,clamp=n=>Math.max(0,Math.min(1,n));
  let w,h,dpr,box,raf,last,start,elapsed,paused;
  let points=[],bursts=[],eventIndex=0;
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
  function measure(){
    const r=canvas.getBoundingClientRect(),slot=heart.getBoundingClientRect();
    w=r.width;h=r.height;
    dpr=Math.min(devicePixelRatio || 1,1.75,Math.sqrt(2200000/(w*h)));
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    box={x:slot.left+slot.width/2,y:slot.top+slot.height/2,s:slot.width};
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
    const lock=clamp((t-2850)/1100);
    const s=box.s*(1+.017*Math.sin((t-3100)*.0038)*lock);
    const x=box.x,y=box.y;
    c.save();c.translate(x,y);
    if(lock){
      c.beginPath();
      for(let i=0;i<=140;i++){
        const [px,py]=outline(i*tau/140);
        c.lineTo(px*s,py*s);
      }
      c.closePath();
      c.lineJoin='round';
      c.strokeStyle='#ff5591';
      for(const [width,alpha] of [[s*.14,.012],[s*.105,.021],[s*.078,.036],[s*.055,.048],[s*.04,.08],[s*.027,.11],[s*.018,.17],[s*.008,.43]]){
        c.lineWidth=width;c.globalAlpha=lock*alpha;c.stroke();
      }
      c.globalAlpha=lock*.75;c.strokeStyle='#ffe1b7';c.lineWidth=1;c.stroke();
    }
    for(const p of points){
      const v=clamp((t-600-p.delay*1000)/2440);
      const ease=v*v*(3-2*v);
      const arc=4*v*(1-v)*p.bend;
      const px=p.ox*w*(1-ease)+p.x*s*ease+arc*s;
      const py=p.oy*h*(1-ease)+p.y*s*ease-arc*s*.8;
      const flash=.55+.45*Math.sin(p.phase*5+t*.0045);
      const bright=clamp((t-500)/1100)*(.4+.6*flash);
      const size=p.major?17+flash*10:p.size*(.67+flash*.55);
      light(px,py,size,p.index,bright);
      if(p.major)gleam(px,py,size*.48,3);
    }
    c.restore();
  }
  function launch(x,y,color,delay=0,instant=false){
    if(bursts.length>=7 || motion.matches)return;
    const speed=Math.min(w,h)*between(.245,.32);
    const count=w<700?64:88;
    const parts=Array.from({length:count},(_,i)=>{
      const a=i*tau/count+between(-.025,.025);
      const r=speed*(i%3 ? between(.8,1.1) : between(.32,.65));
      return {vx:r*Math.cos(a),vy:r*Math.sin(a),life:between(1.25,2.12),k:i%3?color:3,phase:between(0,tau)};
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
        const d=1-Math.exp(-1.7*t),g=Math.min(w,h)*.074;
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
  const events=[
    [3700,()=>{finale.classList.add('show-name');cue('bell',.42)}],
    [4110,()=>launch(w*.16,h*.21,0)],
    [4600,()=>cue('fireworks',.6)],
    [4720,()=>launch(w*.81,h*.17,2)],
    [5650,()=>launch(w*.9,h*.42,1)],
    [6580,()=>launch(w*.1,h*.43,2)],
    [7200,()=>launch(w*.69,h*.12,0)],
    [7720,()=>finale.classList.add('show-vow')]
  ];
  function schedule(){if(!raf && !document.hidden)raf=requestAnimationFrame(render)}
  function render(now){
    if(stage!=='finale'){raf=0;return}
    if(last && now-last<1000/60-1){raf=requestAnimationFrame(render);return}
    last=now;
    elapsed=motion.matches?11000:now-start;
    if(motion.matches){
      eventIndex=events.length;bursts=[];
      finale.classList.add('show-name','show-vow');
    }
    while(eventIndex<events.length && elapsed>=events[eventIndex][0])events[eventIndex++][1]();
    c.clearRect(0,0,w+1,h+1);
    c.globalCompositeOperation='lighter';
    drawHeart(elapsed);
    drawFireworks();
    raf=0;
    if(elapsed<10800 || bursts.length)schedule();
  }
  function begin(){
    stopCues();unlockSounds();
    startedAudio();
    stage='finale';
    document.body.classList.add('finale-active');
    letter.inert=true;
    $('moon').disabled=true;
    $('whisper').hidden=true;
    finale.hidden=false;
    finale.classList.remove('show-name','show-vow');
    $('her-name').focus({preventScroll:true});
    measure();
    start=performance.now();elapsed=0;last=0;paused=0;
    points=stars();eventIndex=0;bursts=[];
    schedule();
  }
  function startedAudio(){
    if(!music.muted){
      music.currentTime=10;
      scoreRamp(.22,.72,4.3);
      playMusic();
      cue('bell',.28);
    }
  }
  function back(){
    if(stage!=='finale')return;
    cancelAnimationFrame(raf);raf=0;
    stopCues();
    stage='read';
    finale.hidden=true;
    document.body.classList.remove('finale-active');
    $('moon').disabled=false;
    letter.inert=false;
    canvas.width=canvas.height=1;
    points=[];bursts=[];
    surprise.focus({preventScroll:true});
  }
  surprise.onclick=begin;
  $('again').onclick=begin;
  $('return').onclick=back;
  finale.addEventListener('click',e=>{
    if(e.target.closest('button') || elapsed<3750 || motion.matches)return;
    if(!raf) elapsed=performance.now()-start;
    launch(e.clientX,e.clientY,Math.random()<.5?0:2,0,true);
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')back()});
  window.addEventListener('resize',()=>{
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
