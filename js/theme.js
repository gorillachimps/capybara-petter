// Day or night. A plain script in the head, so the page never flashes in the wrong light.
{
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const saved = () => {
    try {
      return localStorage.getItem('capy_theme');
    } catch {
      return null;
    }
  };
  const wanted = () => (/^(dark|light)$/.test(saved()) ? saved() : system.matches ? 'dark' : 'light');
  window.theme = { root, system, wanted };

  root.dataset.theme = wanted();
  const file = root.dataset.theme === 'dark' ? 'img/night.avif' : 'img/day.avif';
  document.head.append(Object.assign(document.createElement('link'), {
    rel: 'preload', as: 'image', type: 'image/avif', href: file, fetchPriority: 'high',
  }));
}
