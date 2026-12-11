const test = require('node:test');
const assert = require('node:assert/strict');
const {classifyBookBatch} = require('../lib/book-type-queue');

const now = Date.parse('2026-12-11T12:00:00Z');
const due = '2026-12-10T12:00:00+00:00';
function mockDatabase(rows) {
  const writes = new Map();
  const db = async (path, options) => {
    const query = new URLSearchParams(path.split('?')[1]);
    if (!options) {
      assert.equal(query.get('book_type_next_attempt_at'), 'lte.' + new Date(now).toISOString());
      return rows.map((row,id) => ({
        user_id: 'example', record_id: 'copy-' + id, updated_at: null,
        book_type_next_attempt_at: due, book_type: 'Unknown', ...row
      }));
    }
    const id = Number(query.get('record_id').match(/copy-(\d+)/)[1]);
    assert.equal(query.get('user_id'), 'eq.example');
    assert.equal(query.get('book_type_next_attempt_at'), 'eq.' + due);
    const patch = JSON.parse(options.body);
    writes.set(id, patch);
    return rows[id].concurrentEdit ? [] : [patch];
  };
  return {db,writes};
}

test('book type worker uses recorded and verified catalogue data before AI', async () => {
  const {db,writes} = mockDatabase([
    {subject:'Non-fiction; Fiction criticism'},
    {title:'Physics', authors:'Albert Author', barcode:'9780140328721'},
    {title:'Great Expectations', authors:'Charles Dickens'},
    {title:'A book', authors:'Another Author'},
    {title:'Edited item', authors:'A Writer', concurrentEdit:true}
  ]);
  const counts = await classifyBookBatch(db,{
    now,
    catalogueLookup: async () => ({found:true, metadata:{title:'Physics', subject:'Reference'}}),
    classify: async candidates => {
      assert.deepEqual(candidates.map(x=>x.id),[2,3,4]);
      return [
        {...candidates[0],type:'Fiction'},
        {...candidates[1],title:'Unrelated title',type:'Other'},
        {...candidates[2],type:'Non-fiction'}
      ];
    }
  });
  assert.deepEqual(counts,{classified:3,retrying:0,unresolved:1,skipped:1,failed:0});
  assert.equal(writes.get(0).book_type,'Non-fiction');
  assert.equal(writes.get(1).book_type,'Reference');
  assert.equal(writes.get(2).book_type,'Fiction');
  assert.equal(writes.get(3).book_type,undefined);
});

test('provider failure retries eligible records and defers records without usable identity', async () => {
  const {db,writes} = mockDatabase([
    {title:'Great Expectations', authors:'Charles Dickens'},
    {title:'Unknown title', authors:'Unknown author'}
  ]);
  const counts = await classifyBookBatch(db,{now,classify:async ()=>{throw new Error('Provider unavailable')}});
  assert.deepEqual(counts,{classified:0,retrying:1,unresolved:1,skipped:0,failed:0});
  assert.equal(writes.get(0).book_type_next_attempt_at,'2026-12-12T12:00:00.000Z');
  assert.equal(writes.get(1).book_type_next_attempt_at,'2027-01-10T12:00:00.000Z');
});
