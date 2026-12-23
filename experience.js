import Lenis from './vendor/lenis.js';

const select = selector => document.querySelector(selector);
const hero = select('.hero');
const film = select('.piping');
const canvas = select('#atelier');
const root = document.documentElement;
const dialog = select('dialog');
const header = select('header');
const progressBar = select('.progress');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover:hover) and (pointer:fine)');
const desktop = matchMedia('(min-width: 901px)');
const stacked = matchMedia('(max-width:680px), (max-height:600px)');
const pointer = {x:0,y:0};
const mouse = {x:0,y:0};
const state = {travel:0,light:0,focus:0,featured:1,scale:1,intensity:1,reveal:0,drift:0};
const {gsap,ScrollTrigger} = window;
gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

let studio, lenis, journey, mobile, generation = 0;
let targetTime = 0;
const chapters = [hero,select('.ingredients'),select('.craft')];
const links = [...document.querySelectorAll('nav > a')];
const blocks = ['#cakes','#custom','#help','#contact'].map(select);
const cursor = select('.pointer');
const dot = select('.pointer-dot');
let hover, magnetic, tilt;
const spring = {x:0,y:0,vx:0,vy:0};
let cursorEnabled = false;
let inView = false;

function seek() {
  if (film.readyState < 1 || film.seeking || !Number.isFinite(film.duration)) return;
  const next = Math.min(film.duration - .034, targetTime * film.duration);
  if (Math.abs(film.currentTime - next) > .016) film.currentTime = next;
}
film.addEventListener('loadedmetadata',seek);
film.addEventListener('seeked',seek);
film.addEventListener('loadeddata',() => film.classList.add('decoded'));
film.addEventListener('error',() => film.classList.remove('decoded'));

function setCurrent(hash) {
  for (const link of links) {
    if (link.hash === hash && !link.hasAttribute('aria-current')) link.setAttribute('aria-current','location');
    else if (link.hash !== hash) link.removeAttribute('aria-current');
  }
}

function chapterState(progress) {
  state.rightCopy = gsap.utils.clamp(0,1,Math.min((progress-.19)/.085,(.54-progress)/.09));
  const active = progress < .21 ? 0 : progress < .51 ? 1 : 2;
  chapters.forEach((element,i) => {
    if (element.inert !== (i !== active)) element.inert = i !== active;
  });
  if (progress > .27 && !film.hasAttribute('src') && desktop.matches && !navigator.connection?.saveData) {
    film.src = 'media/piping.mp4';
    film.load();
  }
  targetTime = gsap.utils.clamp(0,1,(progress-.605)/.18);
  seek();
}

function introTimeline() {
  const timeline = gsap.timeline({
    defaults:{ease:'sine.inOut'},
    scrollTrigger:{
      trigger:'.journey', start:'top top', end:'bottom bottom', scrub:true,
      invalidateOnRefresh:true, onUpdate:self => chapterState(self.progress)
    }
  });
  const move = (target, values, start, duration) => timeline.to(target,{...values,duration},start);
  move(state,{travel:1,light:.6,focus:.84},0,.38);
  move(state,{travel:.26,light:1,focus:1},.38,.32);
  move(state,{travel:.73,light:.21,focus:.12,scale:.65},.70,.30);
  move('.copy',{xPercent:-18,yPercent:-9,opacity:0},.018,.18);
  move('.hero-foot',{opacity:0,y:22},0,.13);
  move('.art',{scale:1.45,xPercent:-10},0,.3);
  move('.hero',{opacity:0},.12,.15);
  move('.ingredients',{opacity:1},.12,.16);
  timeline.fromTo('.ingredients .plate',{scale:1.28,xPercent:9},{scale:1,xPercent:-5,duration:.42},.12);
  timeline.fromTo('.ingredients .narration',{xPercent:7,opacity:0},{xPercent:0,opacity:1,duration:.14},.18);
  move('.ingredients .narration',{opacity:0,yPercent:-18},.42,.09);
  move('.ingredients',{opacity:0},.43,.14);
  move('.craft',{opacity:1},.43,.14);
  timeline.fromTo('.craft .plate',{scale:1.18,xPercent:-7},{scale:1,xPercent:0,duration:.5},.49);
  timeline.fromTo('.craft .narration',{xPercent:-10,opacity:0},{xPercent:0,opacity:1,duration:.14},.47);
  move(film,{opacity:1},.6,.065);
  move('.pour',{opacity:1},.755,.10);
  move('.craft .plate',{opacity:.36},.925,.075);
  chapterState(timeline.scrollTrigger.progress);
  return timeline;
}

function setup() {
  const id = ++generation;
  const minimal = reduced.matches;
  const enhanced = !minimal && desktop.matches && fine.matches && !stacked.matches;
  cursorEnabled = enhanced;
  resetPointer();
  lenis?.destroy();
  lenis = null;
  studio?.dispose();
  studio = null;
  root.classList.remove('three-ready');
  if (journey) {
    journey.scrollTrigger.kill();
    journey.revert();
    journey = null;
  }
  mobile?.revert();
  mobile = null;
  chapters.forEach(el => el.inert = false);
  gsap.killTweensOf(state,'featured');
  Object.assign(state,{travel:0,light:0,focus:0,scale:1,reveal:1,rightCopy:0,
    featured:Number(hero.querySelector('.truffle').classList.contains('active'))});
  if (enhanced) {
    lenis = new Lenis({autoRaf:false,lerp:.105,prevent:node => node.tagName === 'DIALOG'});
    lenis.on('scroll',ScrollTrigger.update);
    const image = select('.truffle img');
    Promise.all([import('./atelier.js'), image.decode()]).then(([module]) => {
      if (id !== generation) return;
      studio = module.createAtelier(canvas,image);
      if (studio) {
        studio.draw(state,mouse,gsap.ticker.time);
        root.classList.add('three-ready');
      }
    }).catch(error => console.warn('Using the photographic backdrop.',error));
  }
  if (!minimal && !stacked.matches) journey = introTimeline();
  if (!minimal && stacked.matches) {
    mobile = gsap.context(() => {
      gsap.to('.pour',{opacity:1,ease:'none',scrollTrigger:{trigger:'.craft',start:'top 47%',end:'top 6%',scrub:true}});
      for (const element of document.querySelectorAll('.chapter .plate')) {
        gsap.fromTo(element,{scale:1.15,yPercent:6},{scale:1,yPercent:-4,ease:'none',
          scrollTrigger:{trigger:element.parentNode,start:'top bottom',end:'bottom top',scrub:true}});
      }
    });
  }
  ScrollTrigger.refresh();
  updatePage();
}

function updatePage() {
  const threshold = innerHeight * .48;
  const tops = blocks.map(element => element.getBoundingClientRect().top);
  let current = '#home';
  if (!journey ? select('#story').getBoundingClientRect().top < threshold :
      (journey?.scrollTrigger.progress || 0) >= .2) current = '#story';
  if (tops[0] <= threshold) current = '#cakes';
  if (tops[1] <= threshold) current = '#custom';
  if (tops[2] <= threshold || scrollY + innerHeight >= root.scrollHeight - 5) current = '#contact';
  setCurrent(current);
  header.classList.toggle('solid',scrollY > 32);
  const progress = scrollY / Math.max(1,root.scrollHeight - innerHeight);
  progressBar.style.transform = 'scaleX(' + progress + ')';
  // Carry the studio light and nearby fragments past the pinned portion.
  const mix = gsap.utils.clamp(0,1,1-tops[0]/innerHeight);
  state.drift = gsap.utils.clamp(0,1,(innerHeight-tops[0])/Math.max(1,root.scrollHeight-blocks[0].offsetTop));
  // The carousel and the camera have independent fades, even mid-swipe.
  state.entrance = 1 - smooth((journey?.scrollTrigger.progress || 0) - .12,.15);
  state.intensity = 1 - smooth(mix,1) * .72;
  document.body.style.setProperty('--warmth',(.18 + mix*.3 + .27*Math.sin(progress * 8)).toFixed(3));
  if (inView) {
    const node = document.elementFromPoint((pointer.x+1)*innerWidth/2,(1-pointer.y)*innerHeight/2);
    changeHover(node?.closest('a,button,summary,[data-cursor]'));
  }
}
function smooth(value, duration) {
  const t = gsap.utils.clamp(0,1,value / duration);
  return t*t*(3-2*t);
}
export function updateCake(active) {
  if (reduced.matches) return;
  gsap.to(state,{featured:active ? 1 : 0,duration:.56,ease:'sine.inOut',overwrite:'auto'});
}
export function refreshLayout() {
  ScrollTrigger.refresh();
  lenis?.resize();
  updatePage();
}

function navigate(event) {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = select(link.hash);
  if (!target) return;
  event.preventDefault();
  const offset = select('header').offsetHeight;
  const position = link.hash === '#story' && journey ?
    journey.scrollTrigger.start + .34 * (journey.scrollTrigger.end - journey.scrollTrigger.start) :
    Math.max(0,scrollY + target.getBoundingClientRect().top - offset);
  history.replaceState(null,'',link.hash);
  if (lenis) {
    lenis.start();
    const distance = Math.abs(position-scrollY)/innerHeight;
    lenis.scrollTo(position,{force:true,duration:Math.min(1.48,.52+.36*Math.sqrt(distance)),
      easing:t=>t*t*(3-2*t)});
  }
  else window.scrollTo({top:position,behavior:reduced.matches?'instant':'smooth'});
  target.tabIndex = -1;
  if (target.inert && journey) {
    const focusChapter = () => {
      if (target.inert) return;
      observer.disconnect();
      target.focus({preventScroll:true});
    };
    const observer = new MutationObserver(focusChapter);
    observer.observe(target,{attributes:true,attributeFilter:['inert']});
    setTimeout(()=>observer.disconnect(),1600);
  } else target.focus({preventScroll:true});
}

function resetPointer() {
  inView = false;
  root.classList.remove('use-pointer');
  pointer.x = pointer.y = 0;
  changeHover(null);
}
function changeHover(next) {
  if (next === hover) return;
  if (magnetic) gsap.to(magnetic,{x:0,y:0,duration:.42,ease:'back.out(1.3)',overwrite:'auto'});
  if (tilt) gsap.to(tilt,{rotateX:0,rotateY:0,duration:.44,ease:'power3.out',overwrite:'auto'});
  hover = next;
  magnetic = next?.matches('.primary,.slider .circle') ? next : null;
  tilt = next?.matches('.cover') ? next : null;
  const label = next?.dataset.cursor || (tilt && !next.matches('.save') ? 'View' : '');
  cursor.querySelector('span').textContent = label;
  cursor.classList.toggle('large',!!label);
  cursor.classList.toggle('over',!!next);
  const offsetLabel = !!label && next.matches('.primary,.explore');
  cursor.classList.toggle('caption',offsetLabel);
  dot.classList.toggle('small',!!label && !offsetLabel);
}
function movePointer(event) {
  if (!cursorEnabled || event.pointerType === 'touch' || dialog.open) return;
  const {clientX:x,clientY:y} = event;
  if (!inView) {
    spring.x = x;
    spring.y = y;
    spring.vx = spring.vy = 0;
    inView = true;
    root.classList.add('use-pointer');
  }
  pointer.x = 2*x/innerWidth-1;
  pointer.y = 1-2*y/innerHeight;
  dot.style.transform = 'translate3d('+x+'px,'+y+'px,0)';
  const next = event.target.closest('a,button,summary,[data-cursor]');
  changeHover(next);
  if (!magnetic && !tilt) return;
  const rect = (magnetic || tilt).getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dx = (x - rect.left)/rect.width - .5;
  const dy = (y - rect.top)/rect.height - .5;
  if (magnetic) gsap.to(magnetic,{x:dx*13,y:dy*9,duration:.28,overwrite:'auto'});
  if (tilt) gsap.to(tilt,{rotateX:-dy*7,rotateY:dx*8,transformPerspective:900,duration:.42,overwrite:'auto'});
}
function ripple(event) {
  if (!inView || event.button !== 0 || event.pointerType === 'touch' || dialog.open) return;
  const ring = document.createElement('i');
  ring.className = 'ripple';
  ring.style.left = event.clientX+'px';
  ring.style.top = event.clientY+'px';
  document.body.append(ring);
  gsap.fromTo(ring,{scale:.48},{scale:3.25,autoAlpha:0,duration:.49,ease:'power2.out',onComplete:()=>ring.remove()});
}
let lastDraw = 0, lastScroll = -1;
function tick(time, delta) {
  if (document.hidden) return;
  lenis?.raf(time*1000);
  const dt = Math.min(1.6,delta/16.67);
  if (inView) {
    // Exact damped spring step, independent of screen refresh rate.
    const decay = Math.exp(-.46*dt);
    const c = Math.cos(.28*dt), s = Math.sin(.28*dt)/.28;
    const x = (pointer.x+1)*innerWidth/2, y = (1-pointer.y)*innerHeight/2;
    const dx = spring.x-x, dy = spring.y-y;
    spring.x = x + decay*(dx*(c+.46*s)+spring.vx*s);
    spring.y = y + decay*(dy*(c+.46*s)+spring.vy*s);
    spring.vx = decay*(spring.vx*(c-.46*s)-.29*dx*s);
    spring.vy = decay*(spring.vy*(c-.46*s)-.29*dy*s);
    cursor.style.transform = 'translate3d('+spring.x+'px,'+spring.y+'px,0)';
  }
  if (!studio || dialog.open) return;
  const ease = 1-Math.exp(-.096*dt);
  mouse.x += (pointer.x-mouse.x)*ease;
  mouse.y += (pointer.y-mouse.y)*ease;
  const idle = lastScroll === scrollY && Math.abs(mouse.x-pointer.x)+Math.abs(mouse.y-pointer.y)<.002;
  if (idle && time-lastDraw < (state.drift > .2 ? .041 : .015)) return;
  lastScroll = scrollY;
  lastDraw = time;
  studio.draw(state,mouse,time);
}

export function initExperience() {
  setup();
  if (!reduced.matches && scrollY < 10) {
    gsap.from('.copy h1',{clipPath:'inset(0 0 100% 0)',duration:1.04,ease:'power3.out'});
    gsap.from('.scene.active',{scale:1.06,duration:1.36,ease:'power3.out'});
    gsap.from(state,{reveal:.45,duration:1.3,ease:'power2.out'});
  }
  ScrollTrigger.create({start:0,end:'max',onUpdate:updatePage,onRefresh:updatePage});
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',() => {
    // Follow the ganache down to the shelf, then draw back from the floral detail.
    const enter = (trigger,start,end) => gsap.timeline({
      defaults:{ease:'none'},scrollTrigger:{trigger,start,end,scrub:true}
    });
    enter('.shop','top bottom','top 12%')
      .from('.shop h2 em',{xPercent:18,rotate:4,ease:'sine.out'},0)
      .from('.cards',{transformPerspective:1100,rotateX:4,scale:.94,transformOrigin:'50% 0%'},0);
    enter('.custom','top bottom','bottom top')
      .fromTo('.portrait img',{yPercent:11,scale:1.65},{yPercent:-6,scale:1.14},0)
      .fromTo('.custom-copy h2 em',{xPercent:6},{xPercent:-2},0);
    enter('.finale','top bottom','bottom bottom')
      .fromTo('.final-image',{scale:1.26,yPercent:-7},{scale:1.05,yPercent:0},0)
      .from('.finale h2 em',{xPercent:20,clipPath:'inset(-20% 100% -20% -10%)',ease:'power2.out'},0);
  });
  document.fonts.ready.then(()=>{
    refreshLayout();
    if (journey && location.hash === '#story' && scrollY < 5) {
      const {start,end} = journey.scrollTrigger;
      const y = start + (end-start)*.34;
      if (lenis) lenis.scrollTo(y,{immediate:true});
      else window.scrollTo(0,y);
    }
  });
  document.addEventListener('click',navigate);
  document.addEventListener('pointermove',movePointer,{passive:true});
  document.addEventListener('keydown',event=>{ if (event.key === 'Tab') resetPointer(); });
  document.addEventListener('pointerdown',ripple);
  document.addEventListener('pointerleave',resetPointer);
  window.addEventListener('blur',resetPointer);
  window.addEventListener('resize',()=>studio?.resize());
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    root.classList.remove('three-ready');
  });
  canvas.addEventListener('webglcontextrestored',setup);
  for (const query of [reduced,fine,desktop,stacked]) query.addEventListener('change',setup);
  new MutationObserver(() => {
    resetPointer();
    if (select('dialog').open) lenis?.stop();
    else lenis?.start();
  }).observe(select('dialog'),{attributes:true,attributeFilter:['open']});
  gsap.ticker.add(tick);
  window.addEventListener('pagehide',event=>{
    if (!event.persisted) {
      generation++;
      gsap.ticker.remove(tick);
      studio?.dispose();
      lenis?.destroy();
      ScrollTrigger.killAll();
    }
  });
}
