export const themeBootstrap = `(() => {
  let saved;
  try { saved = localStorage.getItem('theme'); } catch {}
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark'
    ? saved
    : saved === 'bynd-red' || saved === 'bynd-purple' || matchMedia('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark';
})();`;
