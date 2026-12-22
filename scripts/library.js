/* Interactive index of the supplied episode notes and quotes. */
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const menu = get('main-nav');
  const toggle = document.querySelector('.hamburger');
  const nav = document.querySelector('[data-nav]');
  const search = get('searchInput');
  const popular = document.querySelector('.episode-grid-home');
  const results = get('contentArea');
  const dialog = get('dashboard');
  const archiveLink = get('archiveLink');
  const more = get('moreEpisodes');
  const topics = ['Mind & Psychology', 'Health & Body', 'Success & Productivity', 'Money & Business',
    'Happiness & Fulfillment', 'Technology & Future', 'Relationships'];
  // The original editor's notes and quotes use different ID systems. Join by
  // reviewed article slug, then use only the recording linked by that article.
  const articles = new Map(archiveIndex.map(([slug, guest, title, recording, length, summary, subjects]) => [
    slug, {slug, guest, title, recording, length, summary, categories:subjects.join(', '),
           youtube_url:recording ? 'https://www.youtube.com/watch?v=' + recording : ''}
  ]));
  const entries = [];
  for (const original of DATA.episodes) {
    const slug = libraryLinks[original.video_id];
    const current = articles.get(slug);
    if (!current) continue;
    entries.push({...original, ...current, legacyTitle:original.title});
    articles.delete(slug);
  }
  for (const entry of articles.values()) entries.push({...entry, video_id:entry.slug});
  entries.sort((a,b) => Number(!!b.recording) - Number(!!a.recording));
  const episodeMap = new Map(entries.map(ep => [ep.video_id, ep]));
  const episodesByGuest = new Map();
  const quotesByEpisode = new Map();
  const pageSize = 5;
  let currentCategory = '';
  let searchQuery = '';
  let episodeLimit = pageSize;
  let quotePage = 0;
  let episodes = entries;
  let quotes = DATA.quotes;
  const clean = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘]/g, '').replace(/[^\p{L}\p{N}]+/gu,' ').toLowerCase().trim();
  const guestKey = name => clean(name).replace(/^(?:dr|sir|professor) /,'');
  function element(tag, cls, text) {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text != null) item.textContent = text;
    return item;
  }
  function control(cls, label, onClick) {
    const button = element('button', cls, label);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }
  function byTopic(ep, category) {
    return !category || ep.categories.split(',').some(c => c.trim() === category);
  }
  for (const ep of entries) {
    ep.searchText = clean([ep.guest, ep.title, ep.legacyTitle, ep.summary, ep.categories, ep.subcategories, ep.slug].join(' '));
    const key = guestKey(ep.guest);
    if (!episodesByGuest.has(key)) episodesByGuest.set(key, ep);
  }
  function findEpisodeForQuote(q) {
    const key = guestKey(q.guest);
    if (key === 'bj fogg') return episodeMap.get('james-clear-bj-fogg');
    return episodesByGuest.get(key);
  }
  for (const q of DATA.quotes) {
    const match = findEpisodeForQuote(q);
    if (!match) continue;
    const key = match.video_id;
    if (!quotesByEpisode.has(key)) quotesByEpisode.set(key, []);
    quotesByEpisode.get(key).push(q);
  }
  // Use each existing article link for direct navigation. The full notes stay in the dialog.
  function preview() {
    const matches = get('matches');
    const filtering = !!searchQuery;
    popular.hidden = filtering;
    matches.hidden = !filtering;
    get('popular-title').textContent = filtering ? 'Search results' : 'Featured episodes';
    document.querySelector('.view-label').hidden = filtering;
    matches.replaceChildren();
    const browse = document.querySelector('.browse-all');
    const url = searchQuery ? '/episodes/?q=' + encodeURIComponent(search.value.trim()) : '/episodes/';
    browse.href = archiveLink.href = url;
    browse.querySelector('span').textContent = filtering ? 'Search the full archive' : 'Browse all episode summaries';
    archiveLink.textContent = filtering ? 'Search full archive' : 'Full archive';
    if (!filtering) return;

    const featured = [...popular.children].filter(row => clean(row.innerText || row.textContent).includes(searchQuery));
    const guests = new Set();
    for (const row of featured) {
      guests.add(clean(row.querySelector('.guest-label').textContent));
      matches.append(row.cloneNode(true));
    }
    for (const ep of episodes) {
      if (matches.childElementCount >= 6) break;
      if (guests.has(clean(ep.guest))) continue;
      guests.add(clean(ep.guest));
      const row = control('guest-row', '', () => openEpisodeDashboard(ep.video_id));
      const who = element('span', 'guest-text');
      who.append(element('span', 'guest-label', ep.guest), element('span', 'subject', ep.title));
      const initials = ep.guest.replace(/^Dr\. /, '').split(/\s+/).slice(0, 2).map(s => s[0]).join('');
      const icon = element('span', 'initials', initials);
      icon.setAttribute('aria-hidden', 'true');
      row.append(icon, who);
      matches.append(row);
    }
    if (quotes.length && matches.childElementCount < 6) {
      const link = element('a', 'quote-result', quotes.length === 1 ? 'Read the matching quote' : 'Read ' + quotes.length + ' matching quotes');
      link.href = '#highlights';
      matches.append(link);
    }
    if (!matches.childElementCount) {
      matches.append(element('p', 'empty', 'No matches. Try a surname or a shorter phrase.'));
    }
  }

  function renderCategories() {
    const list = get('categoriesGrid');
    for (const name of ['', ...topics]) {
      const btn = control('category-card', '', () => selectCategory(name));
      btn.dataset.topic = name;
      btn.setAttribute('aria-controls', 'contentArea quotesList');
      btn.append(element('span', 'category-name', name || 'All topics'), element('span', 'category-count num'));
      list.append(btn);
    }
  }
  function selectCategory(category) {
    currentCategory = category === currentCategory ? '' : category;
    updateContent();
    if (window.matchMedia('(max-width: 60rem)').matches) get('resultTitle').focus({preventScroll:true});
    if (window.matchMedia('(max-width: 60rem)').matches) get('resultTitle').scrollIntoView({block:'start'});
  }
  function updateContent() {
    episodeLimit = pageSize;
    quotePage = 0;
    searchQuery = clean(search.value);
    const terms = searchQuery.split(' ');
    const allMatches = entries.filter(ep => !searchQuery || terms.every(term => ep.searchText.includes(term)));
    episodes = allMatches.filter(ep => byTopic(ep, currentCategory));
    quotes = DATA.quotes.filter(q => (!currentCategory || q.category === currentCategory) &&
      (!searchQuery || [q.guest, q.text, q.topic, q.category].some(v => clean(v).includes(searchQuery))));
    for (const btn of get('categoriesGrid').children) {
      btn.setAttribute('aria-pressed', String(btn.dataset.topic === currentCategory));
      btn.lastElementChild.textContent = allMatches.filter(ep => byTopic(ep, btn.dataset.topic)).length;
    }
    get('episodeCount').textContent = episodes.length;
    get('resultTitle').textContent = currentCategory || (searchQuery ? 'Matching episodes' : 'Episode summaries');
    get('searchStatus').textContent = episodes.length + ' episodes and ' + quotes.length + ' quotes';
    document.querySelector('.active-search').hidden = !searchQuery;
    document.querySelector('.active-search span').textContent = '“' + search.value.trim() + '”';
    renderCategoryContent();
    renderQuotes();
    preview();
  }
  function renderCategoryContent(append = false) {
    if (!append) results.replaceChildren();
    if (!episodes.length) {
      const message = quotes.length ? 'No matching episodes. See the quotes below.' :
        'No episodes match these filters. Try another topic or guest.';
      results.append(element('p', 'empty', message));
    }
    for (const ep of episodes.slice(append ? results.childElementCount : 0, episodeLimit)) {
      const card = element('a', 'episode-card');
      card.href = '/episodes/' + ep.slug;
      card.addEventListener('click', event => {
        // The default click opens the quick view. A new tab goes directly to the article.
        if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        openEpisodeDashboard(ep.video_id);
      });
      const copy = element('span', 'episode-copy');
      copy.append(element('span', 'episode-guest', ep.guest), element('span', 'episode-title', ep.title));
      const length = element('span', 'date num', ep.length || 'Reading notes');
      card.append(copy, length);
      card.setAttribute('aria-haspopup', 'dialog');
      results.append(card);
    }
    more.hidden = episodes.length <= episodeLimit;
  }
  function renderQuotes() {
    const target = get('quotesList');
    target.replaceChildren();
    get('highlights').hidden = !quotes.length;
    const first = quotePage * 2;
    get('quoteCount').textContent = (first + 1) + (first + 1 < quotes.length ? '–' + (first + 2) : '') + ' of ' + quotes.length;
    get('prevQuotes').disabled = !first;
    get('nextQuotes').disabled = first + 2 >= quotes.length;
    for (const q of quotes.slice(first, first + 2)) {
      const figure = element('figure', 'quote-card');
      const copy = element('blockquote', '', '“' + q.text + '”');
      const credit = element('figcaption');
      const episode = findEpisodeForQuote(q);
      const author = element('span', 'author');
      if (episode) {
        const button = control('author-name', q.guest, () => openEpisodeDashboard(episode.video_id));
        button.setAttribute('aria-haspopup', 'dialog');
        author.append(button);
      } else {
        author.append(element('span', 'author-name', q.guest));
      }
      author.append(element('span', 'author-role', q.topic));
      const copyBtn = control('copy-btn', 'Copy quote', () => copyQuote(q.text, copyBtn));
      copyBtn.setAttribute('aria-live','polite');
      credit.append(author, copyBtn);
      figure.append(copy, credit);
      target.append(figure);
    }
  }
  async function copyQuote(text, button) {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(button.closest('figure').querySelector('blockquote'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Text selected';
    }
    setTimeout(() => { button.textContent = 'Copy quote'; }, 2200);
  }
  function openEpisodeDashboard(videoId) {
    const ep = episodeMap.get(videoId);
    if (!ep) return;
    const content = get('dashboardContent');
    const title = element('h2', '', ep.title);
    title.id = 'episodeTitle';
    const name = element('p', 'guest', ep.guest);
    const label = element('p', 'episode-category', ep.categories);
    const info = element('dl', 'info-grid');
    for (const [key, value] of [['Length', ep.length], ['Topics', ep.subcategories]]) {
      if (value) info.append(element('dt','',key), element('dd','',value));
    }
    content.replaceChildren(label, title, name, info);
    const read = element('a','inline-link', ep.recording ? 'Read the full notes' : 'Read the background notes');
    read.href = '/episodes/' + ep.slug;
    content.append(read);
    if (!ep.recording) {
      content.append(element('p','notice','These are independent reading notes. We haven’t confirmed a matching podcast recording.'));
    } else if (ep.summary) {
      content.append(element('h3','','Summary'), element('p','',ep.summary));
    }
    if (ep['Top 5 Lessons']) {
      const list = element('ol','lesson-list');
      const notes = ep['Top 5 Lessons'].split('\n').filter(s => s.trim() && !/top 5 takeaways/i.test(s));
      for (const lesson of notes) list.append(element('li','',lesson.replace(/^\s*\d+[.)]\s*/,'')));
      const extra = element('details','original-notes');
      extra.append(element('summary','','More notes from the archive'),list);
      content.append(extra);
    }
    if (ep.guest_expertise && ep.slug !== 'james-clear') content.append(element('h3','','Guest expertise'), element('p','',ep.guest_expertise));
    const clips = quotesByEpisode.get(videoId) || [];
    if (clips.length) content.append(element('h3','','From the quote archive'),
      element('p','notice','Matched by guest name. These lines may be paraphrased or come from a different conversation.'));
    for (const q of clips) content.append(element('blockquote','', q.text), element('p','', [q.topic, q.guest].filter(Boolean).join(' / ')));
    if (ep.youtube_url) {
      const watch = element('a','pill watch-btn','Watch full episode on YouTube');
      watch.target = '_blank';
      watch.rel = 'noopener noreferrer';
      watch.href = ep.youtube_url;
      content.append(watch);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function closeMenu() {
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded','false');
  }
  function setNav() { nav.classList.toggle('solid', window.scrollY > 40); }
  setNav();
  window.addEventListener('scroll',setNav,{passive:true});
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(menu.classList.contains('open'))));
  document.addEventListener('click', e => { if (!toggle.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { closeMenu(); toggle.focus(); }
  });
  nav.addEventListener('focusout', e => { if (!nav.contains(e.relatedTarget)) closeMenu(); });
  window.matchMedia('(max-width: 60rem)').addEventListener('change', closeMenu);
  window.closeDashboard = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  more.addEventListener('click', () => {
    const previous = episodeLimit;
    episodeLimit += pageSize;
    renderCategoryContent(true);
    results.children[previous]?.focus({preventScroll:true});
  });
  get('nextQuotes').addEventListener('click', () => { quotePage++; renderQuotes(); });
  get('prevQuotes').addEventListener('click', () => { quotePage--; renderQuotes(); });
  get('clearSearch').addEventListener('click', () => {
    search.value = '';
    currentCategory = '';
    updateContent();
    get('resultTitle').focus({preventScroll:true});
  });
  search.addEventListener('input', () => { currentCategory = ''; updateContent(); });
  search.form.addEventListener('submit', e => {
    e.preventDefault();
    updateContent();
    if (searchQuery && !episodes.length && !quotes.length) {
      location.assign('/episodes/?q=' + encodeURIComponent(search.value.trim()));
      return;
    }
    const where = episodes.length || !quotes.length ? get('resultTitle') : get('quotes-title');
    where.tabIndex = -1;
    where.focus({preventScroll:true});
    where.scrollIntoView({block:'start'});
  });
  const email = get('nl-email');
  window.doacSubscribe = async () => {
    const button = email.form.querySelector('button');
    const message = get('nl-msg');
    if (button.disabled) return;
    if (!email.reportValidity()) {
      message.dataset.state = 'error';
      message.textContent = 'Enter a valid email address.';
      return;
    }
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Joining…';
    message.textContent = '';
    try {
      const response = await fetch(email.form.action, {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({email:email.value.trim()})
      });
      const result = await response.json();
      if (!response.ok || result.error || result.success === false) {
        message.dataset.state = 'error';
        message.textContent = result.error || result.message || 'Could not subscribe. Please try again.';
        return;
      }
      message.dataset.state = 'success';
      message.textContent = result.message || 'You’re on the list.';
      email.value = '';
      try { localStorage.setItem('doac_subscribed', '1'); } catch {}
    } catch {
      message.dataset.state = 'error';
      message.textContent = 'Unable to reach the newsletter. Please try again.';
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  };
  email.addEventListener('invalid', () => {
    get('nl-msg').dataset.state = 'error';
    get('nl-msg').textContent = 'Enter a valid email address.';
  });
  email.form.addEventListener('submit', e => {
    e.preventDefault();
    if (!email.form.querySelector('button').disabled) window.doacSubscribe();
  });
  renderCategories();
  updateContent();
})();
