/* Library Manager RC63 - online-required app with safe static asset caching.
   Only public app files and pinned library scripts are cached. Account data,
   uploaded book images, Supabase/auth requests and API responses are NEVER cached.
   Those remain in Supabase or the authenticated user's IndexedDB scan journal. */
'use strict';
const VERSION='lm-app-shell-v8-appearance-review-51',SHELL='lm-app-shell-v8-appearance-review-51',LIBRARIES='lm-libraries-rc103-pwa1';
const RELEASE='__LM_RELEASE__';
self.addEventListener('message',event=>{if(event.data?.type==='LM_RELEASE'&&event.ports?.[0])event.ports[0].postMessage({release:RELEASE})});
const PAGES=['/','/index.html','/book-of-the-week.html','/reading-guide.html'];
const LOCAL=[
 '/assets/library-shelves-fallback.jpg',
 '/assets/library-reading-fallback.jpg',
 '/assets/icons.svg',
 '/assets/library-published-fallback.js?v=2',
 '/assets/library-theme-presets.js?v=1',
 '/assets/library-branding.js?v=v834',
 '/assets/library-color-tokens.css?v=rc79',
 '/assets/library-v813-premium.css?v=1',
 '/assets/library-v813-experience.js?v=1',
 '/assets/library-modal-experience.js?v=1',
 '/assets/library-loader.js?v=1',
 '/assets/library-workspace-assets.js?v=1',
 '/assets/feature-scripts.js?v=1',
 '/assets/book-identifiers.js?v=5.36.0',
 '/assets/scan-extraction.js?v=6.0.0-rc101',
 '/assets/scan-recognition-policy.js?v=5.35.0',
 '/assets/ocr-quality.js?v=6.0.0-rc100',
 '/assets/scan-upload-dedup.js?v=5.51.0',
 '/assets/scan-stream.js?v=5.32.0',
 '/assets/scan-resume.js?v=5.51.0',
 '/assets/scan-progress.js?v=5.32.0',
 '/assets/scan-inventory-match.js?v=5.37.0',
 '/assets/scan-auto-route.js?v=6.0.0-rc100',
 '/assets/isbn-crop.js',
 '/assets/review-excel.js',
 '/assets/scanned-books.js',
 '/assets/inventory-grouping.js?v=5.36.0',
 '/assets/inventory-column-filters.js',
 '/assets/dashboard-metrics.js?v=v88',
 '/assets/overdue-notifications.js',
 '/assets/compact-card-insights.js?v=5.17.0',
 '/assets/premium-progress-upload.js?v=5.54.0',
 '/assets/book-guide-format.js',
 '/assets/book-guide.js?v=v810',
 '/assets/search-studio.js?v=3',
 '/assets/public-contact.js?v=rc95',
 '/assets/library-manager-v542.css?v=v861',
 '/assets/library-theme-rc62.css?v=rc65',
 '/assets/library-theme-rc65-contrast.css?v=rc66',
 '/assets/library-theme-rc66-unified.css?v=rc66-theme5',
 '/assets/library-theme-rc67-navigation-ai.css?v=rc67-theme3',
 '/assets/library-theme-rc68-ai-layout.css?v=rc68-theme5',
 '/assets/library-theme-rc69-responsive.css?v=rc69-theme3',
 '/assets/library-theme-rc70-notification-hero.css?v=rc70',
 '/assets/library-theme-rc71-ai-icons.css?v=rc71-theme5',
 '/assets/library-theme-rc72-ai-contrast.css?v=rc72-theme3',
 '/assets/library-theme-rc73-ai-premium.css?v=rc73-theme5',
 '/assets/library-theme-rc74-ai-sidebar-collapse.css?v=rc74-v861',
 '/assets/library-theme-rc75-ai-compact-compose.css?v=rc75',
 '/assets/library-theme-rc76-ai-chat-options.css?v=rc76-theme3',
 '/assets/library-sidebar-rc77.css?v=rc77',
 '/assets/library-brand-rc78.css?v=rc82',
 '/assets/library-dark-rc81.css?v=rc81',
 '/assets/library-review-rc82-mobile.css?v=rc94-v861',
 '/assets/library-spacing-rc83.css?v=rc83-inventory-subject',
 '/assets/library-appearance-rc84.css?v=rc84',
 '/assets/library-appearance-rc85.css?v=rc92',
 '/assets/library-appearance-rc85.css?v=rc85',
 '/assets/library-mobile-premium.css?v=rc88',
 '/assets/library-mobile-premium.css?v=rc87',
 '/assets/account-settings-rc89.css?v=rc92-v861',
 '/assets/library-workflow.css?v=3',
 '/assets/library-inventory-rc86-responsive.css?v=rc86',
 '/assets/library-layout-rc90.css?v=v86',
 '/assets/connection-state.css?v=v89-2',
 '/assets/library-v8-defaults.css?v=1-v833',
 '/assets/library-v8-theme.css?v=2',
 '/assets/library-v81-access.css?v=2',
 '/assets/library-v82-responsive.css?v=2',
 '/assets/library-responsive.js?v=1',
 '/assets/library-v83-workspace.css?v=31',
 '/assets/automation-centre.js?v=6.0.0-rc99',
 '/assets/operations-integration.js?v=6.0.0-rc99',
 '/assets/member-reservations.js?v=6.0.0-rc19',
 '/assets/daily-visit-register.js?v=v89',
 '/assets/lending-catalogue.js?v=5.46.0',
 '/assets/inventory-display.js?v=2',
 '/assets/pwa-install.js?v=v811',
 '/assets/ux-refinement.js?v=rc65',
 '/assets/account-settings-rc89.js?v=v83-6',
 '/assets/reading-guide.js?v=rc99-v85',
 '/assets/reading-v542.css?v=rc65-v861',
 '/assets/book-of-the-week.js?v=rc99',
 '/assets/book-of-week-v542.css?v=rc65-v861'
];
const EXTERNAL=[
 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.115.0/dist/umd/supabase.min.js'
];
const CDN='https://cdn.jsdelivr.net/';
const safeLocal=(url,request)=>{
 if(url.origin!==self.location.origin||request.headers.has('authorization'))return false;
 if(request.mode==='navigate')return PAGES.includes(url.pathname)&&!url.search;
 // Public, static files only. Never cache arbitrary same-origin responses.
 return url.pathname.startsWith('/assets/')&&/\.(?:css|js|svg|png|jpe?g|webp|woff2?)$/i.test(url.pathname)&&[...url.searchParams.keys()].every(key=>key==='v');
};
const externalScript=url=>url.origin===new URL(CDN).origin&&EXTERNAL.includes(url.href);
async function cacheWorkingRequest(cache,request,response){
 if(response&&(response.ok||response.type==='opaque')&&!/\b(?:private|no-store)\b/i.test(response.headers.get('Cache-Control')||'')&&!/\b(?:cookie|authorization)\b/i.test(response.headers.get('Vary')||''))try{await cache.put(request,response.clone())}catch{}
 return response;
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(SHELL);
  await Promise.allSettled(LOCAL.map(async pathname=>{
   const req=new Request(new URL(pathname,self.location.origin),{cache:'reload'});
   try{await cacheWorkingRequest(cache,req,await fetch(req))}catch{}
  }));
  const deps=await caches.open(LIBRARIES);
  await Promise.allSettled(EXTERNAL.filter(url=>url.includes('/@supabase/')).map(async url=>{
   const req=new Request(url,{mode:'no-cors',cache:'reload'});
   try{await cacheWorkingRequest(deps,req,await fetch(req))}catch{}
  }));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('lm-')&&![SHELL,LIBRARIES].includes(k)).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
const OFFLINE_HTML="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"color-scheme\" content=\"light dark\"><title>Connection unavailable — Library Manager</title><style>body{margin:0;font:1rem/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;min-height:100dvh;background:Canvas;color:CanvasText}main{box-sizing:border-box;width:min(calc(100% - 32px),27rem);padding:24px;text-align:center;border:1px solid GrayText;border-radius:16px}svg{width:40px;height:40px;margin:0 auto 12px}h1{font-size:1.5rem;line-height:1.25;margin:8px 0 12px}p{margin:0 0 16px}button{width:100%;min-height:44px;font:inherit;font-weight:600;color:ButtonText;background:ButtonFace;border:1px solid ButtonText;border-radius:8px;padding:10px 16px;cursor:pointer}button:focus-visible{outline:2px solid Highlight;outline-offset:3px}small{display:block;margin:14px 0 0}</style></head><body><main><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" aria-hidden=\"true\"><path d=\"M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M9 16a5 5 0 0 1 6 0M12 20h.01M3 3l18 18\"/></svg><small>Library Manager</small><h1 id=\"title\">Unable to reach the library</h1><p id=\"message\">Your connection may be slow or the service may be temporarily unavailable. Check your network and try again.</p><button id=\"retry\" type=\"button\">Try again</button><small id=\"status\" role=\"status\">Sign-in and live records require an internet connection.</small></main><script>function update(){var offline=navigator.onLine===false;document.getElementById('title').textContent=offline?'No internet connection':'Unable to reach the library';document.getElementById('message').textContent=offline?'Connect to Wi-Fi or mobile data and try again.':'Your connection may be slow or the service may be temporarily unavailable. Check your network and try again.';}function retry(){document.getElementById('status').textContent='Reconnecting…';location.reload()}update();document.getElementById('retry').addEventListener('click',retry);window.addEventListener('offline',update);window.addEventListener('online',retry,{once:true});</script></body></html>";
function unavailablePage(){return new Response(OFFLINE_HTML,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})}
async function boundedFetch(request,ms){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(request,{signal:controller.signal})}finally{clearTimeout(timer)}}
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin===self.location.origin&&url.pathname==='/__lm_worker_release'){event.respondWith(Promise.resolve(new Response(JSON.stringify({release:RELEASE}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})));return;}
 if(externalScript(url)){
  event.respondWith((async()=>{
   const cache=await caches.open(LIBRARIES),saved=await cache.match(request);
   if(saved)return saved;
   try{return await cacheWorkingRequest(cache,request,await fetch(request))}catch{return Response.error()}
  })());return;
 }
 if(!safeLocal(url,request))return;
 const isDoc=request.mode==='navigate';
 event.respondWith((async()=>{
  const cache=await caches.open(SHELL);
  if(!isDoc&&(url.searchParams.has('v')||/^\/assets\/lm-bundle-[a-f0-9]+\.css$/.test(url.pathname))){
   const saved=await cache.match(request);if(saved)return saved;
  }
  try{
   const live=await boundedFetch(request,isDoc?12000:2500);
   if(isDoc&&live.status>=500)return unavailablePage();
   return isDoc?live:cacheWorkingRequest(cache,request,live);
  }catch{}
  if(isDoc)return unavailablePage();
  return await cache.match(request,{ignoreSearch:false})||Response.error();
 })());
});
