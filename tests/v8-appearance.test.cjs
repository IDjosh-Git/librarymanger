'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const window={};vm.runInNewContext(read('assets/library-branding.js'),{window,document:{getElementById:()=>null}});
const {generatePalette,themeId}=window.LibraryBranding;
const lum=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
test('presets and custom palettes derive readable surfaces and status pairs',()=>{
 assert.equal(themeId('#144E58','#1D727A','#C7F5EC'),'classic-teal');
 assert.equal(themeId('#ffffff','#000000','#ffffff'),'custom');
 for(const [a,b] of [['#ffffff','#000000'],['#000000','#ffffff'],['#78532c','#a47c48'],['#6246a5','#9c79d6'],['#ff0000','#00ff00']])for(const dark of [false,true]){
  const {semantic:s}=generatePalette({primary_color:a,secondary_color:b,contrast_color:b,button_style:'solid'},dark);
  for(const bg of ['--surface-page','--surface-card','--surface-input','--surface-raised'])for(const fg of ['--text-primary','--text-muted','--text-accent'])assert(ratio(s[bg],s[fg])>=4.5,fg+' on '+bg);
  for(const state of ['success','warning','error','info'])assert(ratio(s['--state-'+state+'-bg'],s['--state-'+state+'-ink'])>=4.5,state);
  assert(ratio(s['--action-primary'],s['--action-primary-text'])>=4.5);
  assert(ratio(s['--action-primary-hover'],s['--action-primary-hover-text'])>=4.5);
 }
});
test('new shared stylesheet uses no literal interface colours and is loaded on all pages',()=>{
 const css=read('assets/library-v8-theme.css');
 assert(!/(?:#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\()/i.test(css.replace(/#[\w-]+/g,m=>/^#[0-9a-f]{3,8}$/i.test(m)?m:'')));
 for(const page of ['index.html','reading-guide.html','book-of-the-week.html'])assert(read(page).includes('library-v8-theme.css?v=2'));
 assert(read('sw.js').includes('/assets/library-v8-theme.css?v=2'));
});
test('review retains existing handlers and adds focus, list and search',()=>{
 const html=read('index.html');
 for(const id of ['appearanceTheme','reviewReadyCount','reviewIncompleteCount','scanReviewSearch','reviewSaveCorrected','reviewAutoFillAll','reviewClaimNext'])assert(html.includes('id="'+id+'"'));
 assert(html.includes('function selectReviewCard(key)'));
 assert(html.includes("String($('scanReviewSearch')?.value||'').trim().toLocaleLowerCase()"));
 assert(html.includes('data-review-form')&&html.includes('data-save-title')&&html.includes('data-review-select-key'));
});

test('first-paint palette is generated from the same default theme engine',()=>{
 const settings={primary_color:'#144e58',secondary_color:'#1d727a',contrast_color:'#c7f5ec',button_style:'gradient'};
 const css=read('assets/library-v8-defaults.css');
 for(const dark of [false,true])for(const [key,value] of Object.entries(generatePalette(settings,dark).semantic))assert(css.includes(key+':'+value+';'),key);
});
