/* Viewport controller: no business data, persistence, or authentication changes. */
(()=>{'use strict';
 const root=document.documentElement,vv=window.visualViewport;
 const mobile=window.matchMedia('(max-width:1023px)');
 let pending=0;
 function sync(){
  pending=0;
  const height=Math.round(vv?.height||window.innerHeight);
  const offset=Math.max(0,Math.round(vv?.offsetTop||0));
  const focused=document.activeElement;
  const editing=!!focused&&((focused.matches('textarea,input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=color]):not([type=range]):not([type=hidden])'))||focused.isContentEditable);
  const keyboard=mobile.matches&&editing&&(!vv||vv.scale<=1.05)&&window.innerHeight-height>120;
  root.style.setProperty('--lm-visual-height',height+'px');
  root.style.setProperty('--lm-visual-top',offset+'px');
  root.dataset.keyboardOpen=String(!!keyboard);
 }
 function schedule(){if(!pending)pending=requestAnimationFrame(sync);}
 for(const event of ['resize','orientationchange','pageshow'])window.addEventListener(event,schedule,{passive:true});
 vv?.addEventListener('resize',schedule,{passive:true});vv?.addEventListener('scroll',schedule,{passive:true});
 document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
 schedule();
})();