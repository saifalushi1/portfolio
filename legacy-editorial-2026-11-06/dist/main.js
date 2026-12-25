// Progressive enhancement: every section and link works without this file.
const root = document.documentElement;
const theme = document.querySelector('#theme');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let preference;
try { preference = localStorage.getItem('portfolio-theme'); } catch { /* Storage can be disabled. */ }
function setTheme(value) {
  root.dataset.theme = value;
  theme.setAttribute('aria-label', `Switch to ${value === 'dark' ? 'light' : 'dark'} mode`);
  theme.setAttribute('aria-pressed', String(value === 'dark'));
}
setTheme(preference === 'light' || preference === 'dark' ? preference : systemTheme.matches ? 'dark' : 'light');
theme.hidden = false;
theme.addEventListener('click', () => {
  preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(preference);
  try { localStorage.setItem('portfolio-theme', preference); } catch { /* Keep the in-tab choice. */ }
});
systemTheme.addEventListener('change', event => { if (!preference) setTheme(event.matches ? 'dark' : 'light'); });

const motion = matchMedia('(prefers-reduced-motion: reduce)');
let revealObserver;
function configureMotion() {
  revealObserver?.disconnect();
  const items = document.querySelectorAll('[data-reveal]');
  if (motion.matches || !('IntersectionObserver' in window)) {
    items.forEach(item => item.classList.remove('pending'));
    return;
  }
  // Native view timelines need no JS scroll work. Fallback reveals each item once.
  if (CSS.supports('animation-timeline: view()')) return;
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.remove('pending');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  items.forEach(item => {
    if (item.getBoundingClientRect().top > innerHeight) item.classList.add('pending');
    revealObserver.observe(item);
  });
}
configureMotion();
motion.addEventListener('change', configureMotion);

// Native details/summary gives the skill tooltips touch and keyboard support.
document.querySelectorAll('.skill').forEach(skill => {
  skill.addEventListener('toggle', () => {
    if (skill.open) document.querySelectorAll('.skill[open]').forEach(other => { if (other !== skill) other.open = false; });
  });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') document.querySelectorAll('.skill[open]').forEach(skill => { skill.open = false; });
});

const endgame = document.querySelector('.endgame');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      endgame.classList.add('arrived');
      observer.disconnect();
    }
  }, { threshold: 0.35 });
  observer.observe(endgame);
}
