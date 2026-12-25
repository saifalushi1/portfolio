import { chapters, moves, positions } from './game/line.js';
import { ChessBoard } from './game/board.js';
import { initializePreferences } from './ui/preferences.js';

initializePreferences();
const root=document.documentElement;
const panels=[...document.querySelectorAll('[data-chapter]')];
const next=document.querySelector('#next'),previous=document.querySelector('#previous');
const reader=document.querySelector('#reader'),flip=document.querySelector('#flip');
const hint=document.querySelector('#board-hint'),status=document.querySelector('#status');
let stop=0,reading=false,request=0,busy=false;
const portrait=matchMedia('(max-width: 720px)');
const boardTab=document.querySelector('#show-board'),notesTab=document.querySelector('#show-notes');
function setView(view) {
  root.dataset.view=view;
  boardTab.setAttribute('aria-pressed',String(view==='board'));
  notesTab.setAttribute('aria-pressed',String(view==='commentary'));
}
const board=new ChessBoard(document.querySelector('#board'),()=>navigate(stop+1,true));
root.classList.add('enhanced');
document.querySelector('#game-controls').hidden=false;
reader.hidden=false;flip.hidden=false;
document.querySelector('.mobile-tabs').hidden=false;
document.querySelector('#continue').hidden=false;
boardTab.addEventListener('click',()=>setView('board'));
notesTab.addEventListener('click',()=>setView('commentary'));
setView('board');

function renderCommentary() {
  const chapter=chapters[stop];
  panels.forEach((panel,index)=>{
    const becomingVisible=panel.hidden&&(reading||index===stop);
    panel.hidden=!reading&&index!==stop;
    if(becomingVisible&&!reading){panel.classList.remove('chapter-enter');void panel.offsetWidth;panel.classList.add('chapter-enter');}
  });
  document.querySelectorAll('[data-go]').forEach(link=>{
    if(Number(link.dataset.go)===stop)link.setAttribute('aria-current','step');
    else link.removeAttribute('aria-current');
  });
  document.querySelector('#chapter-counter').textContent=reading?'ALL MOVES':`${String(stop).padStart(2,'0')} / 08`;
  document.querySelector('#move-note').textContent=chapter.note;
  document.querySelector('#chapter-scroll').scrollTop=0;
  next.disabled=busy||stop===chapters.length-1;
  previous.disabled=busy||stop===0;
  document.querySelector('#continue').disabled=busy||stop===8;
  document.querySelector('#continue').textContent=stop===8?'An open invitation':`Play ${moves[stop*2].san} →`;
  document.querySelector('#next-label').textContent=stop===chapters.length-1?'The next move is yours':`Play ${moves[stop*2].san}`;
  document.querySelector('#turn-caption').textContent=busy?'The opening is unfolding…':stop===chapters.length-1?'An open position. Your move.':'White to move';
  hint.textContent=busy?'One move at a time.':stop===chapters.length-1?'The tour ends here. The conversation doesn’t.':`Select ${moves[stop*2].from}, then ${moves[stop*2].to} — or use Play ${moves[stop*2].san}.`;
}

async function navigate(index,animate=false,writeHash=true) {
  if(index<0||index>=chapters.length)return;
  const token=++request;
  board.cancelAnimations();
  const from=stop;
  stop=index;
  busy=animate&&index===from+1;
  board.setBusy(busy);
  board.setExpected(moves[stop*2]);
  renderCommentary();
  if(writeHash)history.replaceState(null,'',`#${chapters[stop].id}`);
  if(busy){
    // Animate the visitor's move and the opening's reply. No timers or scroll loop.
    await board.show(positions[index*2-1],moves[index*2-2],true);
    if(token!==request)return;
    await board.show(positions[index*2],moves[index*2-1],true);
    if(token!==request)return;
  }else await board.show(positions[index*2],moves[index*2-1],false);
  if(token!==request)return;
  busy=false;board.setBusy(false);renderCommentary();
  if(animate&&portrait.matches){setView('commentary');window.scrollTo({top:0,behavior:'instant'});}
  status.textContent=`${stop===0?'Starting position':`Move ${stop}: ${moves[stop*2-2].san}, ${moves[stop*2-1].san}`}. ${chapters[stop].label}. ${stop<8?`Next: ${moves[stop*2].san}.`:'The next move is yours.'}`;
}

next.addEventListener('click',()=>{if(!busy)navigate(stop+1,true);});
document.querySelector('#continue').addEventListener('click',()=>{if(!busy){if(portrait.matches){setView('board');window.scrollTo({top:0,behavior:'instant'});}navigate(stop+1,true);}});
previous.addEventListener('click',()=>navigate(stop-1));
document.querySelector('#restart').addEventListener('click',()=>navigate(0));
document.querySelectorAll('[data-go]').forEach(link=>link.addEventListener('click',event=>{
  event.preventDefault();
  const index=Number(link.dataset.go);
  if(reading){reading=false;root.classList.remove('reading');reader.setAttribute('aria-pressed','false');reader.innerHTML='Read all <span aria-hidden="true">↗</span>';}
  navigate(index,false);
  if(portrait.matches)setView(index===0?'board':'commentary');
  if(link.closest('.chapter'))document.querySelector('#annotation').focus({preventScroll:true});
}));
flip.addEventListener('click',()=>{
  if(busy)return;
  board.flip();
  flip.setAttribute('aria-pressed',String(board.flipped));
  flip.setAttribute('aria-label',`Flip board to ${board.flipped?'white':'black'}’s perspective`);
  status.textContent=`Board flipped. ${board.flipped?'Black':'White'} at the bottom.`;
});
reader.addEventListener('click',()=>{
  reading=!reading;
  ++request;busy=false;board.setBusy(false);board.cancelAnimations();board.show(positions[stop*2],moves[stop*2-1],false);
  root.classList.toggle('reading',reading);
  reader.setAttribute('aria-pressed',String(reading));
  reader.innerHTML=reading?'Return to board <span aria-hidden="true">↶</span>':'Read all <span aria-hidden="true">↗</span>';
  renderCommentary();
  document.querySelector('#annotation').focus({preventScroll:true});
  if(reading)window.scrollTo({top:0,behavior:'instant'});
  status.textContent=reading?'All portfolio entries are now visible.':'Returned to the chessboard.';
});
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||reading||event.target.closest('#board,summary,input,textarea,select'))return;
  if(event.key==='ArrowRight'&&!busy){event.preventDefault();navigate(stop+1,true);}
  if(event.key==='ArrowLeft'&&!busy){event.preventDefault();navigate(stop-1);}
});
window.addEventListener('hashchange',()=>{const index=chapters.findIndex(c=>`#${c.id}`===location.hash);if(index>=0)navigate(index,false,false);});
const initial=chapters.findIndex(chapter=>`#${chapter.id}`===location.hash);
navigate(initial>=0?initial:0,false,false);
if(initial>0&&portrait.matches)setView('commentary');
