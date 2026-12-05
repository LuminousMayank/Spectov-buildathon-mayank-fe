export type Theme = 'light' | 'dark';

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#17151F' : '#FFF9F5');
  try { localStorage.setItem('datashadow-theme', theme); } catch { /* The theme still applies for this visit. */ }
}
