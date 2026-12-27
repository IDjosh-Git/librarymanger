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
