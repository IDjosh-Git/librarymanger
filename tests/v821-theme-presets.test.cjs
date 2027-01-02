'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {themes,themeId,upgrade}=require('../assets/library-theme-presets.js');
const added=[["amethyst-luxe","Amethyst Luxe","#582d85","#a47bea","#f3eaff"],["sapphire-gold","Sapphire Gold","#193b72","#d4a448","#fff3d9"],["jade-reserve","Jade Reserve","#155e56","#53c6a8","#e3faf2"],["rosewood","Rosewood","#78384b","#d98ba2","#fceaf0"],["graphite-copper","Graphite Copper","#303c4d","#c98758","#faeadf"],["aurora-violet","Aurora Violet","#3e3289","#36b9c8","#e9f8ff"],["terracotta","Terracotta","#8c422c","#e28f67","#fff0e8"],["botanical-sage","Botanical Sage","#3d5942","#91b47c","#edf5e7"]];
test('V821 premium palette registry preserves legacy presets and recognises all new palettes',()=>{
 assert.equal(themes.length,17);
 assert.equal(new Set(themes.map(t=>t[0])).size,17);
 for(const preset of added){assert.deepEqual(themes.find(t=>t[0]===preset[0]),preset);}
 for(const [id,name,a,b,c] of themes){assert.ok(name);for(const v of [a,b,c])assert.match(v,/^#[0-9a-f]{6}$/);assert.equal(themeId(a,b,c),id);const saved={primary_color:a,secondary_color:b,contrast_color:c};assert.deepEqual(upgrade(saved),saved);}
 assert.equal(themeId('#03267c','#1669f8','#f6f7f9'),'executive-blue');
 assert.equal(themeId('#101010','#202020','#303030'),'custom');
});
