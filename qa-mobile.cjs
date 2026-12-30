// Node 22+, no packages. Example: node qa-mobile.cjs 390x844 844x390 --name=before --file=Love.html
// --initial stops before tapping. --at=1450 controls mid-animation capture. --reduced requests less motion.
// --effects checks the moon and writing sparks. Run again with --reduced to verify suppression.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const args = process.argv.slice(2);
const flag = key => args.includes('--' + key);
const option = (key, fallback) => args.find(s => s.startsWith('--' + key + '='))?.split('=')[1] ?? fallback;
const sizes = args.filter(s => /^\d+x\d+$/.test(s));
if (!sizes.length) sizes.push('390x844', '844x390');
const executable = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
  .flatMap(s => [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map(p => path.join(p,s))).find(p => fs.existsSync(p));
const file = option('file','index.html');
if (!executable || !['Love.html','index.html'].includes(file)) throw Error('Expected Chrome or Edge and index.html or Love.html');
let url = pathToFileURL(path.join(__dirname,file)).href;
const output = fs.mkdtempSync(path.join(os.tmpdir(),'letter-shots-'));
const name = option('name','page').replace(/[^a-z0-9_-]/gi,'');
console.log('Screenshots',output);

async function connect(port) {
  const [tab] = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  const pending = new Map();
  let next = 0;
  await new Promise((ok,fail) => { ws.onopen=ok; ws.onerror=fail; });
  ws.onmessage = ({data}) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error(msg.params.exceptionDetails.exception?.description);
      process.exitCode = 1;
    }
    pending.get(msg.id)?.(msg);
  };
  function send(method,params={}) {
    return new Promise((ok,fail) => {
      const id = ++next;
      const t = setTimeout(() => fail(Error('Timeout: '+method)), 12000);
      pending.set(id, msg => {
        pending.delete(id); clearTimeout(t);
        msg.error ? fail(Error(msg.error.message)) : ok(msg.result);
      });
      ws.send(JSON.stringify({id,method,params}));
    });
  }
  await send('Runtime.enable');
  await send('Page.enable');
  return {send, ws};
}

async function test(send, size) {
  const [width,height] = size.split('x').map(Number);
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  async function waitFor(expression,attempts=100) {
    for(let i=0;i<attempts;i++){
      if(await evaluate(expression)) return;
      await delay(80);
    }
    throw Error('No match: '+expression);
  }
  async function capture(stage) {
    const shot = await send('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(output,[name,size,stage].join('-')+'.png'),Buffer.from(shot.data,'base64'));
  }
  async function tap(id) {
    const point = await evaluate(`(() => {
      const el=document.getElementById('${id}');
      el.scrollIntoView({block:'nearest',behavior:'instant'});
      const r=el.getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await delay(80);
  }
  if(!flag('native'))await send('Emulation.setDeviceMetricsOverride',{mobile:width<1000,width,height,deviceScaleFactor:Number(option('dpr',1))});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true});
  if(flag('icons')){
    const svg=fs.readFileSync(path.join(__dirname,'heart.svg')).toString('base64');
    for(const size of [180,192,512]){
      const data=await evaluate(`(async()=>{
        const img=new Image();img.src='data:image/svg+xml;base64,${svg}';await img.decode();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=${size};
        canvas.getContext('2d').drawImage(img,0,0,${size},${size});
        return canvas.toDataURL().split(',')[1];
      })()`);
      fs.writeFileSync(path.join(__dirname,size===180?'apple-touch-icon.png':'heart-'+size+'.png'),Buffer.from(data,'base64'));
    }
    console.log('Rendered home screen icons');
    return;
  }
  if(flag('ios') || flag('denied')){
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.motionPrompts=0;
      DeviceOrientationEvent.requestPermission=DeviceMotionEvent.requestPermission=async()=>{
        if(!navigator.userActivation.isActive)throw Error('Missing touch activation');
        window.motionPrompts++;
        return '${flag('denied')?'denied':'granted'}';
      };`});
  }
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:flag('reduced')?'reduce':'no-preference'}]});
  let target=url;
  if(flag('album')){
    const folder=fs.mkdtempSync(path.join(output,'album-'));
    await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder});
    await send('Page.navigate',{url:pathToFileURL(path.join(__dirname,'Album.html')).href});
    await waitFor("document.querySelector('#photos')?.disabled===false");
    if(flag('en') && await evaluate("document.documentElement.lang==='ar'"))await tap('language');
    await capture('editor');
    const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#photos'});
    await send('DOM.setFileInputFiles',{nodeId,files:['lake.webp','night.webp'].map(x=>path.join(__dirname,x))});
    await waitFor("document.querySelectorAll('#previews img').length===2 && !!document.querySelector('#download[href]')");
    await tap('download');
    const exported=path.join(folder,'Love-with-photos.html');
    for(let i=0;i<80&&!fs.existsSync(exported);i++)await delay(100);
    if(!fs.existsSync(exported))throw Error('Missing album export');
    target=pathToFileURL(exported).href;
  }
  await send('Page.navigate',{url:target+'?qa='+size});
  await waitFor("document.readyState==='complete' && !!document.getElementById('open')");
  if(flag('hosted')){
    const app=await send('Page.getAppManifest');
    if(!app.data || app.errors?.some(e=>e.critical))throw Error('Manifest validation failed');
    console.log('Verified hosted app manifest',JSON.parse(app.data).name);
  }
  if(flag('en')){
    if(flag('album') && await evaluate("document.documentElement.lang!=='en'"))throw Error('Export did not start in English');
    if(await evaluate("document.documentElement.lang==='ar'"))await tap('language');
    await waitFor("document.documentElement.dir==='ltr' && document.getElementById('title').textContent.includes('Aya')");
    if(flag('bilingual')){
      await send('Page.reload');
      await waitFor("document.readyState==='complete' && document.documentElement.lang==='en' && document.getElementById('language')?.lang==='ar'");
    }
    await evaluate("document.fonts.load('42px Vibes').then(()=>true)");
  }
  await evaluate('document.fonts.ready.then(()=>true)');
  if(option('sky-time',''))await evaluate("document.body.dataset.sky='"+option('sky-time','night')+"'");
  await delay(Number(option('start',1300)));
  await capture('initial');
  if(flag('home')){
    if(await evaluate('!!installPrompt'))console.log('Browser install prompt available');
    else if(!flag('native')){
      await tap('install');
      await waitFor("document.getElementById('home-guide').open");
      await capture('home');
      await tap('home-close');
    }
    if(await evaluate("document.fullscreenEnabled")){
      await waitFor("!document.getElementById('home-guide').open");
      await delay(440);
      await evaluate("window.flog=[];document.addEventListener('fullscreenerror',()=>flog.push('error'));document.addEventListener('fullscreenchange',()=>flog.push('change'));expand.addEventListener('click',()=>flog.push(navigator.userActivation.isActive?'active':'inactive'),true);const original=document.documentElement.requestFullscreen;document.documentElement.requestFullscreen=async function(){try{return await original.call(this)}catch(e){flog.push(e.message);throw e}};true");
      await tap('expand');
      await delay(450);
      console.log('Fullscreen events',await evaluate("[window.flog,document.getElementById('whisper').textContent,document.fullscreenElement?.nodeName]"));
      if(await evaluate("flog.includes('error')")){
        if(!await evaluate("!!document.getElementById('whisper').textContent"))throw Error('Missing fullscreen support guidance');
        console.log('Browser denied fullscreen, guidance shown');
      }else{
        await waitFor("!!document.fullscreenElement");
        await tap('expand');
        await waitFor("!document.fullscreenElement");
        console.log('Fullscreen OK');
      }
    }
  }
  async function testTilt(){
    // No taps, drags or calls into the site's motion code. Include a roll when upright.
    await evaluate("window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:40,gamma:0}))");
    for(const [b,g] of [[40,-16],[40,16],[24,0],[56,0]]){
      await evaluate("window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:"+b+",gamma:"+g+"}))");
      await delay(440);
      const values=await evaluate("[dx,dy]");
      if((g?values[0]*Math.sign(g):values[1]*Math.sign(b-40))<.42)throw Error('Tilt did not respond '+values);
    }
    // Same screen normal (0, -1, 0), with the right edge 14 degrees lower.
    await evaluate("window.dispatchEvent(new Event('orientationchange'));window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:90,gamma:0}));window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:270,beta:76,gamma:90}))");
    await delay(500);
    if(!await evaluate("dx>.45 && document.getElementById('tilt').getAttribute('aria-pressed')==='true' && document.getElementById('whisper').hidden"))throw Error('Upright roll did not move the scene '+await evaluate('[dx,dy,tx,ty]'));
    await capture('tilt');
    if(width>height){
      await send('Emulation.setDeviceMetricsOverride',{mobile:true,width,height,deviceScaleFactor:1,screenOrientation:{type:'landscapePrimary',angle:90}});
      await delay(300);
      await evaluate("window.dispatchEvent(new Event('orientationchange'));window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:0,gamma:-40}))");
      for(const [b,g] of [[-16,-40],[16,-40],[0,-24],[0,-56]]){
        await evaluate("window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:"+b+",gamma:"+g+"}))");
        await delay(440);
        const values=await evaluate("[dx,dy]");
        if((b?values[0]*Math.sign(b):values[1]*Math.sign(-40-g))<.42)throw Error('Landscape tilt did not respond '+values);
      }
      console.log(size,'rotated screen OK');
    }
    console.log(size,'all four directions + upright roll OK');
  }
  if(flag('tilt') && !flag('ios'))await testTilt();
  if(flag('gravity')){
    await evaluate("window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:0,y:9.8,z:0}}));window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:-2.5,y:9.4,z:0}}))");
    await delay(500);
    if(!await evaluate("dx>.45"))throw Error('Missing accelerometer fallback');
    console.log(size,'gravity fallback OK');
  }
  console.log(size,'initial',await evaluate('[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight]'));
  if(flag('effects')){
    const moon = await evaluate(`(() => {
      const img = document.querySelector('.moon img');
      if (!img?.complete || !img.naturalWidth) return null;
      const {width,height} = img.getBoundingClientRect();
      return {width,height,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight};
    })()`);
    console.log(size,'moon',moon);
    if(!moon || !moon.width || Math.abs(moon.width-moon.height)>1 || moon.naturalWidth!==moon.naturalHeight)
      throw Error('Expected a loaded square moon image');
  }
  if(flag('initial')) return;
  if(flag('sky')){
    await tap('moon');
    await waitFor("!document.getElementById('whisper').hidden");
    await capture('moon');
  }
  if(flag('effects')){
    await evaluate(`(() => {
      const selector='#ink-sparks .spark';
      const stats=window.qaSparks={total:0,peak:0};
      const seen=new WeakSet();
      const observe=()=>{
        const sparks=document.querySelectorAll(selector);
        stats.peak=Math.max(stats.peak,sparks.length);
        for(const spark of sparks) if(!seen.has(spark)){ seen.add(spark); stats.total++; }
      };
      observe();
      new MutationObserver(observe).observe(document.body,{subtree:true,childList:true});
    })()`);
  }
  await tap('open');
  if(flag('ios') || flag('denied')){
    if(await evaluate('window.motionPrompts')!==1)throw Error('Expected a single permission request on open '+await evaluate("[window.motionPrompts,typeof DeviceOrientationEvent.requestPermission,isSecureContext,tilting,stage,!!baseline]"));
    if(flag('denied') && !await evaluate("!tilting && !document.getElementById('whisper').hidden"))throw Error('Missing access guidance '+await evaluate("[tilting,document.getElementById('whisper').textContent]"));
  }
  if(!flag('reduced')){
    await delay(Number(option('at',1450)));
    await capture('opening');
  }
  const ready = "document.getElementById('action').offsetWidth && getComputedStyle(document.getElementById('action')).visibility==='visible'";
  await waitFor(ready);
  if(flag('bookmark') && !flag('reduced')){
    await delay(3700);
    const reached=await evaluate("position");
    await capture('perch');
    await send('Page.reload');
    await waitFor("document.readyState==='complete' && document.getElementById('resume')?.offsetWidth>0");
    await capture('bookmark');
    await tap('resume');
    await waitFor("stage==='writing' && position>="+reached);
    console.log('Typing restored',reached,await evaluate("position"));
  }
  if(flag('reader')){
    if(!flag('reduced') && !await evaluate("!document.getElementById('butterfly').hidden"))throw Error('Butterfly did not emerge');
    await capture('butterfly');
    await tap('reader-tools');
    await waitFor("document.getElementById('reader').open");
    await tap('calm');
    await evaluate("document.getElementById('text-size').value='1.15';document.getElementById('speed').value='1.75';document.getElementById('speed').dispatchEvent(new Event('change',{bubbles:true}))");
    await capture('tools');
    await tap('reader-done');
    await delay(1000);
    if(!await evaluate("quietReading() && !document.querySelector('#ink-sparks .spark') && document.getElementById('butterfly').hidden"))throw Error('Quiet reading failed');
    await capture('quiet');
    await tap('reader-tools');await tap('calm');await tap('reader-done');
  }
  if(flag('ios') && flag('tilt'))await testTilt();
  if(flag('finale')){
    const sounds=await evaluate("Promise.all(Object.values(decoded)).then(a=>a.map(b=>b?.duration))");
    if(sounds.length!==4 || sounds.some(n=>!n))throw Error('Failed to decode sound effects');
    console.log('Decoded audio lengths',sounds);
  }
  await delay(260);
  if(flag('writing') && !flag('reduced')){
    await delay(3600);
    if(flag('bilingual')){
      const first=await evaluate('paragraphs.indexOf(steps[position-1].p)');
      await tap('language');
      await waitFor("stage==='writing' && document.documentElement.dir==='rtl' && paragraphs.indexOf(steps[position-1].p)>="+first);
      await delay(700);
      await capture('switched');
      await tap('language');
      await waitFor("stage==='writing' && document.documentElement.dir==='ltr' && paragraphs.indexOf(steps[position-1].p)>="+first);
      await delay(500);
    }
    await capture('writing');
  }
  if(flag('effects') && !flag('reduced')){
    await waitFor('window.qaSparks.peak > 0',40);
    await delay(550);
    console.log(size,'writing',await evaluate("({...window.qaSparks,active:document.querySelectorAll('#ink-sparks .spark').length})"));
  }
  if(flag('full')){
    if(flag('signature')){
      await waitFor("document.getElementById('pen-nib').style.opacity==='1'",1550);
      await delay(320);await capture('signing');
    }
    await waitFor("!document.getElementById('save').hidden",1400);
  }
  else if(!flag('reduced')) await tap('action');
  await delay(flag('effects') ? 1000 : 540);
  if(flag('effects')){
    const final = await evaluate("({...window.qaSparks,remaining:document.querySelectorAll('#ink-sparks .spark').length})");
    console.log(size,'finished',final);
    if(final.remaining || (flag('reduced') && final.total)) throw Error('Unexpected writing particles');
  }
  await capture('letter');
  if(flag('en')){
    const ar=await evaluate("document.body.innerText.match(/[\\u0600-\\u06ff]+/gu)?.filter(t=>t!=='العربية') || []");
    if(ar.length)throw Error('Untranslated text '+ar);
  }
  console.log('reading pane',await evaluate('[pane.scrollTop,pane.clientHeight,pane.scrollHeight]'));
  if(flag('full')&&await evaluate('pane.scrollTop+pane.clientHeight < pane.scrollHeight-3'))throw Error('Auto-scroll did not finish');
  if(flag('bookmark')){
    const offset=await evaluate("pane.scrollTop=368;pane.scrollTop");
    await delay(460);await send('Page.reload');
    await waitFor("document.readyState==='complete' && document.getElementById('resume')?.offsetWidth>0");
    await tap('resume');
    await waitFor("stage==='read' && Math.abs(pane.scrollTop-"+offset+")<8");
    console.log('Scroll restored',await evaluate('pane.scrollTop'));
  }
  console.log(size,'letter', await evaluate(`(() => {
    const r = document.getElementById('letter').getBoundingClientRect(), m = document.querySelector('audio');
    return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,chars:document.getElementById('words').textContent.length,playing:m && !m.paused};
  })()`));
  if(flag('auto')){
    await waitFor("stage==='finale'",120);
    await tap('skip-show');
    await waitFor("document.getElementById('finale').classList.contains('show-vow')");
    await tap('return');
    await waitFor("stage==='read'");
    console.log('Automatic finale + skip + return OK');
  }
  if(flag('card')){
    await tap('save');
    await waitFor("!document.getElementById('download').hidden && document.getElementById('picture').naturalWidth===1080");
    if(flag('export')){
      const data=await evaluate("document.getElementById('picture').src.split(',')[1]");
      fs.writeFileSync(path.join(output,'keepsake.png'),Buffer.from(data,'base64'));
    }
    await delay(300);
    await capture('card');
    await tap('close');
    await waitFor("!document.getElementById('preview').open");
  }
  if(flag('finale')){
    await evaluate("document.querySelector('#memory-link button').id='clock-btn'");
    await tap('clock-btn');
    await waitFor("!!document.querySelector('#memories[open]')");
    await delay(420);
    await capture('clock');
    if(flag('album')){
      await waitFor("!!document.querySelector('.memory-frame img')?.naturalWidth");
      const first=await evaluate("document.querySelector('.memory-frame img').naturalWidth");
      await evaluate("document.querySelector('.memory-next').click()");
      await waitFor("document.querySelector('.memory-frame img').naturalWidth>0 && document.querySelector('.memory-frame img').naturalWidth!=="+first);
      console.log('Embedded gallery OK');
    }
    await evaluate("document.getElementById('memories').close()");
    await tap('surprise');
    await waitFor("!document.getElementById('finale').hidden");
    await evaluate('window.qaStart=performance.now()');
    if(!flag('reduced')){
      for(const [at,key] of [[3200,'particles'],[5450,'names'],[9450,'verse'],[12200,'scatter'],[14200,'fireworks']]){
        await waitFor('performance.now()-window.qaStart>='+at+' || document.getElementById("finale").classList.contains("show-vow")',120);
        await capture(key);
      }
    }
    await waitFor("document.getElementById('finale').classList.contains('show-vow')",180);
    await delay(1150);
    await capture('finale');
    if(flag('forever')){
      if(flag('reduced'))await tap('promise');
      await waitFor("document.getElementById('finale').classList.contains('eternal')",230);
      if(!flag('reduced')){
        await delay(860);await capture('meeting');
        await delay(2300);await capture('weave');
      }
      await waitFor("document.getElementById('forever').classList.contains('promised')");
      await delay(flag('reduced')?200:1700);
      await capture('forever');
      console.log('Promise visible',await evaluate("[document.getElementById('forever-names').textContent,document.getElementById('letter-back').getBoundingClientRect().bottom,innerHeight]"));
      await tap('heart-back');
      await waitFor("document.getElementById('forever').hidden");
      await delay(810);
    }
    if(flag('pulse')){
      if(!flag('reduced'))await waitFor('performance.now()-window.qaStart>20800');
      const pulse=await evaluate(`(async()=>{
        const bond=document.querySelector('.bond'),name=document.getElementById('aya');
        const r=name.getBoundingClientRect(),under=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        const samples=new Set(),frames=new Set();
        const src=document.getElementById('heavens'),thumb=document.createElement('canvas');
        thumb.width=thumb.height=32;
        const ctx=thumb.getContext('2d',{willReadFrequently:true});
        for(let i=0;i<22;i++){
          samples.add(bond.style.transform);
          ctx.clearRect(0,0,32,32);ctx.drawImage(src,0,0,32,32);
          frames.add(ctx.getImageData(0,0,32,32).data.join(','));
          await new Promise(resolve=>setTimeout(resolve,85));
        }
        return [samples.size,frames.size,getComputedStyle(under).webkitTapHighlightColor,getComputedStyle(name).userSelect];
      })()`);
      console.log('Late pulse, frames, tap color, selection',pulse);
      if((flag('reduced') ? pulse[1]!==1 : pulse[0]<3 || pulse[1]<3) || pulse[2]!=='rgba(0, 0, 0, 0)' || pulse[3]!=='none')throw Error('Heartbeat or tap highlight failed');
      await tap('aya');
      await capture('tap');
      if(await evaluate("!!getSelection().toString()"))throw Error('Name selected after tap');
    }
    if(flag('bilingual') && flag('en')){
      await tap('language');
      await waitFor("stage==='finale' && document.getElementById('her-name').textContent==='اية ♡ ازاد' && document.documentElement.dir==='rtl'");
      await capture('arabic-end');
      await tap('language');
      await waitFor("stage==='finale' && document.getElementById('her-name').textContent==='Aya ♡ Azad' && document.documentElement.dir==='ltr'");
    }
    console.log(size,'end',await evaluate(`[document.getElementById('her-name').textContent,
      document.getElementById('return').getBoundingClientRect().bottom,
      Object.keys(decoded).length,mixer?.state,scoreGain?.gain.value]`));
    await tap('return');
    await waitFor("document.getElementById('finale').hidden");
  }
  console.log('track',await evaluate("[document.querySelector('audio').currentTime,document.querySelector('audio').ended,document.getElementById('sound').title]"));
  if(await evaluate("document.querySelector('audio').ended")) await tap('sound');
  await tap('sound');
  await waitFor("document.getElementById('sound').getAttribute('aria-pressed') === 'false'");
  await tap('sound');
  await waitFor("document.getElementById('sound').getAttribute('aria-pressed') === 'true'");
  await tap('action');
  await waitFor("document.getElementById('open').offsetWidth && !document.getElementById('open').disabled");
  console.log(size,'replay available');
  if(flag('repeat')){
    await tap('sound');
    await tap('open');
    await waitFor(ready);
    if(!flag('reduced')) await tap('action');
    await waitFor("!document.getElementById('save').hidden && !document.getElementById('letter').hidden && document.querySelector('audio').muted");
    console.log(size,'replayed muted');
  }
}

async function main(){
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'letter-browser-'));
  const browser = spawn(executable,['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--mute-audio','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
  const active = path.join(profile,'DevToolsActivePort');
  let client,server;
  try {
    if(flag('hosted')){
      const files={'/index.html':'text/html;charset=utf-8','/site.webmanifest':'application/manifest+json','/heart-192.png':'image/png','/heart-512.png':'image/png','/apple-touch-icon.png':'image/png'};
      server=require('node:http').createServer((req,res)=>{
        const key=req.url.split('?')[0];
        if(!Object.hasOwn(files,key)){res.writeHead(404);return res.end()}
        res.writeHead(200,{'Content-Type':files[key]});
        res.end(fs.readFileSync(path.join(__dirname,'site',key.slice(1))));
      });
      await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
      url='http://127.0.0.1:'+server.address().port+'/index.html';
    }
    for(let i=0;i<120 && !fs.existsSync(active);i++) await delay(100);
    client = await connect(Number(fs.readFileSync(active,'utf8').split('\n')[0]));
    for(const size of sizes) await test(client.send,size);
  } finally {
    server?.close();
    if(client){
      await client.send('Browser.close').catch(()=>{});
      client.ws.close();
    }
    for(let i=0;i<30 && browser.exitCode===null;i++) await delay(100);
    if(browser.exitCode===null) browser.kill();
    if(path.dirname(profile)===path.resolve(os.tmpdir()) && /^letter-browser-[\w-]{6}$/.test(path.basename(profile))){
      fs.rmSync(profile,{recursive:true,force:true,maxRetries:12,retryDelay:150});
    }
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
