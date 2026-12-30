'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {optimizeCSS}=require('../scripts/optimize-css.cjs');
test('redundant identical declarations are removed without reordering unique values',()=>{
 const source='.x{color:red;color:blue;color:red!important}.y{color:red}.x{color:red!important;color:green;}@media(x){.x{color:red!important}}';
 const result=optimizeCSS(source);
 assert.equal(result.css,'.x{color:red;color:blue;}.y{color:red}.x{color:red!important;color:green;}@media(x){.x{color:red!important}}');
 assert.equal(result.removed,1);assert.equal(result.importantRemoved,1);
});
test('preserves custom properties, strings, fallbacks, comments, nested rules and conditional declarations',()=>{
 const source='.x{--a:1;--a:1;content:";{}";color:blue;color:oklch(0.5 0.2 200);color:blue}/*a*/@supports(color:red){.x{color:blue;color:blue}}';
 assert.equal(optimizeCSS(source).css,source);
 assert.equal(optimizeCSS('.a{color:red/*keep*/;color:red}').removed,0);
 assert.throws(()=>optimizeCSS('.x{color:red'));
});

test('site typography scales legacy font lengths without altering layout dimensions or relative font sizes',()=>{const {scaleTypography,scaleHtmlTypography}=require('../scripts/build-static.cjs');const src='.a{font-size:12px;width:12px;font:600 14px/18px Arial}.b{font-size:clamp(1rem,3vw,2rem)!important} @media(max-width:400px){.c{font-size:.8rem}}';const result=scaleTypography(src);assert(result.includes('font-size:calc(12px * var(--lm-text-scale,1))'));assert(result.includes('width:12px'));assert(result.includes('font:600 calc(14px * var(--lm-text-scale,1))/calc(18px * var(--lm-text-scale,1)) Arial'));assert(result.includes('clamp(1rem,calc(3vw * var(--lm-text-scale,1)),2rem)'));assert(result.includes('@media(max-width:400px)'));assert(result.includes('font-size:.8rem'));assert.equal(scaleTypography(result),result);assert(scaleHtmlTypography('<style>.a{font-size:13px}</style><p style="font-size:14px">x</p>').includes('style="font-size:calc(14px * var(--lm-text-scale,1))"'));});
