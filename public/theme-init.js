(function () {
  try {
    var saved =
      localStorage.getItem('receiptzy:theme') ||
      localStorage.getItem('more2day:theme') ||
      localStorage.getItem('income-stabilizer:theme');
    var isDark =
      saved === 'dark' ||
      (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', '#0D111C');
    }
  } catch (e) {}
})();
