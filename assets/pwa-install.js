(() => {
 'use strict';
 const release=document.querySelector('meta[name="lm-release"]')?.content;
 let registration=null,registering=false,checkingRelease=false,pendingRelease=null,reloading=false,dirty=false,workerReady=null,workerUpdate=null,readinessEpoch=0,confirmedController=null,lastInteraction=Date.now();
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
 function workerVersion(controller){
  return new Promise(resolve=>{
   if(!controller)return resolve(null);
   const ch=new MessageChannel();let timer;
   const finish=value=>{clearTimeout(timer);ch.port1.close();resolve(value)};
   ch.port1.onmessage=e=>finish(validRelease(e.data?.release)?e.data.release:null);
   ch.port1.start();
   timer=setTimeout(()=>finish(null),5000);
   try{controller.postMessage({type:'LM_RELEASE'},[ch.port2]);}catch{finish(null)}
  });
 }
 async function applyUpdate(manual=false){
  if(!pendingRelease||reloading||document.hidden||navigator.onLine===false)return;
  const notice=banner(),blocked=busy()||(!manual&&(dirty||Date.now()-lastInteraction<5000));
  notice.querySelector('span').textContent=blocked?'Update ready. Finish your work before refreshing.':workerReady!==pendingRelease?'Preparing the new version…':'New version ready. Updating Library Manager…';
  notice.querySelector('button').disabled=busy()||workerReady!==pendingRelease;
  if(blocked||workerReady!==pendingRelease||(sw?.controller&&confirmedController!==sw.controller))return;
  try{if(!manual&&sessionStorage.getItem('lm-reload-attempt')===pendingRelease){notice.querySelector('span').textContent='Update available. Reopen the app if the new version has not loaded.';return;}sessionStorage.setItem('lm-reload-attempt',pendingRelease)}catch{}
  reloading=true;location.reload();
 }
 function requestWorkerUpdate(){
  if(!registration||workerUpdate)return;
  workerUpdate=Promise.resolve().then(()=>registration.update()).catch(()=>{}).finally(()=>{workerUpdate=null});
 }
 async function refreshWorkerReadiness(){
  const target=pendingRelease;if(!target)return;
  const controller=sw?.controller||null,epoch=++readinessEpoch;
  if(controller&&confirmedController===controller&&workerReady===target){await applyUpdate();return}
  let current=null;
  if(controller)current=await workerVersion(controller);
  else if(!registering&&!registration)current=target;
  if(target!==pendingRelease||epoch!==readinessEpoch||controller!==(sw?.controller||null))return;
  // A failed or late reply must not erase a positive confirmation for
  // the same controller. Older in-flight results cannot overwrite it.
  if(current===target){workerReady=target;confirmedController=controller;}
  else if(confirmedController!==controller||workerReady!==target){workerReady=current;confirmedController=null;requestWorkerUpdate();}
  await applyUpdate();
 }
 async function checkRelease(){
  if(!validRelease(release)||checkingRelease||document.hidden||navigator.onLine===false||reloading)return;
  checkingRelease=true;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
  try{const r=await fetch('/release.json',{cache:'no-store',signal:controller.signal});if(!r.ok)return;const remote=(await r.json()).release;
   if(!validRelease(remote)||remote===release){if(remote===release)try{sessionStorage.removeItem('lm-reload-attempt')}catch{}pendingRelease=null;document.getElementById('lm-update-notice')?.remove();return;}
   pendingRelease=remote;
   await refreshWorkerReadiness();
  }catch{}finally{clearTimeout(timeout);checkingRelease=false}
 }
 const register=async()=>{if(sw&&window.isSecureContext){registering=true;try{registration=await sw.register('/sw.js',{scope:'/',updateViaCache:'none'});requestWorkerUpdate()}catch(error){console.info('Service worker unavailable:',error?.message||error)}finally{registering=false}}void checkRelease()};
 sw?.addEventListener('controllerchange',()=>{readinessEpoch++;confirmedController=null;workerReady=null;if(pendingRelease)void refreshWorkerReadiness();else void checkRelease()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkRelease()});
 window.addEventListener('focus',()=>void checkRelease());window.addEventListener('online',()=>void checkRelease());
 setInterval(()=>void checkRelease(),60000);
 setInterval(()=>{if(pendingRelease&&!document.hidden){if(workerReady!==pendingRelease)void refreshWorkerReadiness();else void applyUpdate()}},5000);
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
