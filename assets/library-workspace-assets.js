/* Load the original workspace cascade before revealing authenticated pages. */
(()=>{'use strict';
 let task=null,complete=false;
 function load(){
  if(complete)return Promise.resolve(true);if(task)return task;
  const critical=[...document.querySelectorAll('link[data-lm-full]')];if(!critical.length){complete=true;return Promise.resolve(true);}
  const added=[],finish=window.LibraryPageLoader?.begin('Preparing your workspace');
  task=(async()=>{
   try{
    await Promise.all(critical.map(old=>new Promise((resolve,reject)=>{
     const link=document.createElement('link');link.rel='stylesheet';link.href=old.dataset.lmFull;link.media='not all';added.push(link);
     const timer=setTimeout(()=>reject(Error('Workspace styles timed out')),20000);
     link.onload=()=>{clearTimeout(timer);resolve()};link.onerror=()=>{clearTimeout(timer);reject(Error('Workspace styles could not load'))};old.after(link);
    })));
    for(const link of added)link.media='all';for(const old of critical)old.remove();complete=true;return true;
   }catch(error){for(const link of added)link.remove();throw error;}
   finally{task=null;finish?.();}
  })();return task;
 }
 const modules=new Map();
 function feature(name,globalName){
  if(window[globalName])return Promise.resolve(window[globalName]);
  if(modules.has(name))return modules.get(name);
  if(!['review-excel','isbn-crop','scan-upload-dedup','scan-stream','scan-progress','scan-auto-route','scan-inventory-match'].includes(name))return Promise.reject(Error('Unknown workspace feature'));
  const job=new Promise((resolve,reject)=>{
   const script=document.createElement('script'),release=document.querySelector('meta[name="lm-release"]')?.content;
   script.async=true;script.src='/assets/'+name+'.js'+(release?'?v='+release:'');
   let settled=false;const done=error=>{if(settled)return;settled=true;clearTimeout(timer);if(error){script.remove();reject(error)}else resolve(window[globalName]);};
   const timer=setTimeout(()=>done(Error('Feature download timed out')),15000);
   script.onload=()=>done(window[globalName]?null:Error('Feature failed to initialize'));script.onerror=()=>done(Error('Feature could not load'));document.head.append(script);
  });modules.set(name,job);job.catch(()=>modules.delete(name));return job;
 }
 window.LibraryWorkspaceAssets=Object.freeze({load,feature});
})();
