/* Public-facing editorial: reads only the public-safe Supabase RPC. */
(()=>{
 'use strict';
 const SUPABASE_URL='https://hotysnqorkqbiconjskl.supabase.co';
 const SUPABASE_KEY='sb_publishable_OL7r2hmR6n7OOWY5m-3bRw_Peft2X9q';
 window.LibraryBranding?.init(window.supabase?.createClient(SUPABASE_URL,SUPABASE_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
 }));
 const $=id=>document.getElementById(id);
 let currentBook=null;
 const nextEdition=()=>{const d=new Date(),next=new Date(d);next.setUTCHours(2,0,0,0);next.setUTCDate(next.getUTCDate()+(8-d.getUTCDay())%7);if(next<=d)next.setUTCDate(next.getUTCDate()+7);return next;};
 const next=nextEdition(),edition=$('v826NextEdition');if(edition){const days=Math.ceil((next-Date.now())/86400000);edition.textContent='Next edition expected '+next.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short'})+' · '+(days===1?'within a day':days+' days');}
 $('v826RelatedLoad')?.addEventListener('click',async()=>{
  const button=$('v826RelatedLoad'),status=$('v826RelatedStatus'),list=$('v826RelatedList'),selected=currentBook;if(!selected)return;
  button.disabled=true;status.textContent='Searching the library catalogue…';list.replaceChildren();
  try{const books=await window.LibraryBookGuide?.relatedBooks(selected)||[];if(currentBook!==selected)return;
   for(const b of books){const card=document.createElement('article'),title=document.createElement('h3'),author=document.createElement('p'),open=document.createElement('button');title.textContent=b.title;author.textContent=b.authors||'Author not recorded';open.type='button';open.textContent='Explore with the Library Assistant';open.addEventListener('click',()=>{open.focus({preventScroll:true});window.LibraryBookGuide?.openBook(b);});card.append(title,author,open);list.append(card);}
   status.textContent=books.length?'Related catalogue titles. Ask the library about borrowing availability.':'No related titles could be verified in the public catalogue.';
  }catch(_){status.textContent='Related books are unavailable right now.';}finally{button.disabled=!currentBook;}
 });
 async function ensureWeeklyPick(){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),24000);
  try{return await fetch('/api/weekly-pick?ensure=1',{cache:'no-store',signal:controller.signal})}
  finally{clearTimeout(timer)}
 }
 const theme=$('spotlightThemeToggle');
 theme?.addEventListener('click',()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=next;
  try{localStorage.setItem('library_manager_theme_v2',next)}catch(_){ }
  theme.setAttribute('aria-pressed',String(next==='dark'));
 });
 theme?.setAttribute('aria-pressed',String(document.documentElement.dataset.theme==='dark'));
 function validImageUrl(url){try{const p=new URL(url);return p.protocol==='https:'?p.href:''}catch(_){return ''}}
 function weekLabel(value){
  const d=new Date(String(value||'')+'T00:00:00Z');
  if(Number.isNaN(d.getTime()))return 'A fresh selection every week';
  const end=new Date(d);end.setUTCDate(end.getUTCDate()+6);
  const format=x=>x.toLocaleDateString(undefined,{day:'numeric',month:'short',timeZone:'UTC'});
  return format(d)+' – '+format(end)+' · Weekly edition';
 }
 function setText(id,text){const node=$(id);if(node)node.textContent=String(text||'')}
 function updateSpotlight(data){
  const title=String(data?.title||'').trim();if(!title)return;currentBook=data;const related=$('v826RelatedLoad');if(related)related.disabled=false;$('v826RelatedList')?.replaceChildren();setText('v826RelatedStatus','');
  $('spotlightStatus').hidden=true;
  document.querySelector('.spotlight-feature').hidden=false;
  $('weeklyEditorial').hidden=false;
  const authors=String(data.authors||'Unknown author').trim()||'Unknown author';
  const ai=data.selection_source==='ai',manual=data.selection_source==='manual';
  const why=String(data.why_selected||data.description||'A title from our library collection worth discovering.').trim();
  const hook=String(data.reading_hook||'').trim(),audience=String(data.ideal_for||'').trim(),question=String(data.discussion_question||'').trim();
  setText('spotlightTitle',title);
  setText('spotlightAuthor','By '+authors);
  setText('spotlightIsbn',data.isbn||'Not listed');
  setText('spotlightShelf',data.shelf||'Ask the library');
  setText('spotlightSource',ai?'Library catalogue':manual?'Library editor':'Catalogue rotation');
  setText('spotlightEdition',ai?'A recommendation from our shelves':manual?'An editor\'s choice from the library':'A new discovery from the shelves');
  setText('spotlightOverline',ai?'SELECTED FROM OUR COLLECTION':manual?'CURATED BY THE LIBRARY':'SELECTED FROM OUR COLLECTION');
  setText('spotlightRibbonLabel',ai?'BOOK OF THE WEEK':manual?'EDITOR\'S BOOK OF THE WEEK':'BOOK OF THE WEEK');
  setText('spotlightDescription',hook||'A selected title from our library. Find out why it deserves this week\'s spotlight below.');
  setText('spotlightWhy',why);
  setText('weeklyReasonTitle',ai?'Why we featured this book':'The reason for this week\'s pick');
  setText('spotlightWeek',weekLabel(data.week_start));
  setText('weeklyEditionTag',ai?'✦ Curated recommendation':manual?'✦ Chosen by the library':'✦ Weekly catalogue pick');
  setText('weeklyReasonFoot',ai?'Based on library catalogue details, not a verified full-book review.':manual?'Selected and published by the library team.':'A consistent weekly selection from titles in our library.');
  setText('spotlightAudience',audience||'Readers looking to explore this subject.');
  setText('spotlightHook',hook||'Discover this week’s recommendation.');
  setText('spotlightQuestion',question||'What would you like to learn from this book?');
  const date=data.published_at&&Date.parse(data.published_at);
  setText('spotlightPublished',date?'Featured '+new Date(date).toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}):'This week’s featured read');
  const cover=validImageUrl(String(data.cover_url||''));
  const img=$('spotlightCover');if(img){
   img.onerror=()=>{img.onerror=null;img.src='assets/book-stack-fallback.jpg';img.alt='Books from the library collection'};
   img.src=cover||'assets/book-stack-fallback.jpg';
   img.alt=cover?'Book cover of '+title+' by '+authors:'Books from the library collection';
  }
  try{window.LibraryBookGuide?.addBook({title,authors,isbn:data.isbn,shelf:data.shelf,description:why})}catch(_){}
 }
 async function loadFeaturedBook(){
  try{
   const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   void window.LibraryBookGuide?.loadPublicCatalog();
   let result=await db.rpc('library_public_weekly_spotlight_v2');
   // Existing installations continue to work without migration, but AI picks
   // require the dedicated v5.19 migration.
   if(result.error)result=await db.rpc('library_public_featured_book');
   if(!result.error&&Array.isArray(result.data)&&result.data[0])updateSpotlight(result.data[0]);
   else{
    const fallback=await db.from('library_featured_books').select('title,authors,isbn,description,cover_url,shelf,published_at').eq('id',1).maybeSingle();
    if(!fallback.error&&fallback.data)updateSpotlight({...fallback.data,selection_source:'manual'});
   }
  }catch(_){/* Page keeps a truthful placeholder if the library service is offline. */}
  // The scheduled job may not have fired yet. Generate exactly one weekly
  // selection server-side on first visit, without exposing inventory or AI keys.
  try{
   const result=await ensureWeeklyPick();
   if(result.ok){
    const data=await result.json();
    // The API exposes ONLY published, public-safe book details. This also
    // allows AI-first on older installs until the RPC priority migration runs.
    if(data.pick?.selection_source==='ai'&&data.pick.title){
     updateSpotlight(data.pick);
    }else if(data.pick?.title&&!$('spotlightStatus').hidden){
     updateSpotlight(data.pick);

    }
   }
  }catch(_){/* Previously loaded public fallback remains visible. */}
  if(!$('spotlightStatus').hidden)setText('spotlightStatus','The Book of the Week is unavailable right now. Try refreshing this page.');
 }
 $('askFeaturedBook')?.addEventListener('click',event=>{
  const title=$('spotlightTitle')?.textContent;
  if(!title||title==='Your next great read awaits.')return;
  event.currentTarget.focus({preventScroll:true});
  window.LibraryBookGuide?.openBook({title,authors:($('spotlightAuthor')?.textContent||'').replace(/^By /,''),isbn:$('spotlightIsbn')?.textContent,shelf:$('spotlightShelf')?.textContent,description:$('spotlightWhy')?.textContent});
 });
 const share=$('shareSpotlight');
 share?.addEventListener('click',async()=>{
  const name=$('spotlightTitle')?.textContent||'Book of the Week',message=name+' — Library Manager Book of the Week';
  try{
   if(navigator.share)await navigator.share({title:message,text:message,url:location.href});
   else if(navigator.clipboard){await navigator.clipboard.writeText(location.href);share.textContent='Link copied ✓'}
   else share.textContent='Copy the address to share';
  }catch(_){}
 });
 const finishLoading=window.LibraryPageLoader?.begin("Loading this week’s book");
 void loadFeaturedBook().catch(()=>{}).finally(()=>finishLoading?.());
})();
