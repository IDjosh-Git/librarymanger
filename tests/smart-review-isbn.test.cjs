'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ids=require('../assets/book-identifiers.js'),policy=require('../assets/scan-recognition-policy.js');
const source=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const start=source.indexOf('async function runSmartReviewRecognition('),end=source.indexOf('let reviewAutofillRunning=false;',start);
assert(start>=0&&end>start);
function fixture(options={}){
 const calls=[],row={title:'Existing printed title',authors:'',barcode:'',file:{},...options.row};
 const env={LibraryRecognitionPolicy:policy,validIsbn:ids.valid,normalizeIsbn:ids.normalize,sameIsbn:ids.same,hasBookTitle:x=>!!String(x||'').trim(),$:(id)=>({checked:id==='batchUseAI'?options.ai!==false:options.ocr!==false}),books:options.books||[],scanHelper:{similarity:(a,b)=>a===b?1:0,scoreCandidates:items=>items.map(x=>({...x,score:1}))},
 reviewSourceFile:async()=>{calls.push('photo');return {}},
 decodeBatchBarcode:async(file,opts)=>{calls.push('barcode');if(options.ambiguous)opts.onAmbiguous();return options.barcode||''},
 batchLookUp:async r=>{calls.push('isbn:'+r.barcode);if(options.catalogConflict){r.catalogConflict=true;r.lookup_status='Conflicting ISBN catalogue records.'}else if(options.isbnMatch!==false){r.title||='ISBN title';r.authors||='ISBN author';r.verifiedSource='isbn'}},
 readCoverWithAI:async(r,file,force,opts)=>{calls.push('ai');assert.equal(force,false);assert.equal(opts.smart,true);if(options.aiResult){Object.assign(r,options.aiResult);return true}return false},
 recognizeCoverLocally:async r=>{calls.push('ocr');if(options.ocrResult)Object.assign(r,options.ocrResult);return !!r.title},
 lookupAIIsbnSuggestion:async()=>{calls.push('isbn-ai');return null},
 findTitleCandidates:async()=>{calls.push('title');return options.candidates||[]},
 applyCoverCatalogMatch:r=>{calls.push('match');return false}};
 const ctx=vm.createContext(env);vm.runInContext(source.slice(start,end),ctx);
 return {row,calls,run:()=>ctx.runSmartReviewRecognition(row)};
}
test('title already entered: photograph barcode still precedes lookup',async()=>{const f=fixture({barcode:'9780306406157'});await f.run();assert.equal(f.row.barcode,'9780306406157');assert.deepEqual(f.calls,['photo','barcode','isbn:9780306406157']);assert.equal(f.row.authors,'ISBN author')});
test('no ISBN: AI first, then OCR and title/author catalogue matching; no inferred ISBN',async()=>{const f=fixture({aiResult:{authors:'Printed author'},candidates:[{title:'Existing printed title',authors:'Printed author',isbn:'9780306406157'}]});await f.run();assert.deepEqual(f.calls,['photo','barcode','ai','ocr','title','match']);assert.equal(f.row.barcode,'');assert.equal(f.row.matches.length,1);assert.match(f.row.lookup_status,/No ISBN found/)});
test('invalid code is replaced only by valid photographed ISBN',async()=>{const f=fixture({row:{barcode:'9780306406158'},barcode:'9780306406157'});await f.run();assert.equal(f.row.barcode,'9780306406157');assert.ok(f.calls.includes('isbn:9780306406157'))});
test('invalid code with no evidence is retained for correction, not looked up',async()=>{const f=fixture({row:{barcode:'9780306406158'},barcode:'9780306406158'});await f.run();assert.equal(f.row.barcode,'9780306406158');assert.ok(!f.calls.some(x=>x.startsWith('isbn:')));assert.match(f.row.lookup_status,/ISBN could not be validated/)});
test('conflicting photographed and entered ISBN stops before lookups and clears selection',async()=>{const f=fixture({row:{barcode:'156098693X',selected:true},barcode:'9780306406157'});await f.run();assert.equal(f.row.barcode,'156098693X');assert.equal(f.row.coverMismatch,true);assert.equal(f.row.selected,false);assert.deepEqual(f.calls,['photo','barcode'])});
test('equivalent ISBN-10 and ISBN-13 are not conflicts',async()=>{const f=fixture({row:{barcode:'0306406152'},barcode:'9780306406157'});await f.run();assert.ok(!f.row.coverMismatch);assert.equal(f.row.barcode,'0306406152')});
test('ambiguous photo does not assign or look up an ISBN',async()=>{const f=fixture({ambiguous:true});await f.run();assert.equal(f.row.isbnAmbiguous,true);assert.equal(f.row.barcode,'');assert.deepEqual(f.calls,['photo','barcode'])});
test('catalogue conflict stops AI and title fallback',async()=>{const f=fixture({barcode:'9780306406157',catalogConflict:true});await f.run();assert.equal(f.row.catalogConflict,true);assert.deepEqual(f.calls,['photo','barcode','isbn:9780306406157'])});
test('AI unavailable uses OCR; disabled AI/OCR settings are respected',async()=>{const f=fixture({ocrResult:{authors:'OCR author'}});await f.run();assert.ok(f.calls.indexOf('ai')<f.calls.indexOf('ocr'));assert.equal(f.row.authors,'OCR author');const g=fixture({ai:false,ocr:false});await g.run();assert.deepEqual(g.calls,['photo','barcode','title','match'])});
test('manual title without photo or ISBN searches catalogue without invoking image recognition',async()=>{const f=fixture({row:{file:null},books:[{title:'Existing printed title',authors:'Local author',barcode:'9780306406157'}]});await f.run();assert.deepEqual(f.calls,['title','match']);assert.equal(f.row.barcode,'');assert.equal(f.row.matches[0].source,'Existing inventory')});
test('Smart button routes to full ISBN workflow and existing approval gate is not changed',()=>{assert.match(source,/if\(mode==='smart'\)\{\s*await runSmartReviewRecognition\(row\)/);assert.match(source,/function reviewCanApprove\(row\)\{return hasBookTitle\(row.title\)/);assert.match(source,/smart&&!validIsbn\(row.barcode\)/);assert.match(source,/!sameIsbn\(printedISBN,row.barcode\)/)});
