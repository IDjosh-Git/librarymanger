'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{criticalCSS,workspaceOnly}=require('../scripts/critical-css.cjs');
test('critical CSS postpones only positive workspace scopes and preserves layers',()=>{
 const src='@layer main{#libraryArea .foo{color:red}body[data-account=in] .foo{color:blue}.auth,.panel{display:block}@media(max-width:600px){#review .field{width:100%}.auth{width:90%}}:root:not(:has(body[data-account=in])){--x:1}}';
 const result=criticalCSS(src);assert.equal(result.removed,3);assert.match(result.css,/@layer main/);assert.match(result.css,/\.auth,\.panel/);assert.match(result.css,/:root:not/);assert.match(result.css,/\.auth\{width:90%\}/);assert(!result.css.includes('color:red'));
 assert(!workspaceOnly('body:not([data-account=in]) .auth'));assert(!workspaceOnly('#review + .auth'));assert(!workspaceOnly(':is(#review,.auth)'));assert(workspaceOnly('#inventory .table'));
});

test('initial CSS preserves scoped custom properties and attribute-value lookalikes',()=>{const result=criticalCSS('#review{--local:1px}[data-target="#review"]{display:block}#review .item{padding:2px}');assert.equal(result.removed,1);assert(result.css.includes('--local:1px'));assert(result.css.includes('[data-target="#review"]'));assert(!result.css.includes('padding:2px'));});

test('positive :is and :where arms and ancestor scopes can be postponed without guessing negative selectors',()=>{
 assert(workspaceOnly(':root body[data-account=in] #accountCard :is(button,a):hover'));
 assert(workspaceOnly(':is(#inventory,#review) .field'));
 assert(workspaceOnly(':where(#dashboard,#review) h2'));
 assert(workspaceOnly('#review :not(.hidden)'));
 assert(!workspaceOnly(':is(#review,.auth)'));assert(!workspaceOnly(':root:has(#review) .auth'));assert(!workspaceOnly(':not(#review) .auth'));
 assert(!workspaceOnly('#review + .auth'));assert(!workspaceOnly('[data-target="#review"] .auth'));assert(!workspaceOnly('body:not([data-account=in]) .auth'));
});
test('tone pruning retains every reference, including inline JS and fallback values',()=>{
 const {toneReferences,pruneTones}=require('../scripts/critical-css.cjs');
 const src=':root{\n --tone-neutral-l100-c0-a10000:oklch(from var(--palette-neutral) .01 min(c, 0) h / 1);\n --tone-neutral-l200-c0-a10000:oklch(from var(--palette-neutral) .02 min(c, 0) h / 1);\n --tone-neutral-l300-c0-a10000:oklch(from var(--palette-neutral) .03 min(c, 0) h / 1);\n}\n.a{color:var(--tone-neutral-l100-c0-a10000)}';
 const used=toneReferences([src,'el.style.color="var(--tone-neutral-l200-c0-a10000)"']);
 const result=pruneTones(src,used);assert.equal(result.removed,1);assert(result.css.includes('--tone-neutral-l100-c0-a10000:'));assert(result.css.includes('--tone-neutral-l200-c0-a10000:'));assert(!result.css.includes('--tone-neutral-l300-c0-a10000:'));
});
