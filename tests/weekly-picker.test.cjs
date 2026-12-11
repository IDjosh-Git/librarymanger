const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/weekly-pick.js');

const token = 'a'.repeat(64);
const week = '2026-12-07';
const inventory = [{
  record_id:'copy-one',title:'An Inventory Book',authors:'An Author',
  subject:'History',book_status:'Available'
}];
const aiChoice = {book_id:'copy-one',reason:'Readers can explore the history of the subject through this title from the library catalogue.'};
async function invoke(headers, method='POST', query={}) {
  let status;
  let body;
  await handler({method,headers,query}, {
    setHeader() {},
    status(code) { status=code; return this; },
    json(value) { body=value; return this; }
  });
  return {status,body};
}

test('scheduled weekly picker tries AI providers and falls back to inventory rotation', async () => {
  const oldFetch=global.fetch;
  const aiKeys=['GEMINI_API_KEY','OPENROUTER_API_KEY','GROQ_API_KEY'];
  const oldKeys=aiKeys.map(key=>process.env[key]);
  process.env.GEMINI_API_KEY='test-key';
  process.env.GROQ_API_KEY='test-key';
  delete process.env.OPENROUTER_API_KEY;
  try {
    for (const groqAvailable of [true,false]) {
      const events=[];
      global.fetch=async (url,options)=>{
        if(url.includes('library_weekly_worker_context')) {
          assert.equal(JSON.parse(options.body).p_token,token);
          return Response.json({week,inventory,recent:[]});
        }
        if(url.includes('generativelanguage.googleapis.com')) {
          events.push('gemini');
          return Response.json({}, {status:503});
        }
        if(url.includes('groq.com')) {
          events.push('groq');
          return groqAvailable
            ? Response.json({choices:[{message:{content:JSON.stringify(aiChoice)}}]})
            : Response.json({}, {status:503});
        }
        if(url.includes('library_weekly_worker_publish')) {
          const {p_pick:pick}=JSON.parse(options.body);
          events.push('save');
          assert.equal(pick.inventory_record_id,'copy-one');
          return Response.json({inserted:true,pick});
        }
        assert.fail('Unexpected request: '+url);
      };
      const {status,body}=await invoke({'x-library-weekly-worker':token});
      assert.equal(status,200);
      assert.equal(body.status,'published');
      assert.equal(body.pick.selection_source,groqAvailable?'ai':'automatic');
      assert.equal(body.pick.title,'An Inventory Book');
      assert.equal(body.pick.inventory_record_id,undefined);
      assert.deepEqual(events,['gemini','groq','save']);
    }
  } finally {
    global.fetch=oldFetch;
    aiKeys.forEach((key,i)=>{if(oldKeys[i]===undefined)delete process.env[key];else process.env[key]=oldKeys[i];});
  }
});

test('public weekly endpoint reads the current selection without invoking a picker', async () => {
  const oldFetch=global.fetch;
  let calls=0;
  global.fetch=async url=>{
    calls++;
    assert.match(url,/rpc\/library_public_weekly_spotlight_v2$/);
    return Response.json([{title:'An Inventory Book',selection_source:'ai'}]);
  };
  try {
    const {status,body}=await invoke({},'GET',{ensure:'1'});
    assert.equal(status,200);
    assert.equal(body.pick.selection_source,'ai');
    assert.equal(calls,1);
    const invalid=await invoke({'x-library-weekly-worker':'invalid'});
    assert.equal(invalid.status,401);
    assert.equal(calls,1);
  } finally {global.fetch=oldFetch;}
});
