const test = require('node:test');
const assert = require('node:assert/strict');
const {classifyBookBatch} = require('../lib/book-type-queue');

const due = '2026-12-10T12:00:00+00:00';
function mockDatabase(rows) {
  const writes = new Map();
  const db = {
    list: async () => rows.map((row,id)=>({
      user_id:'example', record_id:'copy-'+id, updated_at:null,
      book_type_next_attempt_at:due, ...row
    })),
    save: async updates=>updates.filter(update=>{
      const id=Number(update.record_id.match(/copy-(\d+)/)[1]);
      assert.equal(update.user_id,'example');
      assert.equal(update.book_type_next_attempt_at,due);
      writes.set(id,update);
      return !rows[id].concurrentEdit;
    })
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
  assert.deepEqual(counts,{classified:3,retrying:0,unresolved:1,skipped:1});
  assert.equal(writes.get(0).book_type,'Non-fiction');
  assert.equal(writes.get(1).book_type,'Reference');
  assert.equal(writes.get(2).book_type,'Fiction');
  assert.equal(writes.get(3).book_type,null);
});

test('provider failure retries eligible records and defers records without usable identity', async () => {
  const {db,writes} = mockDatabase([
    {title:'Great Expectations', authors:'Charles Dickens'},
    {title:'Unknown title', authors:'Unknown author'}
  ]);
  const counts = await classifyBookBatch(db,{classify:async ()=>{throw new Error('Provider unavailable')}});
  assert.deepEqual(counts,{classified:0,retrying:1,unresolved:1,skipped:0});
  assert.equal(writes.get(0).book_type_state,'retrying');
  assert.equal(writes.get(1).book_type_state,'unresolved');
});
