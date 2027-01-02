/* Viewport controller: no business data, persistence, or authentication changes. */
(()=>{'use strict';
 const root=document.documentElement,vv=window.visualViewport;
 const mobile=window.matchMedia('(max-width:1023px)');
 let pending=0,previousHeight=-1,previousOffset=-1,previousKeyboard=null;
 function sync(){
  pending=0;
  const height=Math.round(vv?.height||window.innerHeight);
  const offset=Math.max(0,Math.round(vv?.offsetTop||0));
  const focused=document.activeElement;
  const editing=!!focused&&((focused.matches('textarea,input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=color]):not([type=range]):not([type=hidden])'))||focused.isContentEditable);
  const keyboard=mobile.matches&&editing&&(!vv||vv.scale<=1.05)&&window.innerHeight-height>120;
  // Repeated focus/viewport events must not invalidate style with unchanged values.
  if(height!==previousHeight){previousHeight=height;root.style.setProperty('--lm-visual-height',height+'px')}
  if(offset!==previousOffset){previousOffset=offset;root.style.setProperty('--lm-visual-top',offset+'px')}
  if(!!keyboard!==previousKeyboard){previousKeyboard=!!keyboard;root.dataset.keyboardOpen=String(previousKeyboard)}
 }
 function schedule(){if(!pending)pending=requestAnimationFrame(sync);}
 for(const event of ['resize','orientationchange','pageshow'])window.addEventListener(event,schedule,{passive:true});
 vv?.addEventListener('resize',schedule,{passive:true});vv?.addEventListener('scroll',schedule,{passive:true});
 document.addEventListener('focusin',schedule);document.addEventListener('focusout',schedule);
 schedule();
})();