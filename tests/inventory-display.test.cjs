const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../assets/inventory-display.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

function browser(client) {
  const listeners = new Map();
  const layouts = [];
  const document = {
    body: {},
    addEventListener(event, handler) { listeners.set(event, handler); },
    querySelectorAll() { return []; }
  };
  const window = {addEventListener() {}};
  vm.runInNewContext(source, {window, document, MutationObserver: class {observe() {}}, setInterval() {}});
  window.LibraryInventoryDisplay.mount({
    client, owner: () => 'admin',
    columns: [['Title',true],['Authors',true],['Actions',true],['Book type',false]],
    required: new Set(['Title','Actions']),
    apply: visible => layouts.push([...visible])
  });
  return {layouts, listeners};
}

test('shared inventory changes reach another browser and older updates are ignored', async () => {
  const initial = {visible_columns:['Title','Authors','Actions'],revision:0};
  const subscribers = [];
  let saved = initial;
  const client = () => ({
    from() { return {select() {return this},eq() {return this},async single() {return {data:saved}}}; },
    channel() {
      return {
        on(event, filter, handler) { subscribers.push(handler); return this; },
        subscribe() {return this;}
      };
    },
    async rpc(name, payload) {
      assert.equal(name, 'library_update_inventory_display');
      assert.equal(payload.p_column, 'Book type');
      assert.equal(payload.p_visible, true);
      saved = {visible_columns:[...saved.visible_columns,payload.p_column],revision:1};
      subscribers.forEach(callback => callback({new:saved}));
      return {data:saved};
    }
  });
  const first = browser(client());
  const second = browser(client());
  await settle();
  first.listeners.get('change')({target:{matches:()=>true,value:'Book type',checked:true}});
  await settle();
  subscribers.forEach(callback => callback({new:initial}));
  assert.deepEqual(first.layouts.at(-1), ['Title','Authors','Actions','Book type']);
  assert.deepEqual(second.layouts.at(-1), first.layouts.at(-1));
});

test('a save response updates the initiating device before a realtime event arrives', async () => {
  const initial = {visible_columns:['Title','Authors','Actions'],revision:0};
  const device = browser({
    from() {return {select() {return this},eq() {return this},async single() {return {data:initial}}};},
    channel() {return {on() {return this},subscribe() {return this}};},
    async rpc() {return {data:[{visible_columns:['Title','Authors','Actions','Book type'],revision:1}]};}
  });
  await settle();
  device.listeners.get('change')({target:{matches:()=>true,value:'Book type',checked:true}});
  await settle();
  assert.deepEqual(device.layouts.at(-1), ['Title','Authors','Actions','Book type']);
});
