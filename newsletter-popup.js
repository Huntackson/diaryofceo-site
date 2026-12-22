/* Newsletter dialog. Shown at most once per three days after dismissal.
 * Never cover active reader tools, another dialog or an existing signup form.
 */
(function() {
  'use strict';

  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const API = 'https://newsletter-api.maxwellgrey014.workers.dev';
  const DISMISS_KEY = 'doac_popup_dismissed';
  const SUB_KEY = 'doac_subscribed';
  const VARIANT_KEY = 'doac_popup_variant';
  const DISMISS_DAYS = 3;
  const SCROLL_TRIGGER = 0.6; // 60% scroll depth
  const TIME_TRIGGER = 45000; // 45 seconds

  // Don't show if already subscribed or recently dismissed
  if (read(SUB_KEY)) return;
  const dismissed = read(DISMISS_KEY);
  if (dismissed && (Date.now() - parseInt(dismissed)) < DISMISS_DAYS * 86400000) return;

  // A/B test headlines
  const variants = [
    {
      headline: 'Get the 5-minute CEO breakdown',
      subhead: 'Every week, get one episode, a case study and a practical guide.',
      cta: 'Send Me the Insights'
    },
    {
      headline: 'Weekly episode notes',
      subhead: 'The best Diary of a CEO insights, distilled into a weekly email you actually want to read.',
      cta: 'Subscribe Free'
    },
    {
      headline: 'Short on listening time?',
      subhead: 'Get the key insights from every Diary of a CEO episode in 5 minutes. Free, weekly.',
      cta: "Yes, I'm In"
    }
  ];

  // Sticky variant per user
  let variantIdx = parseInt(read(VARIANT_KEY));
  if (isNaN(variantIdx) || variantIdx < 0 || variantIdx >= variants.length) {
    variantIdx = Math.floor(Math.random() * variants.length);
    save(VARIANT_KEY, variantIdx);
  }
  const v = variants[variantIdx];

  let shown = false;
  const isMobile = window.innerWidth < 768;

  function createPopup() {
    // Keep active search, episode details, and the existing signup forms accessible.
    if (shown || read(SUB_KEY) || document.querySelector('dialog[open], .hamburger[aria-expanded="true"]') ||
        document.activeElement?.matches('input, textarea, select') ||
        [...document.querySelectorAll('input[type="email"]')].some(input => {
          const box = input.getBoundingClientRect();
          return box.height && box.bottom > 0 && box.top < window.innerHeight;
        })) return;
    shown = true;

    const overlay = document.getElementById('doac-nl-overlay') || document.createElement('dialog');
    overlay.setAttribute('aria-labelledby', 'doac-nl-title');
    overlay.id = 'doac-nl-overlay';
    if (!overlay.childElementCount) overlay.innerHTML = `
      <div id="doac-nl-popup">
        <button id="doac-nl-close" type="button" aria-label="Close newsletter">&times;</button>
        <h2 id="doac-nl-title">${v.headline}</h2>
        <p class="doac-nl-sub">${v.subhead}</p>
        <form id="doac-nl-form">
          <input type="email" id="doac-nl-email" aria-label="Email address" placeholder="Email address" required autocomplete="email">
          <button type="submit" id="doac-nl-btn">${v.cta}</button>
        </form>
        <p class="doac-nl-proof">Free. Unsubscribe anytime.</p>
        <p class="doac-nl-success" id="doac-nl-success" role="status" style="display:none;">
          You’re subscribed.
        </p>
      </div>
    `;

    if (!overlay.isConnected) document.body.appendChild(overlay);
    overlay.querySelector('#doac-nl-title').textContent = v.headline;
    overlay.querySelector('.doac-nl-sub').textContent = v.subhead;
    overlay.querySelector('#doac-nl-btn').textContent = v.cta;
    overlay.showModal();

    const close = () => {
      save(DISMISS_KEY, Date.now().toString());
      overlay.close();
      overlay.remove();
    };
    document.getElementById('doac-nl-close').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };
    overlay.addEventListener('cancel', e => { e.preventDefault(); close(); });

    // Form submission
    document.getElementById('doac-nl-form').onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById('doac-nl-email').value.trim();
      if (!email) return;

      const btn = document.getElementById('doac-nl-btn');
      btn.disabled = true;
      btn.textContent = 'Subscribing...';

      try {
        const res = await fetch(API + '/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });

        if (res.ok || res.status === 409) {
          // Success or already subscribed
          save(SUB_KEY, '1');
          document.getElementById('doac-nl-form').style.display = 'none';
          document.querySelector('.doac-nl-proof').style.display = 'none';
          document.getElementById('doac-nl-success').style.display = 'block';

          // Track in GA if available
          if (typeof gtag === 'function') {
            gtag('event', 'newsletter_signup', {
              event_category: 'engagement',
              event_label: 'popup_v' + variantIdx,
              value: 1
            });
          }

          setTimeout(close, 3000);
        } else {
          btn.textContent = 'Try again';
          btn.disabled = false;
        }
      } catch (err) {
        btn.textContent = 'Try again';
        btn.disabled = false;
      }
    };
  }

  // === Trigger 1: Exit Intent (desktop only) ===
  if (!isMobile) {
    let exitFired = false;
    document.addEventListener('mouseout', (e) => {
      if (exitFired || shown) return;
      if (e.clientY <= 5 && e.relatedTarget == null) {
        exitFired = true;
        createPopup();
      }
    });
  }

  // === Trigger 2: Scroll depth ===
  let scrollFired = false;
  window.addEventListener('scroll', () => {
    if (scrollFired || shown) return;
    // An in-page jump to the newsletter or a search result is not a reading milestone.
    if (document.querySelector('.dusk-home') || location.hash) return;
    const scrollPct = (window.scrollY + window.innerHeight) / document.body.scrollHeight;
    if (scrollPct >= SCROLL_TRIGGER) {
      scrollFired = true;
      createPopup();
    }
  }, { passive: true });

  // === Trigger 3: Time-based (mobile fallback + desktop backup) ===
  setTimeout(() => {
    if (!shown) createPopup();
  }, TIME_TRIGGER);

})();
