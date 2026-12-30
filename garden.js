// All motion runs in CSS. Keep the same small set of highlights on every replay.
(() => {
  const lake = document.querySelector('.lake');
  const art = document.createElement('span');
  art.className = 'garden-art';
  const add = (parent, name) => {
    const el = document.createElement('span');
    el.className = name;
    parent.append(el);
    return el;
  };
  add(art, 'bough');
  const water = add(art, 'reflections');
  add(water, 'wave');
  add(water, 'wave');

  // Follow the golden path of the sunset and the lamps along the two shores.
  const glints = [
    [45, 8, 7], [50, 15, 6], [43, 22, 10], [47, 34, 4],
    [55, 38, 9], [39, 46, 7], [48, 56, 12], [44, 65, 6],
    [56, 74, 5], [46, 83, 9], [22, 17, 2], [21, 32, 2],
    [76, 20, 2], [77, 35, 3], [68, 11, 2], [61, 51, 4]
  ];
  glints.forEach(([x,y,w],i) => {
    const el = add(water, 'glimmer');
    el.style.cssText = `left:${x}%;top:${y}%;width:${w}%;
      animation-duration:${3.1+i%5*.53}s;animation-delay:-${i*1.13}s`;
  });

  // Keep the foreground lights close to the flowers, away from the text.
  const fireflies = add(lake, 'fireflies');
  [5,91,14,82,24,96,10,73,19,87].forEach((x,i) => {
    const el = add(fireflies, 'firefly');
    el.style.cssText = `left:${x}%;bottom:${4+i*7%22}%;width:${2+i%3}px;
      --drift:${i%2 ? -1 : 1};animation-duration:${7+i*.68}s;animation-delay:-${i*4.36}s`;
  });
  lake.prepend(art);
})();
