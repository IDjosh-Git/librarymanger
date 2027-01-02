(()=>{'use strict';
 const $=id=>document.getElementById(id),all=(q,r=document)=>[...r.querySelectorAll(q)];
 function accountKey(){return ($('who')?.textContent||'').trim().toLowerCase()}
 // Header height changes with branding, density, text size and available width.
 // Measure only on layout changes; never install a scroll listener.
 const workspaceHeader=document.querySelector('body > header');
 if(workspaceHeader){
  const root=document.documentElement;let previous=-1,pendingHeight=-1,headerFrame=0;
  // Cache the observed border-box size, then publish the inherited CSS variable
  // outside observer delivery so ancestor/descendant layout cannot feed back.
  const queueHeight=height=>{pendingHeight=Math.ceil(height);if(headerFrame||pendingHeight===previous)return;headerFrame=requestAnimationFrame(()=>{headerFrame=0;if(pendingHeight!==previous){previous=pendingHeight;root.style.setProperty('--lm-sticky-header-height',previous+'px')}})};
  const measure=()=>queueHeight(workspaceHeader.getBoundingClientRect().height);
  if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(entries=>{const entry=entries[0],box=entry?.borderBoxSize?.[0]||entry?.borderBoxSize;if(Number.isFinite(box?.blockSize))queueHeight(box.blockSize);else measure()});observer.observe(workspaceHeader,{box:'border-box'});}else{measure();window.addEventListener('resize',measure,{passive:true});}
  // Keep keyboard and programmatic focus clear of the sticky header. Do not
  // intercept normal wheel/touch scrolling or controls within the sidebar.
  document.addEventListener('focusin',event=>{const el=event.target;if(!el?.closest?.('#libraryArea')||!matchMedia('(min-width:1024px)').matches||document.body.dataset.account!=='in')return;requestAnimationFrame(()=>{if(document.activeElement!==el||document.documentElement.classList.contains('lm-modal-locked')||getComputedStyle(workspaceHeader).position!=='sticky')return;const r=el.getBoundingClientRect(),bottom=workspaceHeader.getBoundingClientRect().bottom;if(r.top<bottom+8&&r.bottom>0&&r.height>0)window.scrollBy({top:r.top-bottom-12,behavior:'instant'});});});
 }
 const nav=$('workspaceNavigation');if(nav){
  for(const [i,section] of all('.workspace-nav-section',nav).entries()){const label=section.querySelector(':scope > .workspace-nav-label');if(!label||section.querySelector('.tab[data-tab=dashboard]'))continue;const key=section.dataset.navGroup||String(i),legacy={catalogue:1,circulation:2,management:3,visits:4,discover:6}[key];const button=document.createElement('button');button.className='v813-group-toggle';button.type='button';const caption=document.createElement('span');caption.textContent=label.textContent;const chevron=document.createElementNS('http://www.w3.org/2000/svg','svg');chevron.setAttribute('class','v814-nav-chevron');chevron.setAttribute('viewBox','0 0 24 24');chevron.setAttribute('aria-hidden','true');chevron.setAttribute('focusable','false');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','m9 5 7 7-7 7');chevron.append(path);button.append(caption,chevron);button.setAttribute('aria-expanded','true');label.replaceChildren(button);button.onclick=()=>{const closed=section.dataset.v813Closed!=='true';section.dataset.v813Closed=String(closed);button.setAttribute('aria-expanded',String(!closed));try{localStorage.setItem('lm-nav-group-v823:'+accountKey()+':'+key,String(closed))}catch{}};function restore(){let closed=false;try{const value=localStorage.getItem('lm-nav-group-v823:'+accountKey()+':'+key);closed=(value??(legacy===undefined?null:localStorage.getItem('lm-nav-group:'+accountKey()+':'+legacy)))==='true'}catch{}section.dataset.v813Closed=String(closed);button.setAttribute('aria-expanded',String(!closed))}new MutationObserver(restore).observe($('who'),{childList:true,characterData:true,subtree:true});restore()}
  const count=()=>{for(const id of ['reviewNavCount','mobileReviewNavCount']){const el=$(id);if(el)el.dataset.zero=String(Number(el.textContent)===0)}};
  for(const id of ['reviewNavCount','mobileReviewNavCount']){const el=$(id);if(el)new MutationObserver(count).observe(el,{childList:true,subtree:true,characterData:true})}count();
  // Local grid preferences, keyboard/pointer resizing and explicit inline editing.
  const table=$('bookTable');if(table){
   const resizeMedia=matchMedia('(min-width: 768px) and (pointer: fine)');
   const widths=()=>{try{return JSON.parse(localStorage.getItem('lm-nav-grid-v814:'+accountKey())||'{}')}catch{return {}}};
   const suspicious=(field,value)=>{const s=String(value||'').trim();return !!s&&(s.length>160||/\b(?:co-owns a home|lives (?:in|with)|all rights reserved|printed in|copyright|about the author)\b/i.test(s)||(/^[a-z]/.test(s)&&/\b(?:and (?:she|he|they)|has been|is a|was born)\b/i.test(s))|| (field==='title'&&s.length>30&&(s.match(/[=—_]/g)||[]).length>=4))};
   const setup=()=>{
    if(document.body.dataset.role!=='admin')return;
    const saved=widths(),columns=new Map();
    for(const row of all('tr',table))for(const cell of row.cells){const key=cell.dataset.label;if(!key)continue;if(!columns.has(key))columns.set(key,[]);columns.get(key).push(cell)}
    const resizable=resizeMedia.matches;
    for(const th of all('thead th',table)){
     const key=th.dataset.label||th.textContent.trim();if(!key||th.hidden)continue;
     const columnCells=columns.get(key)||[];const apply=n=>{n=Math.max(key==='Title'?180:88,Math.min(520,Math.round(n)));for(const cell of columnCells)cell.style.setProperty('--v814-width',n+'px');return n};
     if(!resizable){for(const cell of columnCells)if(cell.style.getPropertyValue('--v814-width'))cell.style.removeProperty('--v814-width');th.querySelector('.v813-column-resize')?.remove();continue}
     if(th.querySelector('.v813-column-resize'))continue;
     if(Number.isFinite(saved[key]))apply(saved[key]);
     const handle=document.createElement('button');handle.type='button';handle.className='v813-column-resize';handle.setAttribute('aria-label','Resize '+key+' column. Use left or right arrow.');handle.title='Drag or use arrow keys';
     const save=n=>{const current=widths();current[key]=n;try{localStorage.setItem('lm-nav-grid-v814:'+accountKey(),JSON.stringify(current))}catch{}};
     handle.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();save(apply(th.getBoundingClientRect().width+(e.key==='ArrowLeft'?-16:16)))}};
     handle.onpointerdown=e=>{if(e.pointerType==='touch')return;e.preventDefault();const x=e.clientX,initial=th.getBoundingClientRect().width;handle.setPointerCapture(e.pointerId);let frame=0,next=initial;const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null};handle.onpointermove=m=>{next=initial+m.clientX-x;if(!frame)frame=requestAnimationFrame(()=>{frame=0;apply(next)})};handle.onpointerup=m=>{stop();save(apply(initial+m.clientX-x))};handle.onpointercancel=()=>{stop();apply(initial)}};th.append(handle)
    }
    for(const input of all('input[data-inventory-edit]',table)){
     if(input.closest('.v814-cell-edit')||input.disabled)continue;
     const field=input.dataset.inventoryEdit,wrapper=document.createElement('div'),value=document.createElement('button'),warning=document.createElement('span');wrapper.className='v814-cell-edit';value.type='button';value.className='v814-cell-value';warning.className='v814-metadata-warning';warning.textContent='Verify extracted metadata';warning.hidden=true;
     const sync=()=>{const label=input.value.trim()||input.placeholder||'Not recorded';value.textContent=label;value.setAttribute('aria-label','Edit '+field.replace('_location','')+': '+label);warning.hidden=field==='shelf_location'||!suspicious(field,input.value)};
     input.before(wrapper);wrapper.append(value,input,warning);input.hidden=true;sync();
     value.onclick=()=>{value.hidden=true;input.hidden=false;input.focus({preventScroll:true});input.select()};
     input.addEventListener('blur',()=>{input.hidden=true;value.hidden=false;sync()});
     input.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Enter')queueMicrotask(()=>{if(value.isConnected&&!value.hidden)value.focus({preventScroll:true})})});
     input.addEventListener('lm-inventory-edit-settled',sync);
    }
   };
   let setupFrame=0;const scheduleSetup=()=>{if(!setupFrame)setupFrame=requestAnimationFrame(()=>{setupFrame=0;setup()})};new MutationObserver(records=>{if(records.some(record=>[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(!node.closest('.v814-cell-edit')&&!node.matches('.v813-column-resize')||node.matches('tr,thead,tbody,table')))))scheduleSetup()}).observe(table,{childList:true,subtree:true});resizeMedia.addEventListener('change',scheduleSetup);setup()
  }
  const contact=$('publicContactForm');if(contact){const preview=document.createElement('aside');preview.className='v813-contact-preview';preview.setAttribute('aria-label','Unpublished contact preview');const title=document.createElement('h3');title.textContent='Live preview · not published';const list=document.createElement('dl');preview.append(title,list);contact.append(preview);const update=()=>{list.replaceChildren();for(const input of all('input,textarea',contact)){if(!input.value.trim()||input.type==='hidden')continue;const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=input.labels?.[0]?.textContent.trim()||input.name.replaceAll('_',' ');dd.textContent=input.value;row.append(dt,dd);list.append(row)}if(!list.children.length)list.textContent='Enter a contact detail to preview it.'};contact.addEventListener('input',update);new MutationObserver(update).observe($('publicContactStatus'),{childList:true,characterData:true,subtree:true});update()}
 }else{
  const archive=$('v813PublicArchive');if(archive){
   const filter=$('v826ArchiveSearch'),status=$('v826ArchiveStatus');let picks=[];
   function render(){const query=String(filter?.value||'').trim().toLocaleLowerCase();const matches=picks.filter(p=>[p.title,p.authors,p.week_start].join(' ').toLocaleLowerCase().includes(query));archive.replaceChildren();for(const pick of matches){const card=document.createElement('article'),title=document.createElement('h3'),meta=document.createElement('p'),reason=document.createElement('p'),source=document.createElement('span');title.textContent=pick.title||'Untitled catalogue entry';meta.className='v826-archive-meta';meta.textContent=[pick.authors,pick.week_start].filter(Boolean).join(' · ');reason.textContent=pick.why_selected||'';source.className='v826-archive-source';if(pick.selection_source!=='ai'){source.textContent=pick.selection_source==='manual'?'Library editor':'Catalogue rotation';card.append(source);}card.append(title,meta,reason);archive.append(card)}const message=matches.length?matches.length+' '+(matches.length===1?'recommendation':'recommendations'):(query?'No matching previous picks.':'No previous recommendations yet.');if(status)status.textContent=message;else if(!matches.length)archive.textContent=message;}
   filter?.addEventListener('input',render);
   void fetch('/api/weekly-pick?archive=1',{cache:'no-store'}).then(async response=>{if(!response.ok)throw Error();const data=await response.json();picks=Array.isArray(data.picks)?data.picks:[];if(filter)filter.disabled=false;render()}).catch(()=>{if(status)status.textContent='Earlier recommendations are unavailable.';else archive.textContent='Earlier recommendations are unavailable.';});
  }
  const main=document.querySelector('main');if(main){const headings=all('h2',main).filter(x=>x.textContent.trim());if(headings.length>1){const region=document.createElement('section');region.className='v813-reading-tools';region.setAttribute('aria-label','Reading navigation');const time=document.createElement('span');const content=main.innerText||main.textContent;time.textContent='About '+Math.max(1,Math.ceil(content.trim().split(/\s+/).length/200))+' min to read';const disclosure=document.createElement('details');const summary=document.createElement('summary');summary.textContent='On this page';const links=document.createElement('nav');links.setAttribute('aria-label','Article sections');for(const [i,h] of headings.entries()){if(!h.id)h.id='reading-section-'+(i+1);const a=document.createElement('a');a.href='#'+h.id;a.textContent=h.textContent.trim();links.append(a)}disclosure.append(summary,links);region.append(time,disclosure);const target=main.querySelector('section,article');if(target)target.after(region);else main.prepend(region)}}
 }
})();
/* Shared native-disclosure treatment, also used by dynamically rendered review and reading cards.
   Only new controls are inspected; no full-document rescans on each keystroke. */
(()=>{'use strict';
 const controls='details > summary,button.v813-group-toggle,#scanReadyToggle,#scanReviewToggle,#workspaceNavToggle,#v813SettingsNavToggle';
 const legacy='.premium-disclosure-chevron,.premium-settings-toggle,.sidebar-settings-chevron,.utility-chevron,.quality-summary-chevron,.drawer-chevron,.lm-command-chevron,.scan-advanced-chevron,.review-disclosure-toggle,.help-mark';
 const NS='http://www.w3.org/2000/svg';
 function decorate(control){
  if(control.tagName==='SUMMARY'&&control.parentElement?.tagName!=='DETAILS')return;
  if(control.tagName==='SUMMARY'){
   for(const child of control.children){
    if(child.matches(legacy)||child.tagName.toLowerCase()==='svg'&&[...child.querySelectorAll('use')].some(use=>/#chevron-(down|up|right|left)$/.test(use.getAttribute('href')||'')))child.classList.add('lm-disclosure-legacy');
   }
  }
  let icon=control.querySelector(':scope > .lm-disclosure-icon');
  if(!icon){
   icon=control.querySelector(':scope > .v814-nav-chevron')||document.createElementNS(NS,'svg');
   icon.classList.add('lm-disclosure-icon');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
   const path=document.createElementNS(NS,'path');path.setAttribute('d','m9 5 7 7-7 7');icon.replaceChildren(path);
   if(!icon.parentElement)control.append(icon);
  }
  control.classList.add('lm-disclosure-control');
 }
 function collect(node,items){
  // Generated icons never contain disclosure controls. Avoid feeding our own
  // DOM writes back through a whole-subtree selector scan.
  if(node.nodeType!==1||node.closest('.lm-disclosure-icon'))return;
  if(node.matches(controls))items.add(node);
  for(const control of node.querySelectorAll(controls))items.add(control);
 }
 const initial=new Set();collect(document.body,initial);for(const control of initial)decorate(control);
 const observer=new MutationObserver(records=>{
  const dirty=new Set();
  for(const record of records){
   if(record.target.nodeType===1&&record.target.closest('.lm-disclosure-icon'))continue;
   if(record.target.nodeType===1&&record.target.matches(controls)){
    const onlyGenerated=record.removedNodes.length===0&&record.addedNodes.length>0&&[...record.addedNodes].every(node=>node.nodeType===1&&node.matches('.lm-disclosure-icon'));
    if(!onlyGenerated)dirty.add(record.target);
   }
   for(const node of record.addedNodes)collect(node,dirty);
  }
  for(const control of dirty)if(control.isConnected)decorate(control);
 });
 observer.observe(document.body,{childList:true,subtree:true});
})();
