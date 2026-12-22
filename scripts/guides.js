/* The full index is browsable without JavaScript or a network request. */
(() => {
  'use strict';
  const input = document.getElementById('directorySearch');
  const status = document.getElementById('directoryCount');
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
  const groups = [...document.querySelectorAll('details.guide-group')].map(group => ({
    group, count: group.querySelector('.num'),
    entries: [...group.querySelectorAll('li')].map(item => ({item, title:normalize(item.textContent)}))
  }));
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
  let searching = false;

  function filter() {
    const query = normalize(input.value);
    const words = query.split(' ');
    let found = 0;
    for (const section of groups) {
      const {group, entries, count} = section;
      if (!searching && query) section.beforeSearch = group.open;
      let matches = 0;
      for (const {item, title} of entries) {
        item.hidden = !words.every(word => title.includes(word));
        if (!item.hidden) matches++;
      }
      count.textContent = String(matches);
      group.hidden = !matches;
      if (query) group.open = Boolean(matches);
      else if (searching) group.open = section.beforeSearch;
      found += matches;
    }
    searching = Boolean(query);
    status.textContent = !searching ? total + ' articles in ' + groups.length + ' subjects'
      : found ? 'Showing ' + found + ' of ' + total + ' articles'
      : 'No matches. Try a surname or a shorter phrase.';
  }

  function openSubject() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.matches('details.guide-group')) return;
    input.value = '';
    filter();
    target.open = true;
    target.scrollIntoView();
  }
  document.getElementById('guideTools').hidden = false;
  input.addEventListener('input', filter);
  window.addEventListener('hashchange', openSubject);
  filter();
  openSubject();
})();
