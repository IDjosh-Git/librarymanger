/* RC19: accessible title-first reservation picker, independent floating action. */
(function(root){'use strict';
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 function init(ctx){if(!document.getElementById('automationBackdrop')||document.getElementById('memberReservationsOpen'))return;
  const btn=el('button','reservation-fab');btn.type='button';btn.id='memberReservationsOpen';btn.setAttribute('aria-label','Open book reservations');btn.setAttribute('title','Book reservations');btn.setAttribute('aria-haspopup','dialog');btn.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" aria-hidden="true"><path d="M5 4.5c2.6-1.2 5.1-.8 7 1 1.9-1.8 4.4-2.2 7-1v14c-2.6-1.2-5.1-.8-7 1-1.9-1.8-4.4-2.2-7-1v-14ZM12 5.5v14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 8v5m-2.5-2.5h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  btn.hidden=true;btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','memberReservationsBackdrop');
  const backdrop=el('div','reservation-backdrop');backdrop.id='memberReservationsBackdrop';backdrop.hidden=true;
  const dialog=el('section','reservation-dialog');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','reservationTitle');dialog.tabIndex=-1;
  const head=el('header','reservation-head');const heading=el('div');heading.append(el('span','reservation-eyebrow','YOUR LIBRARY'),el('h2','', 'Book reservations'),el('p','','Find a book by its name and join the waiting list.'));
  heading.querySelector('h2').id='reservationTitle';const close=el('button','reservation-close','×');close.type='button';close.setAttribute('aria-label','Close reservations');head.append(heading,close);
  const form=el('form','reservation-form');const label=el('label','reservation-label','Search for a book by title');label.htmlFor='reservationTitleSearch';
  const searchWrap=el('div','reservation-search-wrap');searchWrap.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 4.3 4.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const input=el('input');input.id='reservationTitleSearch';input.type='search';input.autocomplete='off';input.placeholder='Enter a book name…';input.minLength=2;input.maxLength=150;input.setAttribute('aria-controls','reservationMatches');searchWrap.append(input);
  const matches=el('div','reservation-matches');matches.id='reservationMatches';matches.setAttribute('aria-live','polite');
  const selected=el('div','reservation-selected');selected.hidden=true;const submit=el('button','reservation-submit','Reserve selected book');submit.type='submit';submit.disabled=true;
  const status=el('p','reservation-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  form.append(label,searchWrap,matches,selected,submit,status);
  const section=el('section','reservation-history');section.append(el('h3','','My reservations'));const tabs=el('div','v813-reservation-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Reservation status');const list=el('div','reservation-list');section.append(tabs,list);const adminToggle=el('button','light v813-reservation-admin','Manage reservations');adminToggle.type='button';adminToggle.hidden=true;section.prepend(adminToggle);
  let filter='all',adminMode=false,loadedRecords=[],titleById=new Map(),refreshEpoch=0;
  for(const [value,label] of [['all','All'],['waiting','Pending'],['notified','Ready'],['fulfilled','Fulfilled'],['cancelled','Cancelled'],['expired','Expired']]){const b=el('button','light',label);b.type='button';b.dataset.reservationFilter=value;b.setAttribute('aria-pressed',String(value==='all'));b.onclick=()=>{filter=value;renderHistory()};tabs.append(b)}
  adminToggle.onclick=()=>{if(document.body.dataset.role!=='admin')return;adminMode=!adminMode;adminToggle.textContent=adminMode?'My reservations':'Manage reservations';section.querySelector('h3').textContent=adminMode?'Reservation management':'My reservations';void refresh().catch(e=>setStatus(String(e.message||e)))};

  dialog.append(head,form,section);backdrop.append(dialog);
  const confirmation=el('dialog','v813-reservation-confirm');confirmation.id='v813ReservationConfirm';confirmation.setAttribute('aria-labelledby','v813ReservationConfirmTitle');confirmation.setAttribute('aria-describedby','v813ReservationConfirmDescription');
  const confirmTitle=el('h2','','Confirm reservation change');confirmTitle.id='v813ReservationConfirmTitle';
  const confirmDescription=el('p');confirmDescription.id='v813ReservationConfirmDescription';
  const confirmActions=el('div','v813-reservation-confirm-actions'),keep=el('button','light','Keep reservation'),proceed=el('button','','Confirm');keep.type=proceed.type='button';keep.autofocus=true;confirmActions.append(keep,proceed);confirmation.append(confirmTitle,confirmDescription,confirmActions);document.body.append(btn,backdrop,confirmation);
  let confirmResolve=null,confirmFocus=null;
  function finishConfirmation(accepted){if(!confirmResolve)return;const resolve=confirmResolve,focus=confirmFocus;confirmResolve=null;confirmFocus=null;if(confirmation.open)confirmation.close();if(!backdrop.hidden&&focus?.isConnected)focus.focus({preventScroll:true});resolve(accepted);}
  keep.onclick=()=>finishConfirmation(false);proceed.onclick=()=>finishConfirmation(true);confirmation.addEventListener('cancel',e=>{e.preventDefault();finishConfirmation(false)});confirmation.addEventListener('close',()=>{if(!confirmation.open)finishConfirmation(false)});
  function confirmChange(target,title){if(confirmResolve)return Promise.resolve(false);const action=target==='expired'?'Expire':'Cancel';confirmTitle.textContent=action+' reservation?';confirmDescription.textContent=title+' will be marked '+target+'. No message will be sent.';proceed.textContent=action+' reservation';confirmFocus=document.activeElement;return new Promise(resolve=>{confirmResolve=resolve;confirmation.showModal();keep.focus();});}
  let selectedBook=null,searchToken=0,searchTimer=null,lastFocus=null,submitting=false;
  const user=async()=>{const {data,error}=await ctx.supabase.auth.getUser();if(error)throw error;return data?.user?.id||null};
  function setStatus(message){status.textContent=message||''}
  function choose(book){if(submitting)return;selectedBook=book;selected.hidden=false;selected.textContent='Selected: '+book.title;submit.disabled=false;matches.replaceChildren();input.value=book.title;setStatus('')}
  async function findBooks(query){const token=++searchToken;selectedBook=null;selected.hidden=true;submit.disabled=true;matches.textContent='Searching library…';try{
    const escaped=query.replace(/[%,_\\]/g,c=>'\\'+c);
    const {data,error}=await ctx.supabase.from('library_books').select('record_id,title').ilike('title','%'+escaped+'%').order('title',{ascending:true}).limit(15);
    if(error)throw error;if(token!==searchToken)return;matches.replaceChildren();const seen=new Set();
    for(const book of data||[]){if(!book.record_id||!book.title||seen.has(book.record_id))continue;seen.add(book.record_id);const option=el('button','reservation-match');option.type='button';option.textContent=book.title;option.addEventListener('click',()=>choose(book));matches.append(option)}
    if(!matches.childElementCount)matches.textContent='No matching books. Try another title.';
   }catch(e){if(token===searchToken)matches.textContent='Search unavailable: '+String(e.message||e)}}
  input.addEventListener('input',()=>{clearTimeout(searchTimer);++searchToken;selectedBook=null;selected.hidden=true;submit.disabled=true;const q=input.value.trim();if(q.length<2){matches.textContent='Type at least 2 letters to search.';return}searchTimer=setTimeout(()=>void findBooks(q),250)});
  function renderHistory(){list.replaceChildren();for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.reservationFilter===filter));const records=loadedRecords.filter(x=>filter==='all'||x.status===filter);
   const names={waiting:'Pending',notified:'Ready for collection',fulfilled:'Fulfilled',cancelled:'Cancelled',expired:'Expired'};
   for(const rowData of records){const row=el('div','reservation-history-row');const name=el('strong','',titleById.get(rowData.book_record_id)?.title||'Book unavailable in catalogue');const meta=el('small','',(names[rowData.status]||rowData.status)+' · '+new Date(rowData.created_at).toLocaleDateString());const info=el('div');info.append(name,meta);if(adminMode)info.append(el('small','','Member reference: '+String(rowData.member_user_id||'Not recorded')));row.append(info);
    if(!adminMode&&rowData.status==='waiting'){const cancel=el('button','reservation-cancel','Cancel');cancel.type='button';cancel.addEventListener('click',async()=>{await changeReservation(rowData,'cancelled',name.textContent,cancel,false)});row.append(cancel)}
    if(adminMode&&['waiting','notified'].includes(rowData.status))for(const target of ['cancelled','expired']){const action=el('button','light reservation-cancel',target==='cancelled'?'Cancel':'Expire');action.type='button';action.onclick=async()=>{await changeReservation(rowData,target,name.textContent,action,true)};row.append(action)}
    list.append(row)}
   if(!records.length)list.append(el('p','reservation-empty','No reservations match this status.'));
  }
  let changing=false;
  async function changeReservation(record,target,title,control,admin){
   if(changing||!activeOwner||(admin&&document.body.dataset.role!=='admin'))return;
   const owner=activeOwner;changing=true;
   try{
    if(!await confirmChange(target,title))return;
    if(owner!==activeOwner||owner!==await user()||backdrop.hidden||(admin&&document.body.dataset.role!=='admin'))return;
    control.disabled=true;control.setAttribute('aria-busy','true');setStatus('Updating reservation…');
    const {data:ok,error}=admin?await ctx.supabase.rpc('library_admin_close_reservation',{p_id:record.id,p_expected:record.status,p_target:target}):await ctx.supabase.rpc('library_cancel_my_reservation',{p_id:record.id});
    if(owner!==activeOwner||owner!==await user())return;
    if(error||ok!==true)throw error||Error('Reservation status changed. Refresh and try again.');
    setStatus('Reservation '+target+'.');await refresh();
    if(!backdrop.hidden&&!control.isConnected)tabs.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   }catch(e){if(owner===activeOwner)setStatus(String(e.message||e))}
   finally{changing=false;control.disabled=false;control.removeAttribute('aria-busy');if(owner===activeOwner&&!backdrop.hidden&&control.isConnected&&document.activeElement===document.body)control.focus({preventScroll:true})}
  }
  async function refresh(){const epoch=++refreshEpoch,owner=await user();if(!owner)return;list.textContent='Loading reservations…';
   const response=adminMode&&document.body.dataset.role==='admin'?await ctx.supabase.from('library_reservations').select('id,member_user_id,book_record_id,status,created_at').order('created_at',{ascending:false}).limit(100):await ctx.supabase.rpc('library_my_reservations');
   if(response.error)throw response.error;const records=response.data||[],ids=[...new Set(records.map(x=>x.book_record_id).filter(Boolean))],titles=new Map();if(ids.length){const result=await ctx.supabase.from('library_books').select('record_id,title').in('record_id',ids);if(!result.error)for(const b of result.data||[])titles.set(b.record_id,b)}
   if(epoch!==refreshEpoch||owner!==await user())return;loadedRecords=records;titleById=titles;renderHistory();
  }
  let activeOwner=null;async function visibility(){try{const uid=await user();if(uid!==activeOwner){activeOwner=uid;refreshEpoch++;searchToken++;clearTimeout(searchTimer);selectedBook=null;selected.hidden=true;input.value='';submit.disabled=true;matches.replaceChildren();loadedRecords=[];titleById.clear();adminMode=false;filter='all';list.replaceChildren();setStatus('');dismiss()}btn.hidden=!uid;adminToggle.hidden=!uid||document.body.dataset.role!=='admin'}catch{btn.hidden=true;dismiss()}}
  function dismiss(){const wasOpen=!backdrop.hidden;backdrop.hidden=true;finishConfirmation(false);btn.setAttribute('aria-expanded','false');if(wasOpen&&lastFocus?.isConnected&&lastFocus.getClientRects().length)lastFocus.focus({preventScroll:true});lastFocus=null;}
  btn.addEventListener('click',async()=>{lastFocus=document.activeElement;adminMode=false;filter='all';adminToggle.hidden=document.body.dataset.role!=='admin';adminToggle.textContent='Manage reservations';section.querySelector('h3').textContent='My reservations';backdrop.hidden=false;btn.setAttribute('aria-expanded','true');input.focus();try{await refresh()}catch(e){setStatus(String(e.message||e))}});
  close.addEventListener('click',dismiss);backdrop.addEventListener('click',e=>{if(e.target===backdrop)dismiss()});backdrop.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();if(e.key==='Tab'){const nodes=[...dialog.querySelectorAll('button:not([disabled]),input:not([disabled])')].filter(n=>n.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
  form.addEventListener('submit',async e=>{e.preventDefault();if(submitting)return;if(!selectedBook)return setStatus('Choose a book from the search results.');const book=selectedBook,owner=activeOwner;submitting=true;submit.disabled=true;input.disabled=true;submit.setAttribute('aria-busy','true');setStatus('Submitting reservation…');try{const uid=await user();if(!uid||uid!==owner||owner!==activeOwner)return;const {error}=await ctx.supabase.from('library_reservations').insert({member_user_id:uid,book_record_id:book.record_id,status:'waiting'});if(uid!==activeOwner||uid!==await user())return;if(error)throw error;input.value='';selectedBook=null;selected.hidden=true;matches.replaceChildren();setStatus('Reservation added to the waiting list.');await refresh()}catch(err){if(owner===activeOwner)setStatus('Could not reserve: '+String(err.message||err))}finally{submitting=false;input.disabled=false;submit.disabled=!selectedBook;submit.removeAttribute('aria-busy')}});
  ctx.supabase.auth.onAuthStateChange(()=>{void visibility()});void visibility();
 }
 function openWithTitle(title){
  const button=document.getElementById('memberReservationsOpen');if(!button||button.hidden)return false;
  button.click();const input=document.getElementById('reservationTitleSearch');
  if(input&&title){input.value=String(title).slice(0,150);input.dispatchEvent(new Event('input',{bubbles:true}));}
  return true;
 }
 root.LibraryMemberReservations={init,openWithTitle};
})(typeof window!=='undefined'?window:globalThis);
