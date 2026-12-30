/* Build a portable letter from the editable page. No server or npm install needed. */
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/^\uFEFF/,'');
const types = {ttf:'font/ttf',webp:'image/webp',m4a:'audio/mp4',wav:'audio/wav',png:'image/png'};
function embed(name) {
  const bytes = fs.readFileSync(path.join(__dirname,name));
  return 'data:'+types[name.split('.').pop()]+';base64,'+bytes.toString('base64');
}
const clips = Object.fromEntries(['beat','paper','bell','fireworks'].map(name=>[name,embed(name+'.wav')]));
fs.writeFileSync(path.join(__dirname,'cues.js'),'const samples = '+JSON.stringify(clips)+';\n');
const hosted = read('index.html')
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g,(_,name)=>'<style>'+read(name)+'</style>')
  .replace(/<script src="([\w-]+\.js)"><\/script>/g,(_,name)=>'<script>'+read(name)+'</script>')
  .replace(/\b[\w-]+\.(ttf|webp|m4a|wav)\b/g,embed)
  .replace('</body>',()=>'<script type="text/plain" id="licenses">'+['Amiri','Ruqaa','GreatVibes'].map(f=>read(f+'-OFL.txt')).join('\n')+'</script>\n</body>');
const folder=path.join(__dirname,'site');
fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(path.join(folder,'index.html'),hosted);
for(const name of ['site.webmanifest','apple-touch-icon.png','heart-192.png','heart-512.png']){
  fs.copyFileSync(path.join(__dirname,name),path.join(folder,name));
}
// Keep downloaded gifts self-contained, including the home screen artwork.
const manifest=JSON.parse(read('site.webmanifest'));
delete manifest.start_url;
delete manifest.scope;
manifest.icons.forEach(icon=>icon.src=embed(icon.src));
const page=hosted.replace(/(href|src)="(apple-touch-icon.png|heart-192.png)"/g,(_,key,name)=>key+'="'+embed(name)+'"')
  .replace('href="site.webmanifest"',()=>'href="data:application/manifest+json;base64,'+Buffer.from(JSON.stringify(manifest)).toString('base64')+'"');
fs.writeFileSync(path.join(__dirname,'Love.html'),page);
console.log('Love.html',Buffer.byteLength(page),'bytes');
const editor = read('album-editor.template.html').replace('__GIFT_BASE64__',()=>Buffer.from(page).toString('base64'));
fs.writeFileSync(path.join(__dirname,'Album.html'),editor);
