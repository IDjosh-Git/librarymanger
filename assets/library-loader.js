/* Small, dependency-free, non-blocking activity indicator. No artificial progress percentage. */
(()=>{'use strict';
 const jobs=new Map(),delay=180,limit=15000;let sequence=0,showTimer=0,el=null,label=null;
 function mount(){if(el?.isConnected&&label?.isConnected&&el.contains(label))return true;el=document.getElementById('lmPageLoader');label=el?.querySelector('[data-lm-loader-label]');return !!(el&&label);}
 function refresh(){
  clearTimeout(showTimer);showTimer=0;
  if(!jobs.size){if(mount()){el.hidden=true;label.textContent='';}return;}
  if(mount()&&!el.hidden){const next=[...jobs.values()].at(-1).label;if(label.textContent!==next)label.textContent=next;return;}
  showTimer=setTimeout(()=>{if(!jobs.size)return;if(!mount()){if(document.readyState==='loading')refresh();return;}label.textContent=[...jobs.values()].at(-1).label;el.hidden=false;},delay);
 }
 function begin(message='Loading library'){
  const id=++sequence,job={label:String(message),timer:0};jobs.set(id,job);
  const done=()=>{if(!jobs.has(id))return;clearTimeout(job.timer);jobs.delete(id);refresh();};
  // The safety cutoff only removes the indicator, not the underlying request.
  // Errors and retry controls belong to the original operation.
  job.timer=setTimeout(done,limit);refresh();return done;
 }
 function clear(){for(const job of jobs.values())clearTimeout(job.timer);jobs.clear();refresh();}
 window.LibraryPageLoader=Object.freeze({begin,clear});
 if(document.readyState==='loading'){const done=begin('Preparing your library');document.addEventListener('DOMContentLoaded',done,{once:true});}
 window.addEventListener('pagehide',clear);
})();
