'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const window={LibraryThemePresets:require('../assets/library-theme-presets.js')};vm.runInNewContext(read('assets/library-branding.js'),{window,document:{getElementById:()=>null}});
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
  for(const state of ['selected','hover'])for(const ink of ['ink','accent'])assert(ratio(s['--surface-'+state],s['--nav-'+state+'-'+ink])>=4.5,state+' navigation '+ink);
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
 const settings={primary_color:'#006a70',secondary_color:'#00b5ae',contrast_color:'#d9fffa',button_style:'gradient'};
 const css=read('assets/library-v8-defaults.css');
 for(const dark of [false,true])for(const [key,value] of Object.entries(generatePalette(settings,dark).semantic))assert(css.includes(key+':'+value+';'),key);
});

test('every premium preset retains readable surfaces, hero copy, and action endpoints',()=>{for(const [id,name,a,b,c] of window.LibraryThemePresets.themes)for(const dark of [false,true])for(const style of ['solid','gradient']){const {semantic:s}=generatePalette({primary_color:a,secondary_color:b,contrast_color:c,button_style:style},dark);assert.equal(themeId(a,b,c),id);assert(ratio(s['--app-brand'],s['--app-on-brand'])>=4.5,id);for(const bg of ['--surface-page','--surface-card','--surface-input','--surface-raised','--surface-selected'])for(const fg of ['--text-primary','--text-muted','--text-accent'])assert(ratio(s[bg],s[fg])>=4.5,id+' '+bg+' '+fg);for(const color of s['--action-primary'].match(/#[0-9a-f]{6}/gi))assert(ratio(color,s['--action-primary-text'])>=4.5,id);assert(ratio(s['--hero-gradient-mid'],s['--app-on-gradient'])>=4.5,id);}});
test('legacy saved presets upgrade exactly and custom palettes are not modified',()=>{const registry=window.LibraryThemePresets;for(const [id,a,b,c] of [["executive-blue","#03267c","#1669f8","#f6f7f9"],["classic-teal","#144e58","#1d727a","#c7f5ec"],["executive-navy","#142d4e","#345d85","#d9eaff"],["royal-indigo","#4338a0","#6366b5","#e3e2ff"],["emerald-forest","#14532d","#278354","#d0f4df"],["oxford-burgundy","#70263d","#a04d65","#f8dce6"],["midnight-slate","#1e293b","#475569","#e2e8f0"],["warm-heritage","#78532c","#a47c48","#f9e6c8"],["ocean-blue","#164e83","#287bb5","#d9efff"]]){const next=registry.themes.find(t=>t[0]===id);const settings={primary_color:a,secondary_color:b,contrast_color:c,app_name:'Custom library'};const upgraded=registry.upgrade(settings);assert.equal(upgraded.primary_color,next[2]);assert.equal(upgraded.secondary_color,next[3]);assert.equal(upgraded.contrast_color,next[4]);assert.equal(upgraded.app_name,settings.app_name);assert.equal(settings.primary_color,a);}const custom={primary_color:'#03267c',secondary_color:'#1669f8',contrast_color:'#123456'};assert.equal(registry.upgrade(custom),custom);});
