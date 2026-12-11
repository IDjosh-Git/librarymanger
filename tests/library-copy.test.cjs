const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const implementationNames = /\bAI\b|\bSupabase\b/i;

test('library pages and assistant controls use reader-facing language', () => {
  for (const page of ['index.html','book-of-the-week.html','reading-guide.html']) {
    const markup = read(page).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
    const labels = [...markup.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]*)"/g)].map(match=>match[1]);
    assert.doesNotMatch([markup.replace(/<[^>]*>/g,' '),...labels].join(' '),implementationNames,page);
  }
  assert.match(read('assets/book-guide.js'),/Open the Library Assistant/);
  assert.doesNotMatch(read('assets/book-guide.js'),/Library AI|Supabase (?:connected|disconnected|chat)/);
  assert.doesNotMatch(read('assets/book-of-the-week.js'),/setText\([^\n]*(?:\bAI\b|Supabase)/);
});
