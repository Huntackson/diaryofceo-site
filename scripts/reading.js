/* One accessible mobile menu for the different static Diary of a CEO headers. */
(() => {
  'use strict';
  const bar = document.querySelector('[data-dusk-nav]');
  const nav = bar?.querySelector('nav, .nav-links');
  if (nav) {
    const small = matchMedia('(max-width: 60rem)');
    let button = bar.querySelector('.hamburger');
    if (!button) {
      button = document.createElement('button');
      button.className = 'hamburger';
      button.type = 'button';
      button.setAttribute('aria-label', 'Menu');
      nav.before(button);
    }
    if (!button.children.length) {
      button.replaceChildren(...Array.from({length: 3}, () => document.createElement('span')));
    }
    nav.id ||= 'reading-menu';
    nav.setAttribute('aria-label', 'Main');
    if (nav.tagName !== 'NAV') nav.setAttribute('role', 'navigation');
    button.setAttribute('aria-controls', nav.id);
    button.setAttribute('aria-expanded', 'false');
    bar.classList.add('menu-ready');

    function setOpen(open) {
      nav.classList.toggle('open', open);
      button.classList.toggle('active', open);
      button.setAttribute('aria-expanded', String(open));
    }
    // The original episode template already toggles its two classes on click.
    button.addEventListener('click', () => setOpen(button.hasAttribute('onclick')
      ? nav.classList.contains('open') : !nav.classList.contains('open')));
    document.addEventListener('click', event => {
      if (nav.classList.contains('open') && !button.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        setOpen(false);
        button.focus();
      }
    });
    bar.addEventListener('focusout', event => {
      if (event.relatedTarget && !bar.contains(event.relatedTarget)) setOpen(false);
    });
    small.addEventListener('change', () => setOpen(false));
    const path = value => value.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
    for (const link of nav.querySelectorAll('a[href]')) {
      if (!link.hash && path(link.pathname) === path(location.pathname)) link.setAttribute('aria-current','page');
    }
  }
  // Give standalone fields an accessible name without changing form actions or data.
  for (const input of document.querySelectorAll('input[type="email"], #search, #quoteSearch')) {
    if (!input.labels?.length && !input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
      input.setAttribute('aria-label', input.type === 'email' ? 'Email address' : 'Search');
    }
    if (input.type === 'email' && !input.hasAttribute('autocomplete')) input.autocomplete = 'email';
  }
})();
