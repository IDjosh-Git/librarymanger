/* V8.22 — shared modal scroll and focus coordination. */
(()=>{'use strict';
 const root=document.documentElement,selector='dialog[open],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]',candidates='dialog,[role="dialog"],[role="alertdialog"]';
 const visible=el=>el?.isConnected&&!el.closest('[hidden]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
 let stack=[],saved=null,lastOutside=null,correcting=false;
 const focusable='button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"]),summary,[contenteditable="true"]';
 const items=el=>[...el.querySelectorAll(focusable)].filter(x=>x.tabIndex>=0&&!x.closest('[inert]')&&visible(x));
 const native=el=>el?.tagName==='DIALOG'&&el.open;
 const managedElsewhere=()=>document.body.matches('.mobile-menu-open,.inventory-filter-modal-open,.book-guide-sheet-open');
 function find(){
  const active=[...document.querySelectorAll(selector)].filter(visible);
  stack=stack.filter(el=>active.includes(el));
  for(const el of active)if(!stack.includes(el))stack.push(el);
  return [...stack].reverse().find(native)||stack.at(-1)||null;
 }
 function sync(){
  const modal=find(),resume=root.hasAttribute('data-lm-resume'),locked=!!modal||resume;
  if(locked&&!saved)saved={x:window.scrollX,y:window.scrollY,external:managedElsewhere(),focus:lastOutside,resume};
  if(locked&&saved&&managedElsewhere())saved.external=true;
  root.classList.toggle('lm-modal-locked',locked);
  if(!locked&&saved){
   const old=saved;saved=null;
   if(!old.external&&!old.resume&&Math.abs(window.scrollY-old.y)>1)window.scrollTo({left:old.x,top:old.y,behavior:'instant'});
   if(old.focus&&visible(old.focus)&&(document.activeElement===document.body||!visible(document.activeElement)))old.focus.focus({preventScroll:true});
  }
  return modal;
 }
 function moveFocus(modal,backward=false){
  if(!modal||native(modal))return;
  const list=items(modal),target=backward?list.at(-1):list[0];
  correcting=true;
  if(target)target.focus({preventScroll:true});else{if(!modal.hasAttribute('tabindex'))modal.tabIndex=-1;modal.focus({preventScroll:true});}
  correcting=false;
 }
 document.addEventListener('focusin',event=>{
  if(correcting)return;
  const modal=sync();
  if(modal){if(!native(modal)&&!modal.contains(event.target))moveFocus(modal);}
  else if(!root.hasAttribute('data-lm-resume'))lastOutside=event.target;
 },true);
 document.addEventListener('keydown',event=>{
  const modal=sync();if(!modal||native(modal)||event.defaultPrevented)return;
  if(event.key==='Tab'){
   const list=items(modal),first=list[0],last=list.at(-1),focused=document.activeElement;
   if(!first||!modal.contains(focused)||event.shiftKey&&focused===first||!event.shiftKey&&focused===last){event.preventDefault();moveFocus(modal,event.shiftKey);}
  }
 },true);
 function guard(event){if(!root.classList.contains('lm-modal-locked'))return;const modal=find();if((modal&&!modal.contains(event.target)||!modal&&root.hasAttribute('data-lm-resume'))&&event.cancelable)event.preventDefault();}
 document.addEventListener('wheel',guard,{passive:false,capture:true});
 document.addEventListener('touchmove',guard,{passive:false,capture:true});
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.type==='attributes'?(r.target===root&&r.attributeName==='data-lm-resume'||r.target.matches?.(candidates)||r.target.querySelector?.(candidates)):([...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(candidates)||n.querySelector(candidates)))))){
   const modal=sync();if(modal&&!native(modal)&&!modal.contains(document.activeElement))moveFocus(modal);
  }
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','aria-modal']});
 observer.observe(root,{attributes:true,attributeFilter:['data-lm-resume']});
 document.addEventListener('close',sync,true);sync();
})();
