(() => {
 'use strict';
 const register=()=>{if('serviceWorker' in navigator && window.isSecureContext)navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(registration=>registration.update()).catch(error=>console.info('Service worker unavailable:',error?.message||error));};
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
