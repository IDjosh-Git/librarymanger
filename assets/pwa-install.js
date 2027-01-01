(() => {
 'use strict';
 const release=document.querySelector('meta[name="lm-release"]')?.content;
 let registration=null,registering=false,checkingRelease=false,pendingRelease=null,reloading=false,dirty=false,workerReady=null,workerUpdate=null,workerProbe=null,workerGeneration=0,lastInteraction=Date.now();
 const validRelease=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
 const sw='serviceWorker' in navigator?navigator.serviceWorker:null;
 const protectedPages=new Set(['shelfScan','review','inventory','lend','return','dailyLog','featuredAdmin','contactSettings','accountSettings','adminDirectory','attendance']);
 function busy(){try{return window.LibraryUpdateCanReload?.()===false||!!document.querySelector('dialog[open],#bookGuidePanel:not([hidden]),#memberReservationsBackdrop:not([hidden]),#commandBackdrop:not([hidden]),#mobileNavSheet:not([hidden])')}catch{return true}}
 function capture(e){if(!e.isTrusted)return;lastInteraction=Date.now();const el=e.target;if(!el?.closest)return;
  const panel=el.closest('#libraryArea .panel');
  if((panel&&protectedPages.has(panel.id)&&el.closest('input,textarea,select,[contenteditable],button'))||el.closest('#loggedOut input,#recoveryPanel input,#bookGuideInput'))dirty=true;
 }
 for(const name of ['input','change','submit','click'])document.addEventListener(name,capture,true);
 function banner(){let el=document.getElementById('lm-update-notice');if(el)return el;
  el=document.createElement('aside');el.id='lm-update-notice';el.className='lm-update-notice';el.setAttribute('aria-label','Application update');el.innerHTML='<span role="status" aria-live="polite"></span><button type="button">Refresh when ready</button>';document.body.append(el);
  el.querySelector('button').onclick=()=>{if(busy())return;if(dirty&&!window.confirm('Refresh Library Manager? Unsaved fields may be lost.'))return;dirty=false;void applyUpdate(true)};return el;
 }
 function requestWorkerUpdate(){if(!registration||workerUpdate)return;workerUpdate=Promise.resolve().then(()=>registration.update()).catch(()=>{}).finally(()=>{workerUpdate=null})}
 async function workerVersion(){
  if(!sw?.controller)return !registering&&!registration?pendingRelease:null;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
  try{const response=await fetch('/__lm_worker_release',{cache:'no-store',signal:controller.signal});if(!response.ok)return null;const data=await response.json();return validRelease(data.release)?data.release:null}catch{return null}finally{clearTimeout(timer)}
 }
 async function confirmWorker(){
  if(workerProbe||!pendingRelease||reloading)return;const target=pendingRelease,generation=workerGeneration;
  workerProbe=true;try{const version=await workerVersion();if(target!==pendingRelease||generation!==workerGeneration)return;
   if(version===target)workerReady=target;else if(workerReady!==target)requestWorkerUpdate();
   await applyUpdate();
  }finally{workerProbe=null}
 }
 async function applyUpdate(manual=false){
  if(!pendingRelease||reloading||document.hidden||navigator.onLine===false)return;
  const notice=banner(),blocked=busy()||(!manual&&(dirty||Date.now()-lastInteraction<5000));
  notice.querySelector('span').textContent=blocked?'Update ready. Finish your work before refreshing.':workerReady!==pendingRelease?'Preparing the new version…':'New version ready. Updating Library Manager…';
  notice.querySelector('button').disabled=busy()||workerReady!==pendingRelease;
  if(blocked||workerReady!==pendingRelease)return;
  try{if(!manual&&sessionStorage.getItem('lm-reload-attempt')===pendingRelease){notice.querySelector('span').textContent='Update available. Reopen the app if the new version has not loaded.';return;}sessionStorage.setItem('lm-reload-attempt',pendingRelease)}catch{}
  reloading=true;location.reload();
 }
 async function checkRelease(){
  if(!validRelease(release)||checkingRelease||document.hidden||navigator.onLine===false||reloading)return;
  checkingRelease=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
  try{const r=await fetch('/release.json',{cache:'no-store',signal:controller.signal});if(!r.ok)return;const data=await r.json(),remote=data.release;
   if(!validRelease(remote)||remote===release){if(remote===release)try{sessionStorage.removeItem('lm-reload-attempt')}catch{}pendingRelease=null;document.getElementById('lm-update-notice')?.remove();return;}
   if(pendingRelease!==remote){pendingRelease=remote;workerReady=null;workerGeneration++;}
   // Fingerprinted entry assets cannot hit a previous worker's cache. The
   // navigation itself is network-only, so worker activation need not block it.
   if(data.assetVersion===remote){workerReady=remote;requestWorkerUpdate();await applyUpdate();}else await confirmWorker();
  }catch{}finally{clearTimeout(timer);checkingRelease=false}
 }
 const register=async()=>{if(sw&&window.isSecureContext){registering=true;try{registration=await sw.register('/sw.js',{scope:'/',updateViaCache:'none'});requestWorkerUpdate()}catch(error){console.info('Service worker unavailable:',error?.message||error)}finally{registering=false}}void checkRelease()};
 sw?.addEventListener('controllerchange',()=>{workerGeneration++;void checkRelease()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkRelease()});
 window.addEventListener('focus',()=>void checkRelease());window.addEventListener('online',()=>void checkRelease());
 setInterval(()=>void checkRelease(),60000);
 setInterval(()=>{if(pendingRelease&&!document.hidden){if(workerReady!==pendingRelease)void confirmWorker();else void applyUpdate()}},5000);
 if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
 function init(){
  if(document.getElementById('lm-connection-dialog'))return;
  const dialog=document.createElement('dialog');
  dialog.id='lm-connection-dialog';
  dialog.className='lm-connection-dialog';
  dialog.setAttribute('aria-labelledby','lm-connection-title');
  dialog.setAttribute('aria-describedby','lm-connection-message');
  dialog.innerHTML='<h2 id="lm-connection-title"></h2><p id="lm-connection-message"></p><button type="button" id="lm-connection-retry">Try again</button><p class="lm-connection-status" role="status" aria-live="polite"></p>';
  document.body.append(dialog);
  const title=dialog.querySelector('h2'),message=dialog.querySelector('#lm-connection-message'),retry=dialog.querySelector('button'),status=dialog.querySelector('[role=status]');
  let checking=false;
  function show(){
   const offline=navigator.onLine===false;
   title.textContent=offline?'No internet connection':'Connection unavailable';
   message.textContent=offline?'Reconnect to continue using Library Manager. Your open work will stay on this page.':'Library Manager cannot reach its server. Check your connection and try again.';
   if(!dialog.open)dialog.showModal();
  }
  function hide(){if(dialog.open)dialog.close();status.textContent='';}
  async function check(){
   if(checking)return;
   if(navigator.onLine===false){show();status.textContent='Waiting for internet connection…';return;}
   checking=true;retry.disabled=true;status.textContent='Checking connection…';
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
   try{
    const response=await fetch('/manifest.webmanifest',{cache:'no-store',signal:controller.signal});
    if(!response.ok||navigator.onLine===false)throw Error('Connection unavailable');
    hide();
   }catch{show();status.textContent='Still unable to connect. Please try again.';}
   finally{clearTimeout(timer);checking=false;retry.disabled=false;}
  }
  dialog.addEventListener('cancel',event=>event.preventDefault());
  retry.addEventListener('click',check);
  window.addEventListener('offline',()=>{show();status.textContent='Waiting for internet connection…';});
  window.addEventListener('online',check);
  if(navigator.onLine===false)show();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
