'use strict';
// Browser-level smoke checks against the actual generated distribution. No production
// database or external service is contacted; all Supabase responses are synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const settings={app_name:'Validation Library',primary_color:'#6246a5',secondary_color:'#9c79d6',contrast_color:'#ece0ff',button_style:'solid',logo_url:null,ui_density:'compact',ui_corners:'soft'};
const pick={title:'Validation Book',authors:'Test Author',isbn:'',description:'Synthetic catalogue entry.',why_selected:'Test fixture only.',selection_source:'manual',week_start:'2026-12-21',shelf:'A1'};
const mockSupabase='('+function(settings,pick){
 const role=window.__fixtureRole||null;
 const uid='00000000-0000-0000-0000-000000000001';
 const session=role?{user:{id:uid,email:'fixture@example.invalid'},access_token:'synthetic-fixture',expires_at:4102444800}:null;
 const books=role?[{id:'00000000-0000-0000-0000-000000000003',user_id:uid,record_id:'fixture-copy',book_id:'FIX-001',title:'Validation Copy',authors:'Fixture Author',barcode:'9780140328721',book_status:'Available',shelf_location:'A1',created_at:'2026-12-01T00:00:00Z',updated_at:'2026-12-01T00:00:00Z'}]:[];
 const loans=[];window.__fixtureCalls=[];
 function query(table){
  const single=()=>Promise.resolve({data:table==='library_app_settings'?settings:null,error:null});
  const empty=()=>Promise.resolve({data:table==='library_books'?books.map(x=>({...x})):table==='library_loans'?loans.map(x=>({...x})):[],error:null});
  let p;
  p=new Proxy({maybeSingle:single,single,then:(resolve,reject)=>empty().then(resolve,reject)},{get(target,key){return key in target?target[key]:()=>p}});
  return p;
 }
 function client(){
  return {auth:{signInWithPassword:async()=>({data:{session:null},error:{status:402,message:'Service for this project is restricted due to the following violations: exceed_cached_egress_quota.'}}),getSession:async()=>({data:{session},error:null}),getUser:async()=>({data:{user:session?.user||null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
    from:query,rpc:async(name,args)=>{
      window.__fixtureCalls.push({name,args});
      if(name==='library_resolve_my_role')return {data:role,error:null};
      if(name==='library_lend_copy_atomic'){
       const book=books.find(x=>x.record_id===args.p_record_id);
       if(!['admin','user'].includes(role)||!book||book.book_status!=='Available')return {data:null,error:{message:'Unavailable'}};
       Object.assign(book,{book_status:'Borrowed',borrower_name:args.p_borrower,date_borrowed:args.p_borrowed,due_date:args.p_due});
       loans.push({id:'fixture-loan',user_id:uid,book_record_id:book.record_id,book_id:book.book_id,book_title:book.title,borrower_name:args.p_borrower,date_borrowed:args.p_borrowed,due_date:args.p_due,status:'Borrowed',created_at:'2026-12-01T00:00:00Z'});
       return {data:true,error:null};
      }
      if(name==='library_return_copy_atomic'){
       const book=books.find(x=>x.record_id===args.p_record_id),loan=loans.find(x=>x.book_record_id===args.p_record_id&&x.status==='Borrowed');
       if(!['admin','user'].includes(role)||!loan||!book)return {data:null,error:{message:'Unavailable'}};
       Object.assign(loan,{status:'Returned',return_date:args.p_return_date});
       Object.assign(book,{book_status:'Available',borrower_name:null,date_borrowed:null,due_date:null,return_date:args.p_return_date});
       return {data:true,error:null};
      }
      if(name==='library_daily_admin_report')return {data:{rows:[],total:0,open:0,completed:0,books:0,page:1,page_size:25},error:null};
      return {data:name.includes('spotlight')||name==='library_public_featured_book'?[pick]:[],error:null};
    },
    channel:()=>{const channel={on:()=>channel,subscribe:()=>channel,unsubscribe:()=>Promise.resolve()};return channel;},removeChannel:async()=>{}};
 }
 window.supabase={createClient:client};
}.toString()+')('+JSON.stringify(settings)+','+JSON.stringify(pick)+');';
async function run(){
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname.startsWith('/api/')){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'fixture'}));return;}
  const file=path.resolve(dist,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  for(const mode of ['light','dark']){
   const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900},colorScheme:mode});
   await context.addInitScript(theme=>localStorage.setItem('library_manager_theme_v2',theme),mode);
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.includes('/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:mockSupabase});
    return route.abort();
   });
   for(const pageName of ['/','/reading-guide.html','/book-of-the-week.html']){
    const page=await context.newPage();const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+pageName,{waitUntil:'load',timeout:30000});
    await page.waitForFunction(()=>document.documentElement.dataset.uiDensity==='compact'&&document.documentElement.style.getPropertyValue('--color-primary')==='#6246a5',{},{timeout:15000});
    if(pageName!=='/')await page.locator(pageName.includes('guide')?'#guideTitle':'#spotlightTitle').waitFor({state:'visible'});
    for(const width of [320,360,390,768,1440]){
     await page.setViewportSize({width,height:900});
     const result=await page.evaluate(()=>{
      const root=document.documentElement,hero=document.querySelector('.auth-showcase,.guide-hero,.spotlight-intro');
      const header=document.querySelector('header'),r=header.getBoundingClientRect();
      return {overflow:root.scrollWidth-innerWidth,theme:root.dataset.theme,primary:root.style.getPropertyValue('--color-primary'),density:root.dataset.uiDensity,corners:root.dataset.uiCorners,headerWidth:r.width,bodyWidth:document.body.getBoundingClientRect().width,heroVisible:hero?hero.getBoundingClientRect().width>0:false};
     });
     assert.equal(result.theme,mode,pageName);assert.equal(result.primary,settings.primary_color);assert.equal(result.corners,'soft');
     assert(result.headerWidth>0,pageName+' header not visible');
     assert(result.overflow<=3,JSON.stringify({pageName,width,mode,...result}));
     console.log('Browser layout passed',pageName,mode,width);
    }
    assert.deepEqual(errors,[],pageName+' JavaScript errors');
    await page.close();
   }
   const quotaPage=await context.newPage();
   await quotaPage.goto(origin+'/',{waitUntil:'load'});
   await quotaPage.locator('#email').fill('fixture@example.invalid');
   await quotaPage.locator('#password').fill('synthetic-password');
   await quotaPage.locator('#authSubmit').click();
   await quotaPage.waitForFunction(()=>document.querySelector('#status').textContent.includes('hosting bandwidth allowance'));
   assert(!await quotaPage.locator('#libraryArea').isVisible(),'quota failure must not unlock workspace');
   assert(!await quotaPage.locator('#authSubmit').isDisabled(),'sign-in must allow a later retry');
   await quotaPage.close();
   console.log('Quota restriction message and fail-closed authentication passed',mode);
   const offlinePage=await context.newPage();
   await offlinePage.goto(origin+'/',{waitUntil:'load'});
   await context.setOffline(true);
   await offlinePage.locator('#lm-connection-dialog[open]').waitFor({state:'visible'});
   assert.match(await offlinePage.locator('#lm-connection-title').textContent(),/No internet connection/i);
   await context.setOffline(false);
   await offlinePage.locator('#lm-connection-dialog').waitFor({state:'hidden'});
   await context.close();
  }
  for(const role of ['admin','user']){
   const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900}});
   await context.addInitScript(r=>{window.__fixtureRole=r;localStorage.setItem('library_manager_theme_v2','light')},role);
   await context.route('**/*',async route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.includes('/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:mockSupabase});
    return route.abort();
   });
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin+'/#'+(role==='admin'?'dashboard':'lend'),{waitUntil:'load'});
   await page.waitForFunction(r=>document.body.dataset.role===r&&document.querySelector('#libraryArea').hidden===false,role,{timeout:15000});
   const allowed=role==='admin'?'dashboard':'lend';
   await page.locator('#'+allowed+'.active').waitFor({state:'visible'});
   if(role==='user')assert(await page.locator('[data-tab="dashboard"]').evaluateAll(nodes=>nodes.every(n=>n.hidden)),'member cannot access admin navigation');
   for(const action of ['lend','return'])assert(await page.locator('[data-tab="'+action+'"]:visible').count()>0,role+' missing '+action+' navigation');
   if(role==='admin'){
    await page.locator('[data-tab="inventory"]:visible').first().click();
    await page.locator('#inventory.active').waitFor({state:'visible'});
    await page.locator('#inventory').getByText('Validation Copy',{exact:true}).first().waitFor({state:'visible'});
    await page.locator('[data-tab="lend"]:visible').first().click();
    await page.locator('#lend.active').waitFor({state:'visible'});
   }
   {
    await page.locator('#lendBookSelect option[value="fixture-copy"]').waitFor({state:'attached'});
    await page.locator('#lendBookSelect').selectOption('fixture-copy');
    await page.locator('#borrowerName').fill('Synthetic borrower');
    assert((await page.locator('#dateBorrowed').inputValue()).length===10,'default borrowed date');
    assert((await page.locator('#dueDate').inputValue()).length===10,'default due date');
    await page.locator('#confirmLend').click();
    await page.waitForFunction(()=>window.__fixtureCalls.some(c=>c.name==='library_lend_copy_atomic'),{},{timeout:10000}).catch(async error=>{throw Error(error.message+' — '+await page.locator('#status').textContent())});
    await page.locator('#status').filter({hasText:'Loan recorded.'}).waitFor({state:'attached'});
    await page.locator('[data-tab="return"]:visible').first().click();
    await page.locator('#return.active').waitFor({state:'visible'});
    await page.locator('#returnBookSelect').selectOption('fixture-copy');
    assert((await page.locator('#returnDate').inputValue()).length===10,'default return date');
    await page.locator('#confirmReturn').click();
    await page.waitForFunction(()=>window.__fixtureCalls.some(c=>c.name==='library_return_copy_atomic'),{},{timeout:10000}).catch(async error=>{throw Error(error.message+' — '+await page.locator('#status').textContent())});
    await page.locator('#status').filter({hasText:'Return recorded.'}).waitFor({state:'attached'});
   }
   for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:900});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert(overflow<=3,role+' workspace overflows at '+width+': '+overflow);
   }
   assert.deepEqual(errors,[],role+' workspace errors');
   console.log('Authenticated fixture passed:',role);
   await context.close();
  }
  console.log('Browser theme, responsive overflow, role access, circulation and connection recovery checks passed.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
