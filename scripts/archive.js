/* The HTML is the archive. Filtering does not replace the links or change their order. */
(() => {
  'use strict';
  const search = document.getElementById('search');
  const filters = document.getElementById('topics');
  const buttons = [...filters.querySelectorAll('[data-topic]')];
  const clear = document.getElementById('resetArchive');
  const sourced = document.getElementById('withRecording');
  const count = document.getElementById('count');
  const empty = document.getElementById('noResults');
  const norm = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘]/g, '').replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLowerCase();
  const rows = [...document.querySelectorAll('#grid > a')].map(card=>({
    card, topics:card.dataset.topics.split(' '), recording:card.dataset.kind==='recording',
    text:norm([...card.children].map(c=>c.textContent).join(' ')+' '+card.pathname)
  }));
  const params = new URLSearchParams(location.search);
  let topic = buttons.some(b=>b.dataset.topic===params.get('topic')) ? params.get('topic') : 'all';
  search.value = params.get('q') || '';
  sourced.checked = params.get('audio') === '1';
  function render() {
    const query = norm(search.value);
    const url = new URL(location.href);
    const set = (key,value) => value ? url.searchParams.set(key,value) : url.searchParams.delete(key);
    set('topic',topic==='all' ? '' : topic);
    set('q',search.value.trim());
    set('audio',sourced.checked ? '1' : '');
    if (location.protocol.startsWith('http') && location.href !== url.href) history.replaceState(null, '', url);
    let visible = 0;
    const terms = query.split(' ');
    for (const row of rows) {
      const match = (topic==='all' || row.topics.includes(topic)) && (!sourced.checked || row.recording) &&
        (!query || terms.every(part=>row.text.includes(part)));
      row.card.hidden = !match;
      if (match) visible++;
    }
    for (const b of buttons) {
      const active = b.dataset.topic===topic;
      b.setAttribute('aria-pressed',String(active));
      b.classList.toggle('active',active);
    }
    empty.hidden = visible!==0;
    count.textContent = 'Showing '+visible+' of '+rows.length+' entries';
    clear.hidden = !search.value && topic==='all' && !sourced.checked;
  }
  for (const b of buttons) b.addEventListener('click',()=>{topic=b.dataset.topic;render();});
  search.addEventListener('input',render);
  search.form.addEventListener('submit',event=>{event.preventDefault();render();count.focus();});
  sourced.addEventListener('change',render);
  clear.addEventListener('click',()=>{topic='all';search.value='';sourced.checked=false;render();search.focus();});
  document.getElementById('archiveControls').hidden = false;
  render();
})();
