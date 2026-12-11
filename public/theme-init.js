// Applies the saved theme before first paint (PLAN P13, §12.3). Plain script: no inline code (CSP).
try {
  var theme = localStorage.getItem('listo.theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
} catch {}
