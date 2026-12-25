import {initializePreferences} from './ui/preferences.js';
initializePreferences();
const key='portfolio-experience';
const routes={classic:'classic/',play:'play/'};
const choosing=new URL(location.href).searchParams.has('choose');
let saved;
try {saved=localStorage.getItem(key);} catch {}
// Only explicit choices are stored. The switch link bypasses a remembered route.
if(!choosing&&Object.hasOwn(routes,saved))location.replace(new URL(routes[saved],location.href));
document.querySelector('#remember-control').hidden=false;
document.querySelectorAll('[data-experience]').forEach(link=>link.addEventListener('click',()=>{
  try {
    if(document.querySelector('#remember').checked)localStorage.setItem(key,link.dataset.experience);
    else localStorage.removeItem(key);
  }catch{/* Ordinary links still work when storage is unavailable. */}
}));
