export function initializePreferences() {
  const root=document.documentElement;
  const toggle=document.querySelector('#theme');
  const system=matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try {preference=localStorage.getItem('portfolio-theme');}catch{}
  if(!['light','dark'].includes(preference))preference=null;
  function apply(value){root.dataset.theme=value;toggle.setAttribute('aria-pressed',String(value==='dark'));toggle.setAttribute('aria-label',`Switch to ${value==='dark'?'light':'dark'} mode`);}
  apply(preference||(system.matches?'dark':'light'));
  toggle.hidden=false;
  toggle.addEventListener('click',()=>{preference=root.dataset.theme==='dark'?'light':'dark';apply(preference);try{localStorage.setItem('portfolio-theme',preference);}catch{}});
  system.addEventListener('change',event=>{if(!preference)apply(event.matches?'dark':'light');});
}
