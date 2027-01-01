/* Release-scoped, retryable assets. Only allow-listed local modules may be loaded. */
(()=>{'use strict';
 const names=Object.freeze({reviewExcel:['review-excel.js','LibraryReviewExcel'],isbnCrop:['isbn-crop.js','LibraryIsbnCrop'],scanDedup:['scan-upload-dedup.js','LibraryScanDedup'],scanStream:['scan-stream.js','LibraryScanStream'],scanProgress:['scan-progress.js','LibraryScanProgress'],scanAutoRoute:['scan-auto-route.js','LibraryScanAutoRoute'],scanMatch:['scan-inventory-match.js','LibraryInventoryScanMatch']});
 const pending=new Map();let full=null;
 const release=document.querySelector('meta[name="lm-release"]')?.content;
 function load(name){
  const spec=Object.hasOwn(names,name)?names[name]:null;if(!spec)return Promise.resolve(false);
  if(window[spec[1]])return Promise.resolve(true);
  if(pending.has(name))return pending.get(name);
  const script=document.createElement('script');script.async=true;script.src='/assets/'+spec[0]+(release?'?v='+encodeURIComponent(release):'');
  const job=new Promise(resolve=>{let done=false;const timer=setTimeout(()=>finish(false),12000);
   function finish(ok){if(done)return;done=true;clearTimeout(timer);script.onload=script.onerror=null;if(!ok)script.remove();resolve(Boolean(ok&&window[spec[1]]));}
   script.onload=()=>finish(true);script.onerror=()=>finish(false);document.head.append(script);
  }).finally(()=>pending.delete(name));
  pending.set(name,job);return job;
 }
 function workspaceStyles(){
  if(full)return full;
  const initial=[...document.querySelectorAll('link[data-lm-full-href]')];
  if(!initial.length)return Promise.resolve(true);
  const finish=window.LibraryPageLoader?.begin('Preparing workspace');
  full=(async()=>{
   const swaps=initial.map(old=>{
    const link=document.createElement('link');link.rel='stylesheet';link.media='not all';link.href=old.dataset.lmFullHref;
    const ready=new Promise(resolve=>{let settled=false;const timer=setTimeout(()=>done(false),15000);function done(ok){if(settled)return;settled=true;clearTimeout(timer);link.onload=link.onerror=null;resolve(ok);}link.onload=()=>done(true);link.onerror=()=>done(false);old.before(link);});
    return {old,link,ready};
   });
   const success=(await Promise.all(swaps.map(s=>s.ready))).every(Boolean);
   if(!success){for(const s of swaps)s.link.remove();return false;}
   // Commit all replacements in one task at the original cascade positions.
   for(const {old,link} of swaps){link.media='all';old.remove();}
   return true;
  })().finally(()=>{finish?.();full=null;});
  return full;
 }
 window.LibraryAssets=Object.freeze({load,workspaceStyles});
})();
