(() => {
  'use strict';
  const table = 'library_inventory_display';

  function mount({client, owner, columns, required, apply}) {
    let user = null;
    let channel = null;
    let generation = 0;
    let revision = -1;
    let saving = false;
    let pendingRead = null;
    let status = '';
    const defaults = columns.filter(([, shown]) => shown).map(([name]) => name);
    let visible = new Set(defaults);

    function renderControls() {
      document.querySelectorAll('[data-inventory-display-choices]').forEach(fieldset => {
        if (!fieldset.querySelector('input')) {
          for (const [name] of columns) {
            if (required.has(name)) continue;
            const label = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = name;
            label.append(input, document.createTextNode(name));
            fieldset.append(label);
          }
        }
        fieldset.disabled = revision < 0 || saving;
        fieldset.querySelectorAll('input').forEach(input => { input.checked = visible.has(input.value); });
      });
      document.querySelectorAll('[data-inventory-display-reset]').forEach(button => {
        button.disabled = revision < 0 || saving;
      });
      document.querySelectorAll('[data-inventory-display-status]').forEach(element => {
        element.textContent = status;
      });
    }

    function accept(row) {
      if (!Array.isArray(row?.visible_columns) || !Number.isSafeInteger(row.revision) || row.revision < revision) return;
      if (row.revision === revision) return;
      revision = row.revision;
      visible = new Set([...row.visible_columns, ...required]);
      apply(visible);
      if (!saving) status = '';
      renderControls();
    }

    async function refresh() {
      if (!user || pendingRead) return;
      const current = generation;
      const read = Promise.resolve().then(() => client.from(table).select('visible_columns,revision').eq('id', 1).single());
      pendingRead = read;
      try {
        const {data, error} = await read;
        if (current !== generation) return;
        if (error || !data) throw error || new Error('Missing shared layout');
        accept(data);
      } catch {
        if (current === generation && revision < 0) {
          status = 'Could not load the shared layout. Retrying automatically.';
          renderControls();
        }
      } finally {
        if (pendingRead === read) pendingRead = null;
      }
    }

    function syncSession() {
      const next = owner();
      if (user === next) return;
      user = next;
      generation++;
      revision = -1;
      pendingRead = null;
      saving = false;
      visible = new Set(defaults);
      status = user ? 'Loading shared layout…' : '';
      if (channel) {
        void client.removeChannel(channel);
        channel = null;
      }
      apply(visible);
      renderControls();
      if (!user) return;
      const current = generation;
      try {
        channel = client.channel('library-inventory-display-' + current)
          .on('postgres_changes', {event: 'UPDATE', schema: 'public', table}, event => {
            if (current === generation) accept(event.new);
          })
          .subscribe(state => {
            if (state === 'SUBSCRIBED' && current === generation) void refresh();
          });
      } catch { /* Visible sessions also refresh periodically. */ }
      void refresh();
    }

    async function save(name, checked) {
      if (!user || saving || revision < 0) return;
      const current = generation;
      saving = true;
      status = 'Saving shared layout…';
      renderControls();
      try {
        const {data, error} = await client.rpc('library_update_inventory_display', {
          p_column: name, p_visible: checked
        });
        if (current !== generation) return;
        const row = Array.isArray(data) ? data[0] : data;
        if (error || !row) throw error || new Error('Missing saved layout');
        accept(row);
        status = 'Shared layout saved.';
      } catch {
        if (current !== generation) return;
        status = 'Could not confirm the change. The shared layout is being refreshed.';
        void refresh();
      } finally {
        if (current === generation) {
          saving = false;
          renderControls();
        }
      }
    }

    document.addEventListener('change', event => {
      if (event.target.matches('[data-inventory-display-choices] input')) {
        void save(event.target.value, event.target.checked);
      }
    });
    document.addEventListener('click', event => {
      if (event.target.closest('[data-inventory-display-reset]')) void save(null, null);
    });
    document.addEventListener('library-inventory-display-mounted', renderControls);
    new MutationObserver(syncSession).observe(document.body, {attributes: true, attributeFilter: ['data-account', 'data-role']});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
    window.addEventListener('focus', () => void refresh());
    setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    renderControls();
    syncSession();
  }

  window.LibraryInventoryDisplay = {mount};
})();
