const test = require('node:test');
const assert = require('node:assert/strict');
const quality = require('../assets/ocr-quality');
const scan = require('../assets/scan-extraction');
const autoRoute = require('../assets/scan-auto-route');

test('OCR scoring preserves title, author and ISBN lines for catalogue lookup', () => {
  const input = '  THE ROAD HOME \r\n  By Jim Harrison\r\n\r\n ISBN: 978-0-14-032872-1  ';
  const result = quality.evaluate({data:{text:input,confidence:90}}, {hasISBN:true,hasTitle:true});
  assert.equal(result.text,'THE ROAD HOME\nBy Jim Harrison\nISBN: 978-0-14-032872-1');
  assert.deepEqual(scan.titleCandidates(result.text), ['THE ROAD HOME']);
  assert.equal(scan.authorFromText(result.text),'Jim Harrison');
  assert.equal(scan.isbnEvidence(result.text).isbn,'9780140328721');
});

test('ISBN evidence checks the full number and distinguishes two formats from two editions', () => {
  assert.deepEqual(scan.isbnFromText('Reference: 997801403287219'),[]);
  assert.deepEqual(scan.isbnFromText('ISBN: 9780140328722'),[]);
  assert.equal(scan.isbnEvidence('ISBN 0-14-032872-6\nISBN 978-0-14-032872-1').isbn,'9780140328721');
  assert.equal(scan.isbnEvidence('ISBN 978-0-14-032872-1\nISBN 978-0-306-40615-7').ambiguous,true);
  assert.deepEqual(scan.isbnFromText('ISBN 978-0-14-032872-1\n09780140328721'),['9780140328721']);
});

test('only a verified and unambiguous edition can enter Inventory automatically', () => {
  const book={title:'The Road Home',barcode:'9780140328721'};
  assert.equal(autoRoute.decide({...book,verifiedSource:'catalog'}),'review');
  assert.equal(autoRoute.decide({...book,verifiedSource:'isbn',isbnAmbiguous:true}),'review');
  assert.equal(autoRoute.decide({...book,verifiedSource:'isbn',catalogConflict:true}),'review');
  assert.equal(autoRoute.decide({...book,verifiedSource:'inventory',inventoryEditionMatched:false}),'review');
  assert.equal(autoRoute.decide({...book,verifiedSource:'isbn'}),'inventory');
  assert.equal(autoRoute.decide({...book,verifiedSource:'inventory',inventoryEditionMatched:true}),'inventory');
});

test('a connector on its own line joins a stacked title without absorbing the subtitle', () => {
  const text='PRIDE\n\nAND\nPREJUDICE:\n\nA NOVEL.';
  assert.equal(scan.titleCandidates(text)[0],'PRIDE AND PREJUDICE');
  assert.equal(scan.isbnEvidence(text).isbn,'');
});
