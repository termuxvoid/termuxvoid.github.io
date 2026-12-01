/* ============================================
   TermuxVoid - Theme Switcher
   Loaded in <head> so the theme is set before
   the first paint. Toggle wiring waits for DOM.
   ============================================ */

const Theme = (() => {
  const STORAGE_KEY = 'termuxvoid-theme';
  const COLORS = { dark: '#0a110c', light: '#f3f6f3' };
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function savedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'dark' || saved === 'light' ? saved : null;
    } catch (_) {
      return null;
    }
  }

  function systemTheme() {
    return media && media.matches ? 'dark' : 'light';
  }

  function resolve() {
    return savedTheme() || systemTheme();
  }

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[theme]);
    document.querySelectorAll('.theme-toggle').forEach((button) => {
      button.setAttribute('data-theme', theme);
      button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      const label = button.querySelector('.theme-lbl');
      if (label) label.textContent = theme === 'dark' ? 'Light' : 'Dark';
    });
  }

  function toggle() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {}
  }

  function init() {
    apply(resolve());
    document.querySelectorAll('.theme-toggle').forEach((button) => {
      button.addEventListener('click', toggle);
    });
    if (media) {
      const onSystemChange = () => {
        if (!savedTheme()) apply(systemTheme());
      };
      if (media.addEventListener) media.addEventListener('change', onSystemChange);
      else if (media.addListener) media.addListener(onSystemChange);
    }
  }

  apply(resolve());

  return { init, toggle, apply };
})();

document.addEventListener('DOMContentLoaded', Theme.init);
