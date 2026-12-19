(() => {
  'use strict';
  const prefix = 'greenery.v1.';
  const base = new URL('.', document.currentScript.src);
  const url = path => new URL(path, base).href;
  const current = location.pathname.split('/').pop();
  const links = [
    ['homepage.html', 'Home'],
    ['loggedInHomepage.html', 'My farm'],
    ['farmhub.html', 'Farm Hub', 'hubdetail.html'],
    ['Community.html', 'Community'],
    ['learning/learning.html', 'Learning', 'course1.html'],
    ['pricing.html', 'Pricing']
  ];
  const brand = `<a class="brand" href="${url('homepage.html')}">
    <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
      <path fill="currentColor" d="M16 33C5 31 1 23 2 12c13 1 17 8 14 21M18 23C15 10 22 3 35 2c0 13-6 21-17 21"/>
      <path fill="none" stroke="currentColor" stroke-width="3" d="M18 34Q18 24 25 14"/>
    </svg>Greenery</a>`;
  const header = document.getElementById('site-header');
  header.innerHTML = `<a class="skip" href="#main-content">Skip to content</a>
    <div class="site-bar">${brand}
      <nav id="site-nav" aria-label="Main">${links.map(([path,label,other]) =>
        `<a href="${url(path)}" ${path.endsWith('/'+current) || current === path || current === other ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
        <a class="mobile-help" href="${url('support.html')}">Help &amp; support</a>
      </nav>
      <a class="profile-link" href="${url('settings.html')}" aria-label="Profile settings" title="Profile settings">
        <span class="avatar"></span><span class="profile-name"></span>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
      </a>
      <button id="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="2" d="M2 5h20M2 12h20M2 19h20"/></svg>
      </button>
    </div>`;
  document.querySelector('main').id = 'main-content';
  document.getElementById('site-footer').innerHTML = `<div class="site-bar">${brand}
    <span>Local demo · Use sample data only</span>
    <a href="${url('homepage.html#faq')}">FAQ</a><a href="${url('settings.html')}">Settings</a>
    <a href="${url('support.html')}">Help &amp; support</a></div>`;
  const menu = document.getElementById('menu-toggle');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    header.classList.toggle('open', open);
  }
  menu.addEventListener('click', () => {
    const open = !header.classList.contains('open');
    toggleMenu(open);
    if (open) header.querySelector('nav a').focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', e => { if (!header.contains(e.target)) toggleMenu(false); });
  header.addEventListener('focusout', e => { if (e.relatedTarget && !header.contains(e.relatedTarget)) toggleMenu(false); });
  const status = document.createElement('div');
  status.className = 'site-status';
  status.setAttribute('role', 'status');
  document.body.append(status);
  let timer;
  function notify(message) {
    status.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, 5000);
  }
  function get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback; }
    catch { return fallback; }
  }
  function name() {
    const value = get('profile', {}).name;
    return typeof value === 'string' && value.trim() ? value.trim() : 'Demo farmer';
  }
  function refreshProfile() {
    header.querySelector('.profile-name').textContent = name();
    header.querySelector('.avatar').textContent = Array.from(name())[0].toUpperCase();
  }
  function set(key, value) {
    try {
      const keys = get('index', []);
      if (!keys.includes(key)) localStorage.setItem(prefix + 'index', JSON.stringify([...keys, key]));
      if (value === null) localStorage.removeItem(prefix + key);
      else localStorage.setItem(prefix + key, JSON.stringify(value));
    }
    catch { notify('Could not save changes. Check browser storage and try again.'); return false; }
    if (key === 'profile') refreshProfile();
    return true;
  }

  function reset() {
    try {
      for (const key of get('index', [])) localStorage.removeItem(prefix + key);
      localStorage.removeItem(prefix + 'index');
      refreshProfile();
      return true;
    } catch { notify('Could not clear demo data. Check browser storage.'); return false; }
  }
  window.Greenery = { get, set, name, notify, reset };
  window.addEventListener('pageshow', e => {
    if (e.persisted) location.reload();
    else refreshProfile();
  });
  window.addEventListener('storage', e => {
    if (e.key === prefix + 'profile') refreshProfile();
    // The index is removed last, after all local demo records have been cleared.
    if (e.key === prefix + 'index' && e.newValue === null) location.reload();
  });
  refreshProfile();
})();
