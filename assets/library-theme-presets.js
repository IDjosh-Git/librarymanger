/* V8.3.3: one palette registry for browser, cached settings and mobile metadata.
   Exact legacy preset triplets upgrade automatically; arbitrary custom colours are untouched. */
(function(root){
'use strict';
const themes=Object.freeze([
  [
    "executive-blue",
    "Executive Blue",
    "#123ba6",
    "#2979ff",
    "#eaf2ff"
  ],
  [
    "classic-teal",
    "Classic Teal",
    "#006a70",
    "#00b5ae",
    "#d9fffa"
  ],
  [
    "executive-navy",
    "Executive Navy",
    "#142b52",
    "#3978c9",
    "#e4effd"
  ],
  [
    "royal-indigo",
    "Royal Indigo",
    "#4635b7",
    "#7965f2",
    "#efeaff"
  ],
  [
    "emerald-forest",
    "Emerald Forest",
    "#07613d",
    "#12b981",
    "#d8faea"
  ],
  [
    "oxford-burgundy",
    "Oxford Burgundy",
    "#861b46",
    "#d34d78",
    "#fce6ef"
  ],
  [
    "midnight-slate",
    "Midnight Slate",
    "#26354d",
    "#6983a3",
    "#e7eff9"
  ],
  [
    "warm-heritage",
    "Warm Heritage",
    "#814b15",
    "#e3a23d",
    "#fff0d6"
  ],
  [
    "ocean-blue",
    "Ocean Blue",
    "#075a8c",
    "#0cafe5",
    "#ddf6ff"
  ],
  ["amethyst-luxe","Amethyst Luxe","#582d85","#a47bea","#f3eaff"],
  ["sapphire-gold","Sapphire Gold","#193b72","#d4a448","#fff3d9"],
  ["jade-reserve","Jade Reserve","#155e56","#53c6a8","#e3faf2"],
  ["rosewood","Rosewood","#78384b","#d98ba2","#fceaf0"],
  ["graphite-copper","Graphite Copper","#303c4d","#c98758","#faeadf"],
  ["aurora-violet","Aurora Violet","#3e3289","#36b9c8","#e9f8ff"],
  ["terracotta","Terracotta","#8c422c","#e28f67","#fff0e8"],
  ["botanical-sage","Botanical Sage","#3d5942","#91b47c","#edf5e7"]
].map(Object.freeze));
const legacy=Object.freeze([
  [
    "executive-blue",
    "#03267c",
    "#1669f8",
    "#f6f7f9"
  ],
  [
    "classic-teal",
    "#144e58",
    "#1d727a",
    "#c7f5ec"
  ],
  [
    "executive-navy",
    "#142d4e",
    "#345d85",
    "#d9eaff"
  ],
  [
    "royal-indigo",
    "#4338a0",
    "#6366b5",
    "#e3e2ff"
  ],
  [
    "emerald-forest",
    "#14532d",
    "#278354",
    "#d0f4df"
  ],
  [
    "oxford-burgundy",
    "#70263d",
    "#a04d65",
    "#f8dce6"
  ],
  [
    "midnight-slate",
    "#1e293b",
    "#475569",
    "#e2e8f0"
  ],
  [
    "warm-heritage",
    "#78532c",
    "#a47c48",
    "#f9e6c8"
  ],
  [
    "ocean-blue",
    "#164e83",
    "#287bb5",
    "#d9efff"
  ]
].map(Object.freeze));
const keys=['primary_color','secondary_color','contrast_color'];
const values=s=>keys.map(k=>String(s?.[k]||'').toLowerCase());
const match=(t,v)=>t.every((c,i)=>c===v[i]);
function themeId(a,b,c){const v=[a,b,c].map(x=>String(x||'').toLowerCase());return themes.find(t=>match(t.slice(2),v))?.[0]||legacy.find(t=>match(t.slice(1),v))?.[0]||'custom';}
function upgrade(settings){if(!settings)return settings;const old=legacy.find(t=>match(t.slice(1),values(settings)));if(!old)return settings;const next=themes.find(t=>t[0]===old[0]);return {...settings,...Object.fromEntries(keys.map((k,i)=>[k,next[i+2]]))};}
const api=Object.freeze({themes,themeId,upgrade});
if(typeof module==='object'&&module.exports)module.exports=api;else root.LibraryThemePresets=api;
})(typeof window==='object'?window:globalThis);
