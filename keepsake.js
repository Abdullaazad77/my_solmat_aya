(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const dialog = get('preview');
  const picture = get('picture');
  const download = get('download');
  const hint = get('hint');
  const width = 1080, height = 3280;
  const script = size => tr('700 '+size+'px Ruqaa, serif',size+'px Vibes, cursive');

  async function artwork(src) {
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
      // A file:// preview may display local images but block exporting their pixels.
      const probe = document.createElement('canvas').getContext('2d');
      probe.drawImage(img, 0, 0, 1, 1);
      probe.getImageData(0, 0, 1, 1);
      return img;
    } catch {
      return null;
    }
  }

  function stationery(ctx, sky, blossom, moon) {
    if (sky) ctx.drawImage(sky, 0, 0, width, height);
    else {
      const twilight = ctx.createLinearGradient(0, 0, 0, height);
      twilight.addColorStop(0, '#051032');
      twilight.addColorStop(.82, '#303d78');
      twilight.addColorStop(1, '#bf7186');
      ctx.fillStyle = twilight;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.fillStyle = '#fff1cd';
    for (let i = 0; i < 180; i++) {
      ctx.globalAlpha = .25 + (i % 6) / 8;
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * 1460, Math.random() * 2, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (moon) {
      ctx.save();
      ctx.shadowColor = '#ffd18cb0';
      ctx.shadowBlur = 24;
      ctx.drawImage(moon, 134, 114, 130, 130);
      ctx.restore();
    }
    const base=height-370;
    const paper = ctx.createLinearGradient(60, 330, 1020, base);
    paper.addColorStop(0, '#fff0dd');
    paper.addColorStop(.51, '#fffbef');
    paper.addColorStop(1, '#ffdfd5');
    ctx.save();
    ctx.shadowColor = '#02051e99';
    ctx.shadowBlur = 55;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = paper;
    ctx.fillRect(60, 330, 960, base-330);
    ctx.restore();
    ctx.strokeStyle = '#bd8247';
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 350, 920, base-370);
    ctx.lineWidth = 1;
    ctx.strokeRect(87, 357, 906, base-384);
    if (blossom) {
      ctx.save();
      ctx.drawImage(blossom, 810, 212, 290, 194);
      ctx.translate(width, base+330);
      ctx.rotate(Math.PI);
      ctx.drawImage(blossom, 810, 212, 290, 194);
      ctx.restore();
    }
  }

  // Balance the lines in each paragraph without splitting Arabic ligatures.
  function wrap(ctx, text, maxWidth) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    return lines;
  }

  function write(ctx) {
    const paragraphs = [...document.querySelectorAll('#words p:not(.signature,.signed)')].map(p => p.textContent.trim());
    const signature = document.querySelector('#words .signature').textContent.trim();
    ctx.direction = document.documentElement.dir;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#822d43';
    ctx.font = script(english?98:86);
    ctx.fillText(get('greeting').textContent.trim(), 540, 475, 760);
    ctx.save();
    ctx.translate(540, 553);
    ctx.scale(1.85, 1.85);
    ctx.fill(new Path2D(get('heart').getAttribute('d')));
    ctx.fillStyle = '#be8443';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillRect(20, -0.65, 85, 1.3);
      ctx.translate(114, 0);
      ctx.fill(new Path2D(get('diamond').getAttribute('d')));
      ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = '#49253b';
    const gap=22, available=height-1260-(paragraphs.length-1)*gap;
    let size = 51, blocks, count;
    do {
      ctx.font = (--size) + 'px Amiri, serif';
      blocks = paragraphs.map(p => wrap(ctx,p,828));
      count = blocks.reduce((sum, block) => sum + block.length, 0);
    } while (count * size * (english?1.48:1.63) > available && size > 22);
    const step = Math.min(size * 1.8, available / count);
    let y = 625+(available-(count-1)*step)/2;
    ctx.textAlign=tr('right','left');
    for (const lines of blocks) {
      for (const line of lines) {
        ctx.fillText(line, tr(954,126), y, 828);
        y += step;
      }
      y += gap;
    }
    ctx.textAlign='center';
    ctx.font = script(51);
    ctx.fillStyle = '#942e49';
    ctx.fillText(signature, 540, height-530, 825);
    ctx.font = script(46);
    ctx.fillStyle = '#73344a';
    ctx.fillText(document.querySelector('.signed').textContent, 540, height-442, 630);
  }

  async function createCard() {
    const [sky, blossom, moon] = await Promise.all([
      artwork('night-clear.webp'), artwork('blossom.webp'), artwork('moon.webp'),
      document.fonts.load(script(86),get('greeting').textContent.trim()),
      document.fonts.load('55px Amiri', document.querySelector('#words p').textContent)
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    stationery(ctx, sky, blossom, moon);
    write(ctx);
    return canvas.toDataURL('image/png');
  }

  const images={};
  get('save').addEventListener('click', async () => {
    const lang=document.documentElement.lang;
    hint.textContent = tr('جارٍ تجهيز الصورة…','Preparing your image…');
    picture.hidden = true;
    download.hidden = true;
    dialog.showModal();
    try {
      const url=images[lang] || await createCard();
      if(!dialog.open || lang!==document.documentElement.lang)return;
      images[lang]=url;
      if (picture.src !== url) picture.src = url;
      await picture.decode();
      download.href = url;
      picture.hidden = false;
      download.hidden = false;
      hint.textContent = tr('على الآيفون، اضغطي مطوّلًا على الصورة لحفظها.','On iPhone, touch and hold the image to save it.');
    } catch {
      delete images[lang];
      hint.textContent = tr('تعذّر تجهيز الصورة. أغلقي النافذة وحاولي مرة أخرى.','Couldn’t create the image. Close this window and try again.');
    }
  });
  get('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
})();
