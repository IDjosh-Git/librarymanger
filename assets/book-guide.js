/* Book Guide: bibliographic answers free of charge; generative replies require an optional server key.
   The public page passes only already-published featured-book metadata; never borrower records. */
(function(root){
'use strict';
let books=[],current=null,visible=true,ready=false,busy=false,publicCatalogCache=null,publicCatalogPromise=null,featured=null;
let activeSession=null,cloudLoaded=false,cloudLoading=null,chatEpoch=0,cloudUser=null;
let lockedPage=null,returnFocus=null,activeThreadId=null,activeRequest=null,latestThreads=[],aiSamples=[];
function currentPage(){return document.body.classList.contains('reading-guide-page')?'guide':document.body.dataset.publicSpotlight==='true'?'spotlight':document.querySelector('#libraryArea .panel.active')?.id||'';}
const $=id=>document.getElementById(id);
const norm=s=>String(s||'').trim().slice(0,350);
function safeBook(b){return {title:norm(b?.title),authors:norm(b?.authors),isbn:norm(b?.isbn),shelf:norm(b?.shelf),publisher:norm(b?.publisher),year:norm(b?.year),subject:norm(b?.subject),pages:norm(b?.pages),recordId:norm(b?.recordId),description:norm(b?.description).slice(0,1200)};}
function inlineLauncher(){return document.body.dataset.bookGuideLauncher==='inline';}
function init(){if(ready)return;ready=true;
 const panelTag=inlineLauncher()?'dialog':'section';
 const node=document.createElement('div');node.className='book-guide-root';node.innerHTML=`
 <div class="book-guide-backdrop" id="bookGuideBackdrop" hidden aria-hidden="true"></div>
 <button hidden type="button" class="book-guide-fab" id="bookGuideFab" aria-controls="bookGuidePanel" aria-expanded="false" aria-label="Open the Library Assistant" title="Chat with Library Assistant"><span class="book-guide-fab-symbol" aria-hidden="true"><span class="book-guide-icon-closed"><svg class="book-guide-svg-sparkle" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z"/><path d="m19 17 .7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7L19 17Z"/></svg></span><span class="book-guide-icon-open"><svg class="" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg></span></span><span class="book-guide-fab-glow" aria-hidden="true"></span></button>
 <${panelTag} class="book-guide-panel" id="bookGuidePanel" aria-labelledby="bookGuideTitle" role="dialog" aria-modal="false" hidden>
  <header class="book-guide-head"><button type="button" id="bookGuideMenu" class="book-guide-menu" aria-label="Open Tools and conversation history" aria-controls="bookGuideSidebar" aria-expanded="false"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg></button><div class="book-guide-icon" aria-hidden="true"><svg class="book-guide-svg-sparkle" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z"/><path d="m19 17 .7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7L19 17Z"/></svg></div><div class="book-guide-title-wrap"><h2 id="bookGuideTitle">Library Intelligence <span id="bookGuideCloudStatus" class="book-guide-cloud-status" data-connected="false" role="status" aria-label="Account disconnected" title="Account disconnected"><span class="book-guide-cloud-dot" aria-hidden="true"></span></span></h2><p id="bookGuideProvider">Private library assistant · Live catalogue</p></div><div class="book-guide-head-actions"><button class="book-guide-new-chat" type="button" id="bookGuideNewChat" aria-label="New chat" title="Start a new conversation"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 20h9M16 4l4 4-11 11-5 1 1-5L16 4Z"/></svg><span>New chat</span></button><button class="book-guide-close" type="button" id="bookGuideClose" aria-label="Close the Library Assistant" title="Close assistant"><svg class="" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div></header>
  <div class="book-guide-workspace" id="bookGuideWorkspace">
   <div class="book-guide-sideveil" id="bookGuideSideveil" hidden></div>
   <aside class="book-guide-sidebar" id="bookGuideSidebar" aria-label="Conversation history and tools" aria-hidden="true" inert>
    <div class="book-guide-sidebar-head"><strong>Library Assistant</strong><button type="button" id="bookGuideExpand" aria-label="Expand assistant" aria-pressed="false" title="Expand assistant">⛶</button><button type="button" id="bookGuideSidebarClose" aria-label="Collapse sidebar" title="Close sidebar"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg></button></div>
    <button type="button" id="bookGuideSideNew" class="book-guide-side-new"><span aria-hidden="true"><svg class="" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16 4l4 4-11 11-5 1 1-5L16 4Z"/></svg></span> New chat</button>
    <div class="book-guide-sidebar-scroll"><h3>Conversations</h3><label class="sr-only" for="bookGuideHistorySearch">Search conversations</label><input type="search" class="book-guide-history-search" id="bookGuideHistorySearch" placeholder="Search conversations"><nav id="bookGuideThreadList" class="book-guide-thread-list" aria-label="Saved conversations"><p class="book-guide-empty-history">Your conversations appear here.</p></nav><p id="bookGuideHistoryStatus" role="status" class="v88-history-status"></p><h3>Tools &amp; preferences</h3><details id="bookGuidePerformance" class="v88-performance"><summary>AI performance</summary><p id="bookGuidePerformanceStats" aria-live="polite">No measured responses in this session.</p><button type="button" id="bookGuideMetricsRefresh">Refresh 30-day history</button><p id="bookGuideMetricsHistory" role="status">No historical data loaded.</p><small>History covers up to 500 recorded requests in the last 30 days. The app applies a per-runtime limit of 10 requests per minute.</small><button type="button" id="bookGuideDiagnosticsRun">Run device &amp; account checks</button><p id="bookGuideDiagnosticsStatus" role="status">No checks run on this device.</p><small>Read-only checks. No loans, messages or personal device details are recorded.</small><section id="bookGuideProviderQuota" hidden><h4>Provider capacity (admin only)</h4><button type="button" id="bookGuideQuotaRefresh">Check provider limits</button><p id="bookGuideQuotaStatus" role="status">No provider checks run.</p><p id="bookGuideGroqQuota" role="status">No Groq generation headers observed.</p><small>OpenRouter counters are reported by the configured key. Gemini project quotas require AI Studio. Groq readings are snapshots, not live balances. Checks do not generate AI text.</small></section></details>
  <details class="book-guide-settings" id="bookGuideSettings"><summary><span class="book-guide-options-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.25" fill="currentColor" stroke="none"/><circle cx="16" cy="17" r="2.25" fill="currentColor" stroke="none"/></svg></span><span class="book-guide-options-copy"><strong>Chat options</strong><small>Search &amp; context</small></span><svg class="book-guide-options-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg></summary><div class="book-guide-settings-body"><details class="book-guide-context" id="bookGuideContext"><summary><span>Library book context <small>Optional</small></span><span id="bookGuideContextLabel">Add a book</span></summary><div class="book-guide-selection"><div class="book-guide-selection-top"><label for="bookGuideSelect">OPTIONAL BOOK CONTEXT</label><span class="book-guide-count" id="bookGuideCount" role="status" aria-live="polite">Loading books…</span></div><label class="sr-only" for="bookGuideSearch">Search the library catalogue</label><input type="search" id="bookGuideSearch" autocomplete="off" placeholder="Find a library title (optional)…" aria-label="Search library titles and authors"><select id="bookGuideSelect" aria-label="Select optional book context"><option value="">No book selected — ask anything</option></select><p id="bookGuideDetails" class="book-guide-book-note">No book required. Select a title only when you want the assistant to use its catalogue details.</p></div></details>
  <div class="book-guide-capabilities"><span class="book-guide-live"><span aria-hidden="true">●</span> Online assistance</span><label for="bookGuideWebSearch" class="book-guide-web-switch"><input id="bookGuideWebSearch" type="checkbox"><span class="book-guide-web-slider" aria-hidden="true"></span><span class="book-guide-web-copy"><strong>Search the web</strong><small>Include broader web results in replies.</small></span></label></div></div></details>
  <div class="book-guide-threadbar" hidden><select id="bookGuideThreads" aria-label="Select saved conversation"><option value="">Current conversation</option></select><button type="button" id="bookGuideCreateThread" aria-label="New conversation">＋ New</button></div>
    <button type="button" id="bookGuideReset" class="book-guide-reset-chat"><svg class="" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg> Reset chat</button><button type="button" id="bookGuideDeleteThread" class="book-guide-delete-chat"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4.8A1.8 1.8 0 0 1 9.8 3h4.4A1.8 1.8 0 0 1 16 4.8V6"/><path d="M18 6l-.85 12.1A2 2 0 0 1 15.16 20H8.84a2 2 0 0 1-1.99-1.9L6 6"/><path d="M10 10.2v5.6M14 10.2v5.6"/></svg><span>Delete current conversation</span></button>
    </div>
   </aside>
   <div class="book-guide-chat-main">
  <div class="book-guide-handoff" id="bookGuideHandoff" hidden><button type="button" id="bookGuideReserveSelected">Reserve selected book</button></div>
  <div class="book-guide-welcome" id="bookGuideWelcome" aria-hidden="true"><span class="book-guide-welcome-symbol" aria-hidden="true"><svg class="book-guide-svg-sparkle" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z"/><path d="m19 17 .7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7L19 17Z"/></svg></span><h3>What would you like to explore?</h3><p id="bookGuidePageHint">Search books, research topics or get library help.</p></div>
  <div id="bookGuideMessages" class="book-guide-messages" role="log" aria-live="polite" aria-relevant="additions text"></div><div id="bookGuideBookResults" class="book-guide-book-results" aria-label="Matching library books" hidden></div>
  <div class="book-guide-prompts" id="bookGuidePrompts"><button type="button" id="bookGuideAdminInsights" hidden>Admin insights</button><button type="button" data-prompt="Find a book in the library catalogue">Find a book</button><button type="button" data-prompt="How do I check whether a book is available?">Availability</button><button type="button" data-prompt="How can I reserve a book?">Reservations</button><button type="button" data-prompt="What is the current Book of the Week?">This week’s book</button><button type="button" data-prompt="How do I use Library Manager?">App guide</button><button type="button" data-prompt="How do I scan, review and save a book?">Scan workflow</button><button type="button" data-prompt="How do I lend or return a library book?">Lend &amp; return</button><button type="button" data-prompt="How do I check in, record books read, and check out of the library?">Visit log</button><button type="button" data-prompt="Recommend three beginner-friendly books about data analysis.">Book ideas</button><button type="button" data-prompt="Explain the difference between a novel and a biography.">Ask a question</button><button type="button" data-prompt="What are some current developments in digital libraries?">Current research</button><button type="button" data-prompt="What is this book about?">Selected book</button></div>
  <form class="book-guide-compose" id="bookGuideForm"><label for="bookGuideInput" class="sr-only">Ask Library Assistant anything</label><textarea id="bookGuideInput" rows="1" maxlength="1200" autocomplete="off" placeholder="Ask a question…" required></textarea><button type="submit" id="bookGuideSend" aria-label="Send question" title="Send question"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button><button type="button" id="bookGuideStop" hidden aria-label="Stop generating">■</button></form>
  <p class="book-guide-disclaimer" id="bookGuideDisclaimer">Check important details before relying on a reply.</p>
   </div></div>
 </${panelTag}>`;document.body.appendChild(node);
 if(inlineLauncher()){
  const panel=$('bookGuidePanel');
  panel.addEventListener('cancel',event=>{event.preventDefault();close();});
  // Native dialogs must not scroll their entire chrome when WebKit focuses a child.
  // Only the chat and sidebar have independent scroll regions.
  panel.style.setProperty('overflow','clip','important');
  $('bookGuideClose').autofocus=true;
 }
 $('bookGuideFab').addEventListener('click',()=>open());$('bookGuideClose').addEventListener('click',close);
 $('bookGuideAdminInsights').addEventListener('click',()=>{void showAdminInsights();});
 $('bookGuideNewChat').addEventListener('click',()=>{void createConversation();});
 $('bookGuideSideNew').addEventListener('click',()=>{void createConversation();});
 $('bookGuideDeleteThread').addEventListener('click',()=>{void resetConversation();});
 $('bookGuideReset').addEventListener('click',()=>{if(busy)return;void createConversation();});
 const setSidebar=open=>{const panel=$('bookGuidePanel'),sidebar=$('bookGuideSidebar');panel.classList.toggle('sidebar-open',open);sidebar.inert=!open;sidebar.setAttribute('aria-hidden',String(!open));$('bookGuideMenu').setAttribute('aria-expanded',String(open));$('bookGuideSideveil').hidden=!open;if(open)$('bookGuideSidebarClose').focus({preventScroll:true});else $('bookGuideMenu').focus({preventScroll:true});};
 $('bookGuideMenu').addEventListener('click',()=>setSidebar(!$('bookGuidePanel').classList.contains('sidebar-open')));
 $('bookGuideSidebarClose').addEventListener('click',()=>setSidebar(false));
 $('bookGuideExpand').addEventListener('click',()=>{const expanded=$('bookGuidePanel').classList.toggle('is-expanded');$('bookGuideExpand').setAttribute('aria-pressed',String(expanded));$('bookGuideExpand').setAttribute('aria-label',expanded?'Restore assistant size':'Expand assistant');$('bookGuideExpand').title=expanded?'Restore assistant size':'Expand assistant';});
 $('bookGuideSideveil').addEventListener('click',()=>setSidebar(false));
 $('bookGuideCreateThread').addEventListener('click',()=>{void createConversation();});
 $('bookGuideThreads').addEventListener('change',e=>{activeThreadId=e.target.value||null;cloudLoaded=false;chatEpoch++;void loadCloud();});
 $('bookGuideReserveSelected').addEventListener('click',()=>{if(current?.title&&root.LibraryMemberReservations?.openWithTitle(current.title))close();});
 $('bookGuideBackdrop').addEventListener('click',close);
 $('bookGuideSelect').addEventListener('change',e=>{const index=Number(e.target.value);if(e.target.value!==''&&books[index])selectBook(books[index]);else{current=null;$('bookGuideContextLabel').textContent='Add a book';$('bookGuideDetails').textContent='General questions are welcome. No library title is needed.';}});
 $('bookGuideSearch').addEventListener('input',renderOptions);
 $('bookGuidePrompts').addEventListener('click',e=>{const b=e.target.closest('[data-prompt]');if(b)void ask(b.dataset.prompt);});
 $('bookGuideForm').addEventListener('submit',e=>{e.preventDefault();const v=$('bookGuideInput').value.trim();if(v){$('bookGuideInput').value='';fitComposer();void ask(v);}});
 $('bookGuideInput').addEventListener('input',fitComposer);
 $('bookGuideStop').addEventListener('click',()=>activeRequest?.abort());
 $('bookGuideHistorySearch').addEventListener('input',()=>filterThreads());$('bookGuideMetricsRefresh').addEventListener('click',()=>void refreshMetrics());$('bookGuideDiagnosticsRun').addEventListener('click',()=>void runDiagnostics());$('bookGuideQuotaRefresh').addEventListener('click',()=>void refreshQuota());
 $('bookGuideInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('bookGuideForm').requestSubmit();}});
 document.addEventListener('keydown',e=>{
  const panel=$('bookGuidePanel');if(panel.hidden)return;
  if(e.key==='Escape'){e.preventDefault();if(panel.classList.contains('sidebar-open')){$('bookGuideSidebarClose').click();}else close();return;}
  if(e.key==='Tab'&&lockedPage){
   const tabbable=[...panel.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]')].filter(x=>x.getClientRects().length&&!x.closest('[inert],[hidden]')&&getComputedStyle(x).visibility==='visible');
   if(!tabbable.length)return;const first=tabbable[0],last=tabbable[tabbable.length-1];
   if(e.shiftKey&&(document.activeElement===first||!panel.contains(document.activeElement))){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(document.activeElement===last||!panel.contains(document.activeElement))){e.preventDefault();first.focus();}
  }
 });
 document.addEventListener('touchmove',e=>{if(lockedPage&&!e.target.closest('.book-guide-panel'))e.preventDefault()},{passive:false});
 window.visualViewport?.addEventListener('resize',syncSheetViewport);window.visualViewport?.addEventListener('scroll',syncSheetViewport);
 window.addEventListener('resize',()=>{if($('bookGuidePanel')?.hidden)return;if(usesModal())lockBackground();else unlockBackground();
 $('bookGuideSettings').open=false;syncSheetViewport();});
 renderOptions();setVisible(visible);
}
function renderBookResults(query){
 const container=$('bookGuideBookResults');if(!container)return;
 const needle=String(query||'').trim().toLowerCase();
 const matches=needle.length>=3?books.filter(b=>[b.title,b.authors,b.isbn,b.subject].some(v=>String(v||'').toLowerCase().includes(needle))).slice(0,5):[];
 container.replaceChildren();container.hidden=!matches.length;
 if(!matches.length)return;
 const heading=document.createElement('strong');heading.textContent='Matching library titles';container.appendChild(heading);
 for(const book of matches){const button=document.createElement('button');button.type='button';button.className='book-guide-result';
  const title=document.createElement('strong');title.textContent=book.title;const author=document.createElement('small');author.textContent=book.authors||'Author not listed';
  button.append(title,author);button.addEventListener('click',()=>{selectBook(book);container.hidden=true;void ask('Is this book available in our library?');});container.appendChild(button);
 }
}
function fitComposer(){const box=$('bookGuideInput');if(!box)return;box.style.height='26px';box.style.height=Math.min(116,Math.max(44,box.scrollHeight))+'px';}
function renderOptions(){
 if(!ready)return;
 const select=$('bookGuideSelect'),query=norm($('bookGuideSearch')?.value).toLowerCase();
 const selectedIndex=current?books.findIndex(b=>b.title===current.title&&b.isbn===current.isbn&&b.authors===current.authors):-1;
 const fragment=document.createDocumentFragment();
 fragment.appendChild(new Option('No book selected — ask anything',''));
 let matches=0;
 books.forEach((b,i)=>{
  if(query&&!([b.title,b.authors,b.isbn].some(v=>String(v||'').toLowerCase().includes(query))))return;
  fragment.appendChild(new Option(b.title+(b.authors?' · '+b.authors:''),String(i)));
  matches++;
 });
 select.replaceChildren(fragment);
 if(selectedIndex>=0&&(!query||select.querySelector(`option[value="${selectedIndex}"]`)))select.value=String(selectedIndex);
 $('bookGuideCount').textContent=books.length?query?matches+' of '+books.length+' titles':books.length+' library titles':'General library help';
}

function setMessageText(messageNode,text){
 const body=messageNode.querySelector('.book-guide-message-body');
 if(!body)return;
 const value=String(text??'');messageNode.dataset.messageText=value;
 if(messageNode.classList.contains('assistant')&&root.LibraryBookGuideFormat?.render){root.LibraryBookGuideFormat.render(body,value)}
 else{body.replaceChildren();body.textContent=value}
}
function addMessage(role,message){
 const m=document.createElement('div');m.className='book-guide-message '+role;
 const avatar=document.createElement('span');avatar.className='book-guide-message-avatar';if(role==='assistant'){avatar.innerHTML='<svg class="book-guide-svg-sparkle" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z"/><path d="m19 17 .7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7L19 17Z"/></svg>';}else{avatar.textContent='You';}
 const body=document.createElement('div');body.className='book-guide-message-body';m.append(avatar,body);
 setMessageText(m,message);$('bookGuideMessages').appendChild(m);
 if(role==='user'){$('bookGuidePanel').classList.add('has-conversation');$('bookGuideSettings').open=false;}
 $('bookGuideMessages').scrollTop=$('bookGuideMessages').scrollHeight;return m;
}
function selectBook(value){current=safeBook(value);if(!ready)init();$('bookGuideSettings').open=true;$('bookGuideContext').open=true;$('bookGuideContextLabel').textContent=current.title.slice(0,34);$('bookGuideHandoff').hidden=false;$('bookGuideDetails').textContent=[current.authors?'By '+current.authors:'Author unknown',current.shelf?'Shelf '+current.shelf:'Shelf not listed'].join(' · ')+' · Book context applies to your next question only.';renderOptions();}
function openGeneral({search=false,query=''}={}){
 if(!ready)init();
 current=null;$('bookGuideHandoff').hidden=true;$('bookGuideSettings').open=false;
 $('bookGuideContextLabel').textContent='No book selected';
 $('bookGuideContext').open=false;
 $('bookGuideDetails').textContent='Ask about any topic; no library title is required.';
 $('bookGuideWebSearch').checked=!!search;
 renderOptions();open();if(typeof query==='string'&&query.trim()){$('bookGuideInput').value=query.slice(0,1000);$('bookGuideInput').dispatchEvent(new Event('input',{bubbles:true}));$('bookGuideInput').focus()}
}
function addSources(messageNode,answer){
 messageNode.querySelector('.book-guide-sources')?.remove();
 const raw=Array.isArray(answer?.sources)?answer.sources:[];
 const safe=raw.filter(x=>x&&typeof x.url==='string').map(x=>{
  try{const url=new URL(x.url);if(url.protocol!=='https:'&&url.protocol!=='http:')return null;
   return {url:url.href,title:String(x.title||url.hostname).slice(0,100)};}catch{return null;}
 }).filter(Boolean).slice(0,6);
 const node=document.createElement('div');node.className='book-guide-sources';
 if(answer?.searchRequested){
  const status=document.createElement('span');status.className='book-guide-grounding';
  status.textContent=answer.searchUnavailable?'Broader web search unavailable':safe.length?'Verified external sources':'Web search enabled · no verified source links';node.append(status);
 }
 if(safe.length){
  const title=document.createElement('span');title.className='book-guide-source-heading';title.textContent='Sources';node.appendChild(title);
  for(const item of safe){const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=item.title;node.appendChild(link);}
 }
 if(node.childNodes.length)messageNode.querySelector('.book-guide-message-body')?.appendChild(node);
 // Search suggestions supplied by Google are hosted in a sandboxed frame: untrusted
 // provider HTML can never execute scripts in the application origin.
 if(answer?.grounded&&typeof answer.searchSuggestions==='string'&&answer.searchSuggestions.length){
  const suggestions=document.createElement('iframe');suggestions.className='book-guide-search-suggestions';
  suggestions.title='Google Search suggestions';suggestions.loading='lazy';suggestions.referrerPolicy='no-referrer';
  suggestions.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');
  suggestions.srcdoc=answer.searchSuggestions.slice(0,10000);messageNode.querySelector('.book-guide-message-body')?.appendChild(suggestions);
 }
}
const greeting='Hi! I can guide you through Library Manager, help you scan books, manage inventory, or explore a title. Your conversation is saved privately to your account.';
// A quiet, accessible connection indicator: green for confirmed cloud access,
// grey when signed out, loading, offline, or a cloud operation has failed.
function setCloudConnected(connected){
 if(!ready)return;
 const node=$('bookGuideCloudStatus'),up=!!connected && navigator.onLine!==false;
 node.dataset.connected=up?'true':'false';
 const label=up?'Connected to your account':'Account disconnected';
 node.setAttribute('aria-label',label);node.title=label;
}
function clearChatView(){
 if(!ready)return;$('bookGuideMessages').replaceChildren();$('bookGuidePanel').classList.remove('has-conversation');
}
function authNotice(){
 clearChatView();if($('bookGuideBookResults'))$('bookGuideBookResults').hidden=true;setCloudConnected(false);
 $('bookGuideProvider').textContent='Private library assistant';
 addMessage('assistant','Sign in on the Library Manager homepage to use this assistant. Conversations are saved to your account.');
 $('bookGuideSend').disabled=true;
}
function requestDeadline(ms,parent){const controller=new AbortController(),abort=()=>controller.abort();if(parent?.aborted)abort();else parent?.addEventListener('abort',abort,{once:true});const timer=setTimeout(abort,ms);return {signal:controller.signal,dispose(){clearTimeout(timer);parent?.removeEventListener('abort',abort)}}}
async function cloudRequest(method,path,payload,{signal,onDelta,onReset}={}){
 if(!activeSession?.access_token)throw Error('Sign in with your Library Manager account to use the assistant.');
 const headers={'Authorization':'Bearer '+activeSession.access_token};
 if(payload!==undefined)headers['Content-Type']='application/json';
 const deadline=requestDeadline(signal?55000:60000,signal);try{
 let response;
 try{response=await fetch(path,{method,headers,cache:'no-store',...(payload===undefined?{}:{body:JSON.stringify(payload)}),signal:deadline.signal});}
 catch(e){if(signal?.aborted)throw e;const error=Error('Could not connect to your account.');error.code='AI_CLOUD_UNAVAILABLE';throw error;}
 let data;
 if(response.ok&&response.headers.get('content-type')?.includes('application/x-ndjson')&&response.body){
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',final=null;
  try{while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>100000)throw Error('Oversized response');
   let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!line.trim())continue;const event=JSON.parse(line);
    if(event.type==='delta')onDelta?.(String(event.data||''));else if(event.type==='reset')onReset?.();else if(event.type==='final')final=event.data;else if(event.type==='error'){const e=Error(event.data?.error||'The response was interrupted.');e.code=event.data?.code;e.userSaved=event.data?.userSaved===true;throw e;}
   }
  }}finally{reader.releaseLock();}
  if(!final)throw Error('The response was not confirmed saved.');data=final;
 }else data=await response.json().catch(()=>({error:'Unexpected server response'}));
 if(!response.ok){
  const error=Error(data.error||'Your conversation is temporarily unavailable.');
  error.code=data.code||'AI_REQUEST_FAILED';error.userSaved=data.userSaved===true;throw error;
 }
 return data;
 }finally{deadline.dispose()}
}
async function loadCloud(){
 if(!ready)init();if(!activeSession?.user?.id){authNotice();return;}
 if(cloudLoading)return cloudLoading;
 const epoch=chatEpoch;
 setCloudConnected(false);$('bookGuideSend').disabled=true;
 cloudLoading=(async()=>{
  try{
   const data=await cloudRequest('GET','/api/library-ai-history'+(activeThreadId?'?thread='+encodeURIComponent(activeThreadId):''));
   if(epoch!==chatEpoch)return;
   // Only restore messages when the user explicitly selects a saved conversation.
   // The history endpoint may return the latest thread by default; never adopt it silently.
   const requestedThread=activeThreadId;
   renderThreads(data.threads||[]);clearChatView();
   if(requestedThread){
    for(const m of data.messages||[]){
     const node=addMessage(m.role,m.content);
     if(m.role==='assistant'){if(Array.isArray(m.sources)&&m.sources.length)addSources(node,{sources:m.sources});addResponseActions(node,m.content,null);}
    }
   }
   cloudLoaded=true;setCloudConnected(true);
   $('bookGuideProvider').textContent='Private library assistant';
   $('bookGuideSend').disabled=false;
   if(document.body.dataset.role==='admin')void cloudRequest('GET','/api/library-ai-admin-insights').then(()=>{if(epoch===chatEpoch&&document.body.dataset.role==='admin'){$('bookGuideAdminInsights').hidden=false;$('bookGuideProviderQuota').hidden=false;}}).catch(()=>{});
  }catch(err){
   if(epoch!==chatEpoch)return;
   cloudLoaded=false;setCloudConnected(false);
   $('bookGuideProvider').textContent='Private library assistant';
   clearChatView();addMessage('assistant','Your conversation could not be loaded. Please check the connection and reopen this panel. Chat is paused to avoid losing messages.');
   $('bookGuideSend').disabled=true;
  }
 })().finally(()=>{cloudLoading=null;});
 return cloudLoading;
}
function setSession(next){
 const oldId=cloudUser,nowId=next?.user?.id||null;
 activeSession=next?.user?.id&&next?.access_token?next:null;
 if(ready&&(!next?.user||oldId!==nowId)){$('bookGuideAdminInsights').hidden=true;$('bookGuideProviderQuota').hidden=true;}
 cloudUser=activeSession?.user?.id||null;
 if(oldId!==cloudUser){activeRequest?.abort();activeRequest=null;activeThreadId=null;chatEpoch++;cloudLoaded=false;cloudLoading=null;busy=false;
  latestThreads=[];aiSamples=[];if(ready){renderThreads([]);renderPerformance();$('bookGuideHistoryStatus').textContent='';$('bookGuideMetricsHistory').textContent='No historical data loaded.';$('bookGuideDiagnosticsStatus').textContent='No checks run on this device.';$('bookGuideQuotaStatus').textContent='No provider checks run.';$('bookGuideGroqQuota').textContent='No Groq generation headers observed.';$('bookGuideSend').disabled=true;$('bookGuideInput').value='';fitComposer();clearChatView();}
  if(cloudUser&&ready&&!$('bookGuidePanel')?.hidden){void loadCloud();}else if(!cloudUser&&ready){authNotice();}
 }else if(cloudUser&&!cloudLoaded&&!cloudLoading&&!$('bookGuidePanel')?.hidden){void loadCloud();}
}
async function showAdminInsights(){
 if(!activeSession?.access_token)return;
 const pending=addMessage('assistant','Checking administrator catalogue health…');
 try{const data=await cloudRequest('GET','/api/library-ai-admin-insights');
  $('bookGuideAdminInsights').hidden=false;
  setMessageText(pending,'**Live administrator catalogue health**\n\nPending review: '+data.reviewPending+'\nTotal inventory copies: '+data.inventoryTotal+'\nMissing title: '+data.missingTitle+'\nMissing author: '+data.missingAuthor+'\nMissing shelf: '+data.missingShelf+'\n\nExact database counts. A book may appear in more than one missing-field category. Read-only; no records were changed.');
 }catch{setMessageText(pending,'Administrator insights are unavailable for this account or connection.');}
}
function filterThreads(){const q=($('bookGuideHistorySearch')?.value||'').trim().toLowerCase();for(const entry of document.querySelectorAll('.book-guide-thread-entry'))entry.hidden=!entry.querySelector('.book-guide-thread-item')?.textContent.toLowerCase().includes(q);}
function pinnedIds(){return new Set(latestThreads.filter(t=>t.pinned===true).map(t=>t.id))}
function historyStatus(message){$('bookGuideHistoryStatus').textContent=message;}
async function togglePin(id){if(!cloudUser)return;const owner=cloudUser,pinned=!pinnedIds().has(id);try{const data=await cloudRequest('PATCH','/api/library-ai-history?thread='+encodeURIComponent(id),{pinned});if(owner!==cloudUser)return;renderThreads(latestThreads.map(t=>t.id===id?{...t,pinned:data.thread.pinned}:t));historyStatus('Pin synchronized across devices.')}catch{if(owner===cloudUser)historyStatus('Unable to synchronize pin.');}}
async function renameConversation(thread){
 if(busy||!cloudUser)return;const owner=cloudUser,title=root.prompt('Rename conversation (up to 80 characters)',thread.title||'');
 if(title===null)return;if(!title.trim()||title.trim().length>80){historyStatus('Enter a name of 1–80 characters.');return;}
 try{const data=await cloudRequest('PATCH','/api/library-ai-history?thread='+encodeURIComponent(thread.id),{title:title.trim()});if(owner!==cloudUser)return;renderThreads(latestThreads.map(t=>t.id===thread.id?{...t,title:data.thread.title}:t));historyStatus('Conversation renamed across devices.')}catch{if(owner===cloudUser)historyStatus('Could not rename the conversation.');}
}
async function exportConversation(thread){
 if(!cloudUser)return;const owner=cloudUser;
 try{const data=await cloudRequest('GET','/api/library-ai-history?export=1&thread='+encodeURIComponent(thread.id));if(owner!==cloudUser)return;
 const content=[data.thread?.title||thread.title||'Conversation',data.truncated?'Partial export: conversation exceeded the 1,000-message or 2 MiB limit.':'',...(data.messages||[]).map(m=>String(m.role).toUpperCase()+' '+String(m.created_at||'')+'\n'+String(m.content||'')+(Array.isArray(m.sources)&&m.sources.length?'\nSources: '+m.sources.map(x=>String(x.url||'')).join(', '):''))].join('\n\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='library-conversation-'+thread.id.slice(0,8)+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);historyStatus(data.truncated?'Partial export saved (message or size limit).':'Conversation exported.');}catch{if(owner===cloudUser)historyStatus('Conversation export unavailable.');}
}
const quotaCount=x=>Number.isSafeInteger(x)&&x>=0?x.toLocaleString():'not reported';
async function runDiagnostics(){
 if(!cloudUser)return;const owner=cloudUser,el=$('bookGuideDiagnosticsStatus'),button=$('bookGuideDiagnosticsRun');button.disabled=true;el.textContent='Checking this device and account…';
 const get=async path=>{const deadline=requestDeadline(5000);try{const r=await fetch(path,{cache:'no-store',signal:deadline.signal});if(!r.ok)throw Error();return await r.json()}finally{deadline.dispose()}};
 try{
  const local=document.querySelector('meta[name="lm-release"]')?.content||'',standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const [release,worker,account]=await Promise.allSettled([get('/release.json'),navigator.serviceWorker?.controller?get('/__lm_worker_release'):Promise.reject(Error('No controlling worker')),cloudRequest('GET','/api/library-ai-history?diagnostics=1')]);
  if(owner!==cloudUser)return;
  $('bookGuideProviderQuota').hidden=!(account.status==='fulfilled'&&account.value.authenticated===true&&account.value.role==='admin'&&document.body.dataset.role==='admin');
  const version=release.status==='fulfilled'&&release.value.release===local&&release.value.assetVersion===local?'current':'not verified';
  const control=worker.status==='fulfilled'&&worker.value.release===local?'current':navigator.serviceWorker?.controller?'version not confirmed':'not controlling this tab';
  const checks=account.status==='fulfilled'&&account.value.authenticated===true?account.value.checks.map(x=>x.name+': '+(x.passed?'read passed':'read failed')).join(' · '):'authenticated connection unavailable';
  el.textContent=(standalone?'Installed-app display mode':'Browser display mode')+' · Release: '+version+' · Service worker: '+control+' · '+checks+'. Checked '+new Date().toLocaleTimeString()+'.';
 }catch{if(owner===cloudUser)el.textContent='Checks unavailable. Reconnect and try again.'}finally{button.disabled=false}
}
async function refreshQuota(){
 if(!cloudUser||document.body.dataset.role!=='admin')return;const owner=cloudUser,control=$('bookGuideQuotaRefresh');control.disabled=true;$('bookGuideQuotaStatus').textContent='Checking provider access…';
 try{const d=await cloudRequest('GET','/api/library-ai-history?quota=1');if(owner!==cloudUser||document.body.dataset.role!=='admin')return;
 const o=d.openrouter,counts=o?.daily,router=o?.status==='reachable'&&counts?'OpenRouter free-model requests (UTC day): '+quotaCount(counts.remaining)+' remaining / '+quotaCount(counts.limit)+' limit; '+quotaCount(counts.used)+' used.':'OpenRouter: '+(o?.status||'unavailable')+(o?.status==='reachable'?' (daily counters not reported)':'')+'.';
 $('bookGuideQuotaStatus').textContent=router+' Gemini: '+(d.gemini?.status||'unavailable')+'; project quotas in AI Studio. Groq: '+(d.groq?.status||'unavailable')+'. Observed '+new Date(o?.observedAt||Date.now()).toLocaleTimeString()+'.';
 }catch{if(owner===cloudUser)$('bookGuideQuotaStatus').textContent='Provider checks unavailable.'}finally{control.disabled=false}
}
function showGroqQuota(value){if(document.body.dataset.role!=='admin'||value?.provider!=='groq')return;$('bookGuideGroqQuota').textContent='Groq snapshot '+new Date(value.observedAt).toLocaleTimeString()+': '+quotaCount(value.requestsPerDay?.remaining)+' / '+quotaCount(value.requestsPerDay?.limit)+' daily requests remaining; '+quotaCount(value.tokensPerMinute?.remaining)+' / '+quotaCount(value.tokensPerMinute?.limit)+' tokens per minute remaining.'}
async function refreshMetrics(){if(!cloudUser)return;const owner=cloudUser;try{const d=await cloudRequest('GET','/api/library-ai-history?metrics=1');if(owner!==cloudUser)return;$('bookGuideMetricsHistory').textContent=d.count+' recorded requests · '+d.completed+' completed · '+d.failed+' failed. P95: '+(d.p95Ms==null?'not measured':(d.p95Ms/1000).toFixed(2)+' s')+'. Reported tokens: '+(d.tokens==null?'not reported':d.tokens+' across '+d.tokenSamples+' responses')+(d.capped?' (latest 500 records).':'.')+' Routes: '+(Object.entries(d.routes||{}).map(([k,v])=>k+' '+v).join(', ')||'not recorded')+'.'}catch{if(owner===cloudUser)$('bookGuideMetricsHistory').textContent='Historical metrics unavailable.'}}
function renderPerformance(){
 if(!ready)return;const n=aiSamples.length,good=aiSamples.filter(x=>x.ok),latencies=good.map(x=>x.ms).sort((a,b)=>a-b),tokens=good.filter(x=>Number.isSafeInteger(x.tokens)),first=good.filter(x=>Number.isFinite(x.first)),server=good.filter(x=>Number.isFinite(x.server)),attempts=good.filter(x=>Number.isSafeInteger(x.attempts)),modes=Object.create(null);
 good.forEach(x=>{modes[x.mode]=(modes[x.mode]||0)+1});
 const sec=ms=>(ms/1000).toFixed(2)+' s';
 $('bookGuidePerformanceStats').textContent=n?`${n} recent requests · ${good.length} completed · ${aiSamples.filter(x=>!x.ok&&!x.cancelled).length} failed · ${aiSamples.filter(x=>x.cancelled).length} stopped. Median response: ${latencies.length?sec(latencies[Math.ceil(latencies.length/2)-1]):'not measured'}. P95 response: ${latencies.length?sec(latencies[Math.ceil(latencies.length*.95)-1]):'not measured'}. Mean first streamed text: ${first.length?sec(first.reduce((v,x)=>v+x.first,0)/first.length):'not measured'}. Mean server time: ${server.length?sec(server.reduce((v,x)=>v+x.server,0)/server.length):'not measured'}. Provider attempts: ${attempts.length?attempts.reduce((v,x)=>v+x.attempts,0):'not reported'}. Reported tokens: ${tokens.length?tokens.reduce((v,x)=>v+x.tokens,0).toLocaleString()+' ('+tokens.length+' responses)':'not reported'}. Routes: ${Object.entries(modes).map(([k,v])=>k+' '+v).join(', ')||'none'}. Historical writes: ${good.filter(x=>x.metricsRecorded===true).length} confirmed, ${good.filter(x=>x.metricsRecorded===false).length} failed.`:'No measured responses in this session.';
}
function recordPerformance(sample){aiSamples.push(sample);if(aiSamples.length>100)aiSamples.shift();renderPerformance();}
function renderThreads(threads){
 latestThreads=Array.isArray(threads)?threads.slice():[];const pins=pinnedIds();threads=[...latestThreads].sort((a,b)=>Number(pins.has(b.id))-Number(pins.has(a.id)));
 const select=$('bookGuideThreads');if(!select)return;
 select.replaceChildren();for(const thread of threads){const option=new Option(String(thread.title||'Untitled chat').slice(0,80),thread.id);select.add(option);}
 if(activeThreadId)select.value=activeThreadId;
 if(!activeThreadId)select.selectedIndex=-1;
 const list=$('bookGuideThreadList');if(!list)return;list.replaceChildren();
 if(!threads.length){const empty=document.createElement('p');empty.className='book-guide-empty-history';empty.textContent='No saved conversations yet.';list.append(empty);return;}
 for(const thread of threads){const button=document.createElement('button');button.type='button';button.className='book-guide-thread-item';button.textContent=String(thread.title||'Untitled chat').slice(0,80);button.title=button.textContent;button.dataset.threadId=thread.id;button.setAttribute('aria-current',String(thread.id===activeThreadId));button.addEventListener('click',()=>{if(busy||cloudLoading||thread.id===activeThreadId)return;activeThreadId=thread.id;cloudLoaded=false;chatEpoch++;void loadCloud();if(window.matchMedia('(max-width: 899px)').matches)$('bookGuideSidebarClose').click();});const entry=document.createElement('div');entry.className='book-guide-thread-entry';entry.append(button);const del=document.createElement('button');del.type='button';del.className='book-guide-thread-delete';del.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4.8A1.8 1.8 0 0 1 9.8 3h4.4A1.8 1.8 0 0 1 16 4.8V6"/><path d="M18 6l-.85 12.1A2 2 0 0 1 15.16 20H8.84a2 2 0 0 1-1.99-1.9L6 6"/><path d="M10 10.2v5.6M14 10.2v5.6"/></svg>';del.title='Delete conversation';del.setAttribute('aria-label','Delete '+button.textContent);del.addEventListener('click',()=>{void deleteConversation(thread.id);});entry.append(del);const tools=document.createElement('div');tools.className='v88-thread-actions';for(const [label,handler] of [[pins.has(thread.id)?'Unpin':'Pin',()=>togglePin(thread.id)],['Rename',()=>void renameConversation(thread)],['Export',()=>void exportConversation(thread)]]){const control=document.createElement('button');control.type='button';control.textContent=label;control.setAttribute('aria-label',label+' '+button.textContent);control.onclick=handler;tools.append(control)}entry.append(tools);list.append(entry);}
 filterThreads();
}
async function deleteConversation(threadId){
 if(busy||!threadId||!root.confirm('Delete this conversation permanently?'))return;
 try{await cloudRequest('DELETE','/api/library-ai-history?thread='+encodeURIComponent(threadId));if(activeThreadId===threadId){activeThreadId=null;clearChatView();}chatEpoch++;cloudLoaded=false;await loadCloud();}
 catch{addMessage('assistant','Unable to delete that conversation. Please try again.');}
}
async function createConversation(){
 if(busy||!activeSession?.user)return;
 activeThreadId=null;chatEpoch++;cloudLoaded=true;clearChatView();
 $('bookGuideProvider').textContent='Private library assistant';$('bookGuideInput').value='';fitComposer();
 $('bookGuideInput').focus({preventScroll:true});
}
async function resetConversation(){
 if(!activeSession?.user){authNotice();return;}
 if(busy)return;
 if(!root.confirm('Delete your saved conversation from all devices?'))return;
 const epoch=chatEpoch;
 $('bookGuideDeleteThread').disabled=true;$('bookGuideSend').disabled=true;
 // Retain the last confirmed connection state while the reset is in flight.
 try{
  if(!activeThreadId){await createConversation();return;}await cloudRequest('DELETE','/api/library-ai-history?thread='+encodeURIComponent(activeThreadId));activeThreadId=null;if(epoch!==chatEpoch)return;chatEpoch++;cloudLoaded=true;
  clearChatView();current=null;$('bookGuideContextLabel').textContent='Add a book';
  $('bookGuideDetails').textContent='No book selected. Choose a title to add context.';
  $('bookGuideProvider').textContent='Private library assistant';
  setCloudConnected(true);
  await loadCloud();$('bookGuideSend').disabled=false;$('bookGuideInput').focus({preventScroll:true});
 }catch(err){setCloudConnected(false);cloudLoaded=false;addMessage('assistant','Unable to reset this conversation. Please reconnect and try again.');$('bookGuideSend').disabled=true;}
 finally{$('bookGuideDeleteThread').disabled=false;}
}
function addResponseActions(node,reply,question){
 const actions=document.createElement('div');actions.className='book-guide-message-actions';
 if(reply){const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(reply);copy.textContent='Copied';}catch{copy.textContent='Copy unavailable';}});actions.append(copy);}
 if(question){const retry=document.createElement('button');retry.type='button';retry.textContent=reply?'Ask again':'Retry question';retry.addEventListener('click',async()=>{if(busy)return;$('bookGuideInput').value=question;fitComposer();if(!cloudLoaded)await loadCloud();$('bookGuideInput').focus({preventScroll:true});});actions.append(retry);}
 node.append(actions);
}
function syncPagePrompts(){
 const page=currentPage();const prompts={
 dashboard:['Explain the library dashboard statistics','How do I use Library Manager?'],
 inventory:['Find a book in the library catalogue','How do I check whether a book is available?'],
 shelfScan:['How do I scan, review and save a book?','How do I fix book recognition errors?'],
 review:['How do I scan, review and save a book?','How do I correct missing book details?'],
 lend:['How do I lend or return a library book?'],return:['How do I lend or return a library book?'],
 attendance:['How many library visits were recorded in the last 7 days?','How do I check in, record books read, and check out of the library?'],
 dailyLog:['How do I check in, record books read, and check out of the library?'],
 featuredAdmin:['What is the current Book of the Week?','How do I publish the Book of the Week?'],
 spotlight:['What is the current Book of the Week?','What is this book about?'],
 guide:['What is the current Book of the Week?','Suggest discussion questions for this book.'],
 accountSettings:['How do I use Library Manager?','How do I change the theme in account settings?']
 };
 const defaults=['Find a book in the library catalogue','What is the current Book of the Week?','What are some current developments in digital libraries?','How do I use Library Manager?'];
 const choices=[...new Set([...(prompts[page]||[]),...defaults])].slice(0,4);
 const group=$('bookGuidePrompts');for(const b of group.querySelectorAll('[data-prompt]'))b.remove();
 for(const q of choices){const b=document.createElement('button');b.type='button';b.dataset.prompt=q;b.textContent=q;group.append(b);}
 $('bookGuidePageHint').textContent='Ask about this page, the catalogue or a research topic.';
}
async function ask(question){
 if(!ready)init();if(busy)return;question=String(question||'').trim().slice(0,1200);if(!question)return;
 if(!activeSession?.user){authNotice();return;}
 if(!cloudLoaded){await loadCloud();if(!cloudLoaded){$('bookGuideInput').value=question;fitComposer();return;}}
 const epoch=chatEpoch,started=performance.now();let firstDelta=null;
 const request=new AbortController();activeRequest=request;
 addMessage('user',question);
 const searchRequested=!!$('bookGuideWebSearch')?.checked;
 const pending=addMessage('assistant',searchRequested?'Searching and preparing your answer…':'Thinking…');
 busy=true;$('bookGuideSend').disabled=true;$('bookGuideNewChat').disabled=true;
 try{
  $('bookGuideStop').hidden=false;
  let partial='';
  const response=await cloudRequest('POST','/api/book-chat',{book:current||null,question,searchWeb:searchRequested,threadId:activeThreadId,newConversation:!activeThreadId,page:currentPage(),stream:true},{signal:request.signal,onDelta:piece=>{if(epoch!==chatEpoch)return;if(firstDelta===null)firstDelta=performance.now()-started;partial+=piece;pending.querySelector('.book-guide-message-body').textContent=partial;},onReset:()=>{partial='';if(epoch===chatEpoch)setMessageText(pending,'Trying another available model…');}});
  if(request.signal.aborted){if(epoch===chatEpoch)recordPerformance({ok:false,cancelled:true,ms:performance.now()-started});return;}
  if(epoch!==chatEpoch)return;
  if(!response.cloud||typeof response.reply!=='string')throw Error('Cloud persistence was not confirmed.');
  showGroqQuota(response.observedQuota);recordPerformance({ok:true,metricsRecorded:response.metricsRecorded,ms:performance.now()-started,first:firstDelta,tokens:response.usage?.totalTokens??null,server:response.performance?.elapsedMs??null,attempts:response.performance?.providerAttempts??null,mode:response.mode||'unknown'});
  setMessageText(pending,response.reply);addSources(pending,response);addResponseActions(pending,response.reply,question);
  if(response.mode==='inventory'||response.mode==='inventory-research')renderBookResults(current?.title||'');
  const names={gemini:'Gemini',openrouter:'OpenRouter',groq:'Groq','app-help':'Verified app guide','live-catalogue':'Live library spotlight','inventory':'Live inventory','inventory-research':'Inventory + verified external catalogues','attendance-summary':'Verified visit totals'};
  $('bookGuideProvider').textContent=['inventory','inventory-research','live-catalogue','app-help','attendance-summary'].includes(response.mode)?'Answered with '+names[response.mode]:'AI response · verify important details';
  setCloudConnected(true);
  if(response.threadId){activeThreadId=response.threadId;void cloudRequest('GET','/api/library-ai-history?thread='+encodeURIComponent(activeThreadId)).then(data=>{if(epoch===chatEpoch)renderThreads(data.threads||[]);}).catch(()=>{});}
 }catch(error){
  if(epoch!==chatEpoch)return;
  recordPerformance({ok:false,cancelled:request.signal.aborted,ms:performance.now()-started});
  if(request.signal.aborted){setMessageText(pending,'Generation stopped. Reopen conversation history to check saved messages.');cloudLoaded=false;$('bookGuideInput').value=question;fitComposer();addResponseActions(pending,null,question);return;}
  $('bookGuideInput').value=question;fitComposer();
  const saved=error?.userSaved===true;
  const cloudFailure=['AI_CLOUD_ERROR','AI_CLOUD_UNAVAILABLE','AUTH_REQUIRED'].includes(error?.code);
  setMessageText(pending,saved?'Your question was saved, but I could not finish the reply. You can retry.':'I could not confirm this message was saved. Reconnect to restore your conversation before retrying.');
  addResponseActions(pending,null,question);
  setCloudConnected(saved&&!cloudFailure);
  if(cloudFailure)cloudLoaded=false;
 }finally{
  if(activeRequest!==request)return;
  activeRequest=null;$('bookGuideStop').hidden=true;
  busy=false;$('bookGuideNewChat').disabled=false;$('bookGuideSend').disabled=!cloudLoaded;
  if($('bookGuidePanel')&&!$('bookGuidePanel').hidden)$('bookGuideInput').focus({preventScroll:true});
 }
}
function isMobileSheet(){return root.matchMedia('(max-width: 899px)').matches;}
function usesModal(){return inlineLauncher()||isMobileSheet()||document.body.dataset.account==='in';}
function syncSheetViewport(){
 if(!ready)return;
 const vv=root.visualViewport;
 $('bookGuidePanel').style.setProperty('--guide-vv-height',Math.round(vv?.height||root.innerHeight)+'px');
 $('bookGuidePanel').style.setProperty('--guide-vv-top',Math.round(vv?.offsetTop||0)+'px');
}
function lockBackground(){
 if(!ready||!usesModal())return;
 if(!lockedPage){
  const body=document.body,html=document.documentElement;
  lockedPage={y:root.scrollY||html.scrollTop||0,bodyPosition:body.style.position,bodyTop:body.style.top,bodyLeft:body.style.left,bodyRight:body.style.right,bodyWidth:body.style.width,bodyOverflow:body.style.overflow,htmlOverflow:html.style.overflow};
  // The inline editorial dialog uses the native top layer; do not reposition the long page.
  if(!inlineLauncher()){body.style.position='fixed';body.style.top='-'+lockedPage.y+'px';body.style.left='0';body.style.right='0';body.style.width='100%';body.style.overflow='hidden';}
  html.style.overflow='hidden';
  body.classList.add('book-guide-sheet-open');
 }
 $('bookGuideBackdrop').hidden=inlineLauncher();$('bookGuidePanel').setAttribute('aria-modal','true');
 syncSheetViewport();
}
function unlockBackground(){
 if(!ready)return;
 $('bookGuideBackdrop').hidden=true;$('bookGuidePanel').setAttribute('aria-modal','false');
 if(!lockedPage)return;
 const state=lockedPage;lockedPage=null;const body=document.body,html=document.documentElement;
 body.style.position=state.bodyPosition;body.style.top=state.bodyTop;body.style.left=state.bodyLeft;body.style.right=state.bodyRight;body.style.width=state.bodyWidth;body.style.overflow=state.bodyOverflow;html.style.overflow=state.htmlOverflow;
 body.classList.remove('book-guide-sheet-open');if(inlineLauncher())root.scrollTo({left:0,top:state.y,behavior:'instant'});else root.scrollTo(0,state.y);
}
function startBlankConversation(){
 // Forget only the selected thread, never delete saved history from Supabase.
 activeThreadId=null;chatEpoch++;cloudLoaded=false;cloudLoading=null;
 clearChatView();
 $('bookGuideInput').value='';fitComposer();
 $('bookGuideProvider').textContent='Private library assistant';
 $('bookGuideBookResults').hidden=true;
 $('bookGuideSend').disabled=true;
}
function open(){
 if(!ready)init();if(!visible||!workspaceAllowed())return;
 if(!$('bookGuidePanel').hidden)return;
 if(!busy&&!cloudLoaded&&!activeThreadId&&!cloudLoading)startBlankConversation();
 syncPagePrompts();
 returnFocus=document.activeElement;
 $('bookGuidePanel').hidden=false;$('bookGuideFab').setAttribute('aria-expanded','true');$('bookGuideFab').setAttribute('aria-label','Close the Library Assistant');$('bookGuideFab').title='Close the Library Assistant';
 if(usesModal())lockBackground();else unlockBackground();
 if(inlineLauncher())$('bookGuidePanel').showModal();
 $('bookGuideSettings').open=false;
 if($('bookGuidePanel').classList.contains('sidebar-open'))$('bookGuideSidebarClose').click();
 if(!activeSession?.user)authNotice();else if(!busy&&!cloudLoaded&&!cloudLoading)void loadCloud();else if(!busy&&cloudLoaded&&!cloudLoading){const epoch=chatEpoch;void cloudRequest('GET','/api/library-ai-history').then(data=>{if(epoch===chatEpoch&&!busy)renderThreads(data.threads||[])}).catch(()=>{})}
 (inlineLauncher()||isMobileSheet() ? $('bookGuideClose') : $('bookGuideInput')).focus({preventScroll:true});
 if(inlineLauncher())$('bookGuidePanel').scrollTop=0;
}
function close(){
 if(!ready)return;
 if(inlineLauncher()&&$('bookGuidePanel').open)$('bookGuidePanel').close();
 $('bookGuidePanel').hidden=true;$('bookGuideFab').setAttribute('aria-expanded','false');$('bookGuideFab').setAttribute('aria-label','Open the Library Assistant');$('bookGuideFab').title='Chat with Library Assistant';
 unlockBackground();
 const target=returnFocus?.isConnected?returnFocus:$('bookGuideFab');returnFocus=null;
 if(!target.hidden)target.focus({preventScroll:true});
}
// On the workspace, the assistant is only available after verified role resolution.
// The public featured-book page retains its separate public assistant behaviour.
function workspaceAllowed(){const body=document.body;return body.dataset.publicSpotlight==='true'||(body.dataset.account==='in'&&['admin','user'].includes(body.dataset.role)&&!!activeSession?.user);}
function setVisible(value){visible=!!value&&workspaceAllowed();document.body.dataset.bookGuideVisible=visible?'true':'false';if(!ready)return;$('bookGuideFab').hidden=!visible||document.body.dataset.bookGuideLauncher==='inline';if(!visible)close();}
function setBooks(list){
 books=Array.isArray(list)?list.filter(b=>b&&String(b.title||'').trim()).map(safeBook)
  .filter((b,i,a)=>a.findIndex(v=>v.title===b.title&&v.isbn===b.isbn&&v.authors===b.authors)===i)
  .sort((a,b)=>a.title.localeCompare(b.title)):[];
 if(!books.length){current=null;if(ready){$('bookGuideContextLabel').textContent='Add a book';$('bookGuideDetails').textContent='Ask any question, or select a library title for context.';}}
 if(featured&&document.body.dataset.publicSpotlight==='true'&& !books.some(b=>b.title===featured.title&&b.isbn===featured.isbn))books.unshift(featured);
 if(!ready)init();renderOptions();
}
function addBook(value){const book=safeBook(value);if(!book.title)return;
 featured=book;const i=books.findIndex(b=>b.title===book.title&&b.isbn===book.isbn);
 if(i<0){books.push(book);books.sort((a,b)=>a.title.localeCompare(b.title));}renderOptions();
}
function openBook(book){if(!ready)init();const b=safeBook(book);
 if(b.title&&!books.some(x=>x.title===b.title&&x.isbn===b.isbn))books.unshift(b);
 if(b.title)selectBook(b);setVisible(true);open();
}
// A public, read-only RPC returns only bibliographic fields; never account or loan records.
// Keep this separate from the authenticated workspace inventory fetch.
async function loadPublicCatalog(){
 if(document.body.dataset.account==='in'&&document.body.dataset.publicSpotlight!=='true')return;
 if(publicCatalogCache){setBooks(publicCatalogCache);return;}
 if(publicCatalogPromise)return publicCatalogPromise;
 publicCatalogPromise=(async()=>{
  if(!root.supabase?.createClient)return;
  const db=root.supabase.createClient('https://hotysnqorkqbiconjskl.supabase.co','sb_publishable_OL7r2hmR6n7OOWY5m-3bRw_Peft2X9q',
   {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const accumulated=[];
  try{
   for(let offset=0;offset<20000;offset+=1000){
    const {data,error}=await db.rpc('library_public_guide_books',{p_offset:offset,p_limit:1000});
    if(error)throw error;
    if(!Array.isArray(data))break;
    accumulated.push(...data);
    if(data.length<1000)break;
   }
   publicCatalogCache=accumulated;
   if(document.body.dataset.account!=='in'||document.body.dataset.publicSpotlight==='true')setBooks(accumulated);
  }catch{
   // On sites where the new SQL upgrade is not yet installed, keep the featured-book
   // fallback rather than trying to read protected library_books in the browser.
   if(ready&&!books.length)$('bookGuideCount').textContent='Catalogue needs setup';
  }
 })().finally(()=>{publicCatalogPromise=null;});
 return publicCatalogPromise;
}
// Related reading is based only on public catalogue rows, never invented suggestions.
async function relatedBooks(selected){
 await loadPublicCatalog();if(!Array.isArray(publicCatalogCache))return [];
 const clean=value=>String(value||'').trim().toLocaleLowerCase();
 const rows=publicCatalogCache;const isbn=clean(selected.isbn),title=clean(selected.title),author=clean(selected.authors);
 const original=rows.find(row=>(isbn&&clean(row.isbn||row.barcode)===isbn)||clean(row.title)===title);
 const subject=clean(original?.subject||original?.category);
 const seen=new Set([title]);const scored=[];
 for(const row of rows){const name=clean(row.title);if(!name||seen.has(name))continue;
  const sameAuthor=author&&author!=='unknown author'&&clean(row.authors)===author;
  const sameSubject=subject&&clean(row.subject||row.category)===subject;
  if(!sameAuthor&&!sameSubject)continue;seen.add(name);scored.push({book:safeBook(row),score:Number(sameAuthor)*2+Number(sameSubject)});
 }return scored.sort((a,b)=>b.score-a.score||a.book.title.localeCompare(b.book.title)).slice(0,4).map(item=>item.book);
}
root.LibraryBookGuide={setVisible,setBooks,addBook,openBook,openGeneral,loadPublicCatalog,relatedBooks,setSession,isBusy:()=>busy||!!cloudLoading};
root.addEventListener('offline',()=>{setCloudConnected(false);cloudLoaded=false;if(ready)$('bookGuideSend').disabled=true;});
root.addEventListener('online',()=>{if(activeSession?.user && ready&&!$('bookGuidePanel').hidden&&!busy&&!cloudLoading)void loadCloud();});
document.addEventListener('DOMContentLoaded',()=>{init();setVisible(true);
 if(document.body.dataset.publicSpotlight==='true' && root.supabase?.createClient){
  const db=root.supabase.createClient('https://hotysnqorkqbiconjskl.supabase.co','sb_publishable_OL7r2hmR6n7OOWY5m-3bRw_Peft2X9q',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  db.auth.onAuthStateChange((_event,next)=>setSession(next));
  void db.auth.getSession().then(({data})=>setSession(data?.session||null)).catch(()=>setSession(null));
 }else if(!activeSession)authNotice();
});
})(window);
