(() => {
  'use strict';

  let number,twoDigits,calendar,units;
  let midnight;

  // Interpret a date without a time as a local calendar day, including DST changes.
  function calendarDay(d) {
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / 86400000;
  }
  function parseDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(value+'T00:00:00');
    if (!Number.isFinite(date.getTime()) || date > new Date()) return null;
    return calendarDay(date) === Date.parse(value)/86400000 ? date : null;
  }
  function caption(days) {
    if(english)return days<1?'We met today':number.format(days)+(days===1?' day together':' days together');
    if (days < 1) return 'اليوم التقينا';
    if (days === 1) return 'يومٌ معًا';
    if (days === 2) return 'يومان معًا';
    const suffix = days%100;
    return number.format(days) + (suffix >= 3 && suffix <= 10 ? ' أيام' : suffix > 10 ? ' يومًا' : ' يوم') + ' معًا';
  }

  // Count completed months from the original day, clamping shorter months.
  function calendarSpan(start,now){
    const atMonth=m=>{
      const date=new Date(start.getFullYear(),start.getMonth()+m+1,0);
      date.setDate(Math.min(date.getDate(),start.getDate()));
      return date;
    };
    let months=(now.getFullYear()-start.getFullYear())*12+now.getMonth()-start.getMonth();
    if(atMonth(months)>now)months--;
    const years=Math.floor(months/12);
    const today=years>0 && calendarDay(atMonth(years*12))===calendarDay(now);
    return {years,months:months%12,days:calendarDay(now)-calendarDay(atMonth(months)),today,next:atMonth((years+1)*12)};
  }
  function addClock(dialog, start) {
    const date = dialog.querySelector('time');
    date.textContent = calendar.format(start);
    const clock = dialog.querySelector('.memory-clock');
    clock.innerHTML = units.map(unit => '<span><b></b>'+unit+'</span>').join('');
    const fields = clock.querySelectorAll('b');
    const countdown=dialog.querySelector('.anniversary');
    let day,span;
    let timer;
    function tick() {
      clearTimeout(timer);
      if (document.hidden || !dialog.open) return;
      const now = new Date();
      if(day!==calendarDay(now)){
        day=calendarDay(now);
        span=calendarSpan(start,now);
        countdown.querySelector('span').textContent=span.today
          ? tr('اليوم ذكرى لقائنا ♡','Today is our anniversary ♡')
          : tr('حتى ذكرانا القادمة','Until our next anniversary');
        countdown.querySelector('time').textContent=calendar.format(span.next);
      }
      const remaining=Math.max(0,Math.ceil((span.next-now)/1000));
      const hms=[Math.floor(remaining/3600)%24,Math.floor(remaining/60)%60,remaining%60];
      const days=Math.floor(remaining/86400);
      const dayText=english ? number.format(days)+(days===1?' day':' days')
        : days===1?'يوم':days===2?'يومان':number.format(days)+(days%100>=3 && days%100<=10?' أيام':' يومًا');
      countdown.querySelector('b').textContent=dayText;
      countdown.querySelector('bdi').textContent=hms.map(n=>twoDigits.format(n)).join(':');
      const elapsed = [span.years,span.months,span.days,now.getHours(),now.getMinutes(),now.getSeconds()];
      fields.forEach((item,i) => {
        const text = (i>=3 ? twoDigits : number).format(elapsed[i]);
        if (item.textContent !== text) item.textContent = text;
      });
      timer = setTimeout(tick,1000-now.getMilliseconds());
    }
    tick();
    document.addEventListener('visibilitychange',tick);
    dialog.addEventListener('close',() => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',tick);
    });
  }

  function showPhotos(dialog, photos) {
    const frame = dialog.querySelector('.memory-frame');
    const image = frame.querySelector('img');
    const status = dialog.querySelector('.memory-position');
    const error = frame.querySelector('span');
    let index = 0;
    function go(step) {
      index = (index+step+photos.length) % photos.length;
      const position = number.format(index+1)+tr(' من ',' of ')+number.format(photos.length);
      status.textContent = position;
      image.alt = tr('صورتنا ','Our photo ')+position;
      error.hidden = true;
      image.hidden = false;
      image.src = photos[index];
    }
    image.onerror = () => { image.hidden = true; error.hidden = false; };
    go(0);
    if (photos.length < 2) return;
    dialog.querySelector('.memory-next').onclick = () => go(1);
    dialog.querySelector('.memory-previous').onclick = () => go(-1);
    dialog.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        go(e.key === tr('ArrowLeft','ArrowRight') ? 1 : -1);
      }
    };
    // With RTL navigation the next photo sits to the left of the current one.
    let start;
    frame.onpointerdown = e => {
      start = e.isPrimary ? {x:e.clientX,y:e.clientY} : null;
      if (start) frame.setPointerCapture(e.pointerId);
    };
    frame.onpointercancel = () => { start = null; };
    frame.onpointerup = e => {
      if (!start) return;
      const dx = e.clientX-start.x, dy = e.clientY-start.y;
      start = null;
      if (Math.abs(dx) > Math.max(32,Math.abs(dy)*1.3)) go((dx > 0) !== english ? 1 : -1);
    };
  }

  function openAlbum(start, photos) {
    const album = document.createElement('dialog');
    album.id = 'memories';
    album.setAttribute('aria-labelledby','memory-title');
    album.innerHTML = `
      <button type="button" class="memory-close" aria-label="${tr('إغلاق','Close')}" autofocus>
        <svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19"/></svg>
      </button>
      <div class="memory-details">
        <h2 id="memory-title">${photos.length ? tr('ذكرياتنا','Our memories') : tr('منذ أن التقينا','Since we met')}</h2>
        <svg class="decoration" aria-hidden="true" viewBox="0 0 210 32"><use href="#flourish"/></svg>
        <time></time>
        <div class="memory-clock" role="timer" aria-label="${tr('الوقت منذ تعارفنا','Time since we met')}"></div>
        <div class="anniversary" role="timer">
          <span></span> · <time></time>
          <div><b></b> <bdi dir="ltr"></bdi></div>
        </div>
      </div>
      <div class="memory-album">
        <div class="memory-frame">
          <img alt="" draggable="false">
          <span hidden>${tr('تعذّر عرض الصورة','This photo could not be displayed.')}</span>
        </div>
        <div class="memory-nav">
          <button type="button" class="memory-previous" aria-label="${tr('الصورة السابقة','Previous photo')}">
            <svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="M9 5L16 12L9 19"/></svg>
          </button>
          <span class="memory-position" role="status"></span>
          <button type="button" class="memory-next" aria-label="${tr('الصورة التالية','Next photo')}">
            <svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="M15 5L8 12L15 19"/></svg>
          </button>
        </div>
      </div>`;
    album.querySelector('.memory-album').hidden = !photos.length;
    album.querySelector('.memory-nav').hidden = photos.length < 2;
    album.querySelector('time').hidden = !start;
    album.querySelector('.memory-clock').hidden = !start;
    album.querySelector('.anniversary').hidden = !start;
    album.querySelector('.memory-close').onclick = () => album.close();
    album.onclick = event => {
      if (event.target !== album) return;
      const r = album.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) album.close();
    };
    album.onclose = () => album.remove();
    if (photos.length) showPhotos(album,photos);
    document.body.append(album);
    album.showModal();
    if (start) addClock(album,start);
  }

  window.renderMemories = ({date,photos=[]} = {}) => {
    const locale=tr('ar-u-nu-arab','en-US');
    number=new Intl.NumberFormat(locale,{useGrouping:false});
    twoDigits=new Intl.NumberFormat(locale,{minimumIntegerDigits:2});
    calendar=new Intl.DateTimeFormat(locale,{dateStyle:'long',calendar:'gregory'});
    units=tr(['سنوات','أشهر','أيام','ساعات','دقائق','ثوانٍ'],['Years','Months','Days','Hours','Minutes','Seconds']);
    clearTimeout(midnight);
    const link = document.getElementById('memory-link');
    const start = parseDay(date);
    const pictures = photos.filter(src => /^data:image\/(jpeg|png|webp|avif|gif);base64,/i.test(src));
    link.replaceChildren();
    link.hidden = !pictures.length && !start;
    if (link.hidden) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML = pictures.length ? `
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/>
        <path d="M4 17L10 12L13 15L16 12L21 17"/>
      </svg> ${tr('ذكرياتنا','Our photos')} ` : `
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9"/><path d="M12 6V12L16 14"/>
      </svg>`;
    if (start) {
      const days = document.createElement('span');
      if (pictures.length) days.className = 'with-photos';
      button.append(days);
      const update = () => {
        const now = new Date();
        days.textContent = caption(calendarDay(now)-calendarDay(start));
        midnight = setTimeout(update,new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now+50);
      };
      update();
    }
    button.onclick = () => openAlbum(start,pictures);
    link.append(button);
  };
})();
