(() => {
 const themeButton=document.querySelector('.theme-toggle');
 const syncTheme=()=>{const dark=document.documentElement.dataset.theme==='dark';const label=dark?'Switch to light theme':'Switch to dark theme';themeButton?.setAttribute('aria-label',label);themeButton?.setAttribute('title',label);themeButton?.setAttribute('aria-pressed',String(dark));};
 syncTheme();
 themeButton?.addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;try{localStorage.setItem('d2i-theme',theme);}catch(e){}syncTheme();});
 window.addEventListener('storage',e=>{if(e.key==='d2i-theme'){document.documentElement.dataset.theme=e.newValue==='dark'?'dark':'light';syncTheme();}});
 const button=document.querySelector('.menu-toggle'),menu=document.querySelector('#navigation');
 const close=()=>{button?.setAttribute('aria-expanded','false');menu?.classList.remove('open','is-open');};
 button?.addEventListener('click',()=>{const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));menu.classList.toggle('open',open);menu.classList.toggle('is-open',open);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu?.classList.contains('open')){close();button.focus();}});
 menu?.addEventListener('click',e=>{if(e.target.closest('a'))close();});
 const header=document.querySelector('.site-header');
 let compact=false,scrollFrame=0;
 // Separate thresholds prevent header shrinkage and scroll anchoring from
 // repeatedly switching between the expanded and compact heights.
 const syncHeader=()=>{
  scrollFrame=0;
  const y=Math.max(0,window.scrollY);
  const next=compact?y>12:y>96;
  if(next!==compact){
   compact=next;
   document.documentElement.classList.toggle('scrolled',compact);
   header?.classList.toggle('is-scrolled',compact);
  }
 };
 window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(syncHeader);},{passive:true});
 window.addEventListener('pageshow',syncHeader);
 syncHeader();
 const syncHeaderOffset=()=>{if(header)document.documentElement.style.setProperty('--sticky-header-offset',(header.getBoundingClientRect().height+20)+'px');};
 syncHeaderOffset();
 if(header&&window.ResizeObserver)new ResizeObserver(syncHeaderOffset).observe(header);
 ['wheel','touchmove'].forEach(type=>window.addEventListener(type,close,{passive:true}));
 document.addEventListener('keydown',e=>{if(['PageDown','PageUp','ArrowDown','ArrowUp','Home','End',' '].includes(e.key)&&!e.target.matches('input,textarea,select'))close();});
 matchMedia('(min-width:1151px)').addEventListener('change',close);
 document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))close();});
 document.querySelectorAll('[data-portrait]').forEach(i=>{i.addEventListener('contextmenu',e=>e.preventDefault());i.addEventListener('dragstart',e=>e.preventDefault());});
 document.querySelectorAll('a[href]').forEach(a=>{try{const u=new URL(a.href,location.href);if(/^https?:$/.test(u.protocol)&&u.origin!==location.origin){a.target='_blank';a.rel='noopener noreferrer';}}catch{}});
 const papers=[...document.querySelectorAll('[data-publication]')],search=document.querySelector('[data-pub-search]');if(!search)return;
 const era=document.querySelector('[data-pub-era]'),type=document.querySelector('[data-pub-type]');
 const filter=()=>{const q=search.value.trim().toLowerCase();let count=0;papers.forEach(p=>{p.hidden=!(p.textContent.toLowerCase().includes(q)&&(!era||era.value==='all'||era.value===p.dataset.era)&&(type.value==='all'||type.value===p.dataset.type));if(!p.hidden)count++;});document.querySelector('[data-pub-count]').textContent=`${count} ${count===1?'publication':'publications'}`;document.querySelector('[data-pub-empty]').hidden=count>0;};
 search.addEventListener('input',filter);era?.addEventListener('change',filter);type.addEventListener('change',filter);
})();
