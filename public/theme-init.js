(function () {
  try {
    var raw = localStorage.getItem('velonx.preferences.v1');
    var prefs = raw ? JSON.parse(raw) : {};
    var theme =
      prefs.theme === 'dark' || prefs.theme === 'light'
        ? prefs.theme
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#101010' : '#f7f3ee');

    if (typeof prefs.accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(prefs.accent)) {
      var legacyBlues = { '#2f4ef0': 1, '#7e96ff': 1, '#007aff': 1, '#0a84ff': 1 };
      var resolvedAccent = legacyBlues[prefs.accent.toLowerCase()] ? '#ff8a3d' : prefs.accent;
      document.documentElement.style.setProperty('--accent', resolvedAccent);
      document.documentElement.style.setProperty('--focus', resolvedAccent);
    }
    if (typeof prefs.donutOpacity === 'number' && Number.isFinite(prefs.donutOpacity)) {
      var clamped = Math.min(1, Math.max(0.5, prefs.donutOpacity));
      document.documentElement.style.setProperty('--donut-opacity', String(clamped));
    }
  } catch (_) {}
})();
