/* Reading progress is local to this browser. The daily excerpt uses the
   archive's original rotation. More conversations is now static in index.html. */
(() => {
  'use strict';

  function streak() {
    if (innerWidth < 768) return;
    const date = new Date();
    const today = date.toDateString();
    date.setDate(date.getDate() - 1);
    const previous = localStorage.getItem('doac_last_visit');
    let days = Number.parseInt(localStorage.getItem('doac_streak'), 10) || 0;
    if (previous !== today) {
      days = previous === date.toDateString() ? days + 1 : 1;
      localStorage.setItem('doac_streak', String(days));
      localStorage.setItem('doac_last_visit', today);
    }
    const hero = document.querySelector('.hero');
    if (!hero || days < 2) return;
    const banner = document.createElement('aside');
    banner.className = 'doac-streak-banner';
    banner.textContent = days + '-day reading streak';
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Dismiss reading streak');
    close.textContent = '×';
    close.addEventListener('click', () => banner.remove());
    banner.append(close);
    hero.after(banner);
  }

  function progress() {
    if (!document.body.matches('[data-dusk="episode"]')) return;
    const stored = JSON.parse(localStorage.getItem('doac_viewed') || '[]');
    const viewed = new Set((Array.isArray(stored) ? stored : [])
      .filter(value => typeof value === 'string' && /^\/episodes\/[^/]+$/.test(value))
      .map(value => value.replace(/\.html$/, '')));
    viewed.add(location.pathname.replace(/\.html$/, ''));
    localStorage.setItem('doac_viewed', JSON.stringify([...viewed]));
    const count = viewed.size;
    const levels = [[0, 'Newcomer'], [5, 'Curious Mind'], [15, 'Knowledge Seeker'],
      [30, 'Wisdom Hunter'], [50, 'DOAC Scholar'], [100, 'Enlightened']];
    const next = levels.findIndex(([min]) => count < min);
    const [goal, nextName] = levels[next] || [100, ''];
    const [, level] = levels[next < 0 ? levels.length - 1 : next - 1];
    const bar = document.createElement('aside');
    bar.className = 'doac-progress';
    bar.setAttribute('aria-label','Reading progress');
    bar.setAttribute('data-nosnippet','');
    bar.innerHTML = `
      <div class="doac-progress-info">
        <strong>${level}</strong>
        <span>${count} ${count === 1 ? 'entry' : 'entries'} explored</span>
      </div>
      <div class="doac-progress-bar"><div class="doac-progress-fill" style="width:${Math.min(count / goal * 100, 100)}%"></div></div>
      <small>${nextName ? 'Read ' + (goal - count) + ' more to reach ' + nextName : 'You’ve reached the highest level.'}</small>`;
    document.querySelector('main, [role="main"], .episode-container, .wrap, article')?.append(bar);
  }

  function dailyExcerpt() {
    const more = document.querySelector('.dusk-home .doac-trending-section');
    if (!more) return;
    const wisdoms = [
      { quote: "Atomic Habits: every action is a vote for the type of person you wish to become.", author: "James Clear", title: "Author of Atomic Habits" },
      { quote: "The most important conversation you'll ever have is the one you have with yourself.", author: "Steven Bartlett", title: "Host of Diary of a CEO" },
      { quote: "Sleep is the greatest legal performance-enhancing drug that most people are neglecting.", author: "Matthew Walker", title: "Neuroscientist & Sleep Expert" },
      { quote: "By age 35, 95% of who you are is a memorized set of behaviors and emotional reactions.", author: "Dr. Joe Dispenza", title: "Neuroscientist & Author" },
      { quote: "The hallmark of wisdom is knowing what you don't know. Intelligence is overrated.", author: "Adam Grant", title: "Organizational Psychologist" },
      { quote: "If you want to master anything, you have to be willing to be bad at it first.", author: "Alex Hormozi", title: "Entrepreneur & Author" },
      { quote: "Vulnerability is not weakness. It's our greatest measure of courage.", author: "Brene Brown", title: "Research Professor" },
      { quote: "Your brain is lying to you. The thoughts you think are not always the truth.", author: "Dr. Daniel Amen", title: "Psychiatrist & Brain Disorder Specialist" },
      { quote: "The way to seduce anyone is to make them feel like the most important person in the room.", author: "Robert Greene", title: "Author of The 48 Laws of Power" },
      { quote: "Stress literally leaks through your skin via cortisol and is contagious to others.", author: "Dr. Tara Swart", title: "Neuroscientist" },
      { quote: "The gap between where you are and where you want to be is closed by discipline, not motivation.", author: "Chris Williamson", title: "Podcaster & Author" },
      { quote: "Never be yourself at work. Be a strategic version of yourself.", author: "Evy Poumpouras", title: "Former Secret Service Agent" },
      { quote: "You cannot pour from an empty cup. Take care of yourself first.", author: "Dr. Julie Smith", title: "Clinical Psychologist" },
      { quote: "The only way to do great work is to love what you do, and to keep iterating.", author: "Simon Sinek", title: "Author of Start With Why" },
    ];

    const dayIndex = Math.floor(Date.now() / 86400000) % wisdoms.length;
    const wisdom = wisdoms[dayIndex];
    const banner = document.createElement('aside');
    banner.className = 'doac-daily-wisdom';
    banner.setAttribute('data-nosnippet', '');
    banner.innerHTML = `
      <div class="doac-daily-label">From the quote archive</div>
      <blockquote>“${wisdom.quote}”</blockquote>
      <cite>${wisdom.author}, ${wisdom.title}. <a href="/about">How we handle quotes</a></cite>`;
    more.before(banner);
  }

  function init() {
    dailyExcerpt();
    try {
      streak();
      progress();
    } catch {
      // Private windows and storage restrictions must not prevent reading.
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
