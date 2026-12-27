/* Feature dependencies are loaded only when needed, with pinned URLs and retry support. */
(function(root){
 'use strict';
 const libraries=Object.freeze({"barcode":{"global":"Html5Qrcode","url":"https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js"},"xlsx":{"global":"XLSX","url":"https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"},"zip":{"global":"JSZip","url":"https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"}});
 const pending=new Map();
 function load(name){
  const entry=libraries[name];
  if(!Object.prototype.hasOwnProperty.call(libraries,name))return Promise.resolve(false);
  if(root[entry.global])return Promise.resolve(true);
  if(pending.has(name))return pending.get(name);
  let settle;
  const result=new Promise(resolve=>{settle=resolve;});
  pending.set(name,result);
  const script=document.createElement('script');
  script.async=true;script.src=entry.url;
  let done=false;
  const timer=setTimeout(()=>finish(false),15000);
  function finish(ok){
   if(done)return;done=true;clearTimeout(timer);pending.delete(name);
   script.onload=null;script.onerror=null;if(!ok)script.remove();
   settle(Boolean(ok&&root[entry.global]));
  }
  script.onload=()=>finish(Boolean(root[entry.global]));script.onerror=()=>finish(false);
  try{document.head.append(script)}catch{finish(false)}
  return result;
 }
 root.LibraryFeatureScripts=Object.freeze({load});
})(window);
