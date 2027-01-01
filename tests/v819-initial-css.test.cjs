'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {initialCSS,workspaceOnly}=require('../scripts/initial-css.cjs');
test('initial stylesheet excludes only positively scoped workspace subjects',()=>{
 const source='body{color:red}#inventory td{padding:2px}body:has(#inventory) .auth{color:blue}#review,#loggedOut{display:block}#review + .auth{color:red}@media(max-width:600px){#libraryArea .x{width:1px}body{margin:0}}@layer x{.workspace-nav button{color:red}#loggedOut{display:grid}}#inventory{--local:1px}';
 const out=initialCSS(source);assert.equal(out.omitted,3);assert(!out.css.includes('padding:2px'));assert(out.css.includes('body:has(#inventory)'));assert(out.css.includes('#review,#loggedOut'));assert(out.css.includes('#review + .auth'));assert(out.css.includes('--local:1px'));assert(out.css.includes('@layer x{#loggedOut'));
 assert.equal(workspaceOnly(':not(#inventory) .auth'),false);assert.equal(workspaceOnly('#reviewing'),false);
});
