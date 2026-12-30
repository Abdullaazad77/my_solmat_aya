'use strict';
(() => {
  const button=$('language');
  const letterEn=[
    '<em>My love, my princess, my queen,</em> my dearest, there is no one like you in my eyes.',
    'You’re the one I love to spoil, the light of my eyes, the beat of my heart, and the peace I find when life closes in on me. You’re my soul, my companion, my inspiration. When the days weigh heavily on me, I need only see your face to feel at ease. You’re the person I love and the beautiful feeling that gives ordinary things a whole new meaning.',
    'You’re my morning and my evening, my night and my day. You’re my dawn, my moon, my star, the sky I never tire of watching, and my little white cloud. You’re my tiny planet with room for all my dreams, my destination when the road forks, my harbor and my refuge when nowhere in the world feels like home.',
    'You’re <em>where my heart belongs</em>. As long as I find peace in you, I never have to go looking for a place to belong. You’re where my soul feels safe, the secret behind my smile, and the most beautiful surprise fate ever had in store for me. I still wonder what I did to deserve all this beauty. You’re the story I love coming back to, and the moments I treasure most.',
    'You’re my heart when it aches, my soul when it grows weary, my eyes when they long to see you. You’re my wish, the prayer that comes to mind whenever I raise my hands, the beautiful thought I never tire of returning to.',
    'If I could wear you like a jewel around my neck or keep you somewhere no hand could ever reach, I’d choose my heart. There I could carry you with me without ever fearing that I might lose you or that you might break.',
    '<em>You’re my home and my story.</em> Every time I read it, I wish its pages would never end. You’re all the names and all the meanings I’ve tried to gather into words. And yet I know that no matter how many words I find, they’ll never hold everything I want to say.',
    'It’s you. All of you. Everything else is just a detail.',
    'With all my love, Azad'
  ];
  const letterAr=paragraphs.map(p=>p.innerHTML);
  // Keep the original nodes for controls with icons and for the butterfly.
  const labels=[
    ['title','To my love, '],['title span','Aya'],['open .cta','Open the letter'],
    ['greeting','My butterfly…'],['follow','Follow the words ↓'],['surprise','One more thing… '],
    ['save','Save image'],['aya','Aya'],['azad','Azad'],['again','Relive this moment '],['return','Back to the letter'],
    ['reader-title','Reading settings'],['calm-label','Quiet reading'],['reader-done','Continue reading'],
    ['calm-note','Hold the page still, soften the music and pause effects while reading.'],
    ['size-label','Text size'],['speed-label','Typing speed'],['skip-show','Skip animation'],
    ['download','Download image'],['resume','Continue reading'],
    ['home-heading','On your Home Screen'],['home-close','Done'],
    ['promise','Forever ∞'],['forever-title','A promise of forever'],['forever-date','August 10, 2021'],
    ['forever-verse span:nth-child(1)','It was the beginning of the most beautiful part of my life…'],
    ['forever-verse span:nth-child(2)','And I never want our story to end.'],
    ['forever-verse span:nth-child(3)','I love you in every age, in every lifetime.'],
    ['forever-names','Azad ♡ Aya'],['heart-back','Beating heart'],['letter-back','Back to the letter']
  ].map(([selector,en])=>{
    const node=[...document.querySelector('#'+selector).childNodes].find(n=>n.nodeType===3 && n.data.trim());
    return {node,ar:node.data,en};
  });
  const vow=document.querySelector('.vow p'),arabicVow=vow.innerHTML;
  function updateLabels(){
    document.documentElement.lang=tr('ar','en');
    document.documentElement.dir=tr('rtl','ltr');
    document.title=tr('إلى اية، من ازاد ♡','To Aya, from Azad ♡');
    button.lang=tr('en','ar');
    button.querySelector('span').textContent=tr('English','العربية');
    button.setAttribute('aria-label',tr('Switch to English','التبديل إلى العربية'));
    labels.forEach(({node,ar,en})=>node.data=tr(ar,en));
    $('whisper').hidden=true;
    $('moon').setAttribute('aria-label',tr('همسة من القمر','A whisper from the moon'));
    $('preview').setAttribute('aria-label',tr('صورة الرسالة','Your letter as an image'));
    $('close').setAttribute('aria-label',tr('إغلاق','Close'));
    $('picture').alt=tr('صورة تذكارية للرسالة','A keepsake of your love letter');
    $('download').download=tr('رسالة-حب.png','Love-letter.png');
    $('hint').textContent='';
    updateTiltLabel();
    updateViewTools();
    updateSound();
    action.querySelector('span').textContent=letter.classList.contains('finished')
      ? tr('من البداية','Start over') : tr('عرض الرسالة كاملة','Read the full letter');
    $('reader-tools').title=tr('إعدادات القراءة','Reading settings');
    $('reader-tools').setAttribute('aria-label',$('reader-tools').title);
    [...$('reader').querySelectorAll('option')].forEach((o,i)=>{
      o.textContent=tr(['عادي','كبير','أكبر','بطيئة','عادية','سريعة'],['Normal','Large','Larger','Slow','Normal','Fast'])[i];
    });
    vow.innerHTML=tr(arabicVow,'<span>That day, the most beautiful story of my life began.</span><span>If I could turn back time a thousand times,</span><span>I’d choose you every time. ❤️</span>');
    refreshMemories();
  }
  function switchLanguage(){
    const scroll=pane.scrollTop/Math.max(1,pane.scrollHeight-pane.clientHeight);
    const writing=stage==='writing';
    let active,fraction;
    if(writing){
      active=steps[Math.max(0,position-1)].p;
      fraction=(position-steps.findIndex(step=>step.p===active))/steps.filter(step=>step.p===active).length;
    }
    english=!english;
    updateLabels();
    paragraphs.forEach((p,i)=>p.innerHTML=tr(letterAr[i],letterEn[i]));
    if(writing){
      steps=writingSteps();
      const first=steps.findIndex(step=>step.p===active);
      position=first+Math.max(1,Math.round(fraction*steps.filter(step=>step.p===active).length));
      $('ink-sparks').replaceChildren();
      ink(steps[position-1]);
      if(following)followLine(steps[position-1].y,true);
    }
    if(!writing || !following)pane.scrollTop=scroll*Math.max(0,pane.scrollHeight-pane.clientHeight);
    trackReading();
    if(stage==='finale')window.dispatchEvent(new Event('resize'));
    try{localStorage.setItem('aya-language',document.documentElement.lang)}catch{}
  }
  button.onclick=switchLanguage;
  let preferred;
  try{preferred=localStorage.getItem('aya-language')}catch{}
  if((preferred||document.documentElement.dataset.default)==='en')switchLanguage();
})();
