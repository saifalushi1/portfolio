import { coordinates } from './line.js';

// Stable piece elements are animated between snapshots; the grid never reflows.
export class ChessBoard {
  constructor(grid, onMove) {
    this.grid = grid;
    this.table = grid.closest('.board-table');
    this.squares = [...grid.querySelectorAll('.square')];
    this.pieces = new Map([...this.table.querySelectorAll('[data-piece]')].map(el=>[el.dataset.piece,el]));
    this.flipped = false;
    this.onMove = onMove;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.selected = false;
    this.squares.forEach(button=>button.disabled=false);
    grid.addEventListener('click',event=>{
      const cell = event.target.closest('[data-square]');
      if (!cell || this.busy || !this.expected) return;
      this.focusSquare(cell.dataset.square);
      if (cell.dataset.square===this.expected.from) { this.selected=!this.selected; this.highlight(); }
      else if (cell.dataset.square===this.expected.to) { this.selected=false; this.onMove(); }
      else this.announce(`Follow the guided line: select ${this.expected.from}, then ${this.expected.to}. You can also use the Play button.`);
    });
    grid.addEventListener('keydown',event=>{
      const index = this.squares.indexOf(document.activeElement);
      if(index<0) return;
      const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8};
      if(event.key in offsets){event.preventDefault();event.stopPropagation();const x=index%8;let next=index+offsets[event.key];if(event.key==='ArrowLeft'&&x===0||event.key==='ArrowRight'&&x===7)next=index;next=Math.max(0,Math.min(63,next));this.focusSquare(this.squares[next].dataset.square);}
      if(event.key==='Escape'){this.selected=false;this.highlight();}
    });
    this.motion.addEventListener('change',()=>{if(this.motion.matches)this.cancelAnimations();});
  }

  announce(text) { document.querySelector('#status').textContent=text; }
  focusSquare(square) {
    this.squares.forEach(cell=>cell.tabIndex=cell.dataset.square===square?0:-1);
    this.squares.find(cell=>cell.dataset.square===square)?.focus({preventScroll:true});
  }
  cancelAnimations() {
    for(const el of this.pieces.values())el.getAnimations().forEach(animation=>animation.cancel());
  }
  setExpected(move) { this.expected=move;this.selected=false;this.highlight(); }
  setBusy(value) { this.busy=value;this.table.classList.toggle('busy',value); }
  highlight() {
    for(const cell of this.squares){
      const isSource=cell.dataset.square===this.expected?.from;
      const isDestination=cell.dataset.square===this.expected?.to;
      cell.classList.toggle('source',isSource);
      cell.classList.toggle('suggested',isDestination);
      cell.classList.toggle('selected',isSource&&this.selected);
      cell.setAttribute('aria-selected',String(isSource&&this.selected));
      cell.setAttribute('aria-disabled',String(!isSource&&!isDestination));
    }
    this.table.classList.toggle('board-finished',!this.expected);
  }

  async show(position, move, animate=false) {
    this.position=position;
    const work=[];
    for(const p of position){
      const el=this.pieces.get(p.id);
      const [x,y]=coordinates(p.square,this.flipped);
      const oldX=Number(el.style.getPropertyValue('--x')),oldY=Number(el.style.getPropertyValue('--y'));
      el.style.setProperty('--x',x);el.style.setProperty('--y',y);
      if(animate&&!this.motion.matches&&(x!==oldX||y!==oldY)){
        const start=`translate(${oldX*100}%,${oldY*100}%)`,end=`translate(${x*100}%,${y*100}%)`;
        const frames=p.type==='knight'?[{transform:start},{transform:`translate(${oldX*100}%,${y*100}%)`,offset:.58},{transform:end}]:[{transform:start},{transform:end}];
        el.classList.add('moving');
        const animation=el.animate(frames,{duration:p.type==='knight'?480:380,easing:'cubic-bezier(.25,.7,.25,1)'});
        work.push(animation.finished.catch(()=>{}).finally(()=>el.classList.remove('moving')));
      }
    }
    this.squares.forEach((cell,i)=>{
      const x=this.flipped?7-i%8:i%8,y=this.flipped?Math.floor(i/8)+1:8-Math.floor(i/8);
      const square=`${'abcdefgh'[x]}${y}`;
      cell.dataset.square=square;
      const p=position.find(piece=>piece.square===square);
      cell.setAttribute('aria-label',`${square}${p?`, ${p.color} ${p.type}`:', empty'}${square===this.expected?.from?', suggested piece':''}${square===this.expected?.to?', suggested destination':''}`);
      cell.classList.toggle('last',Boolean(move&&(move.from===square||move.to===square)));
    });
    this.table.querySelectorAll('.coordinate-rank').forEach((el,i)=>el.textContent=this.flipped?i+1:8-i);
    this.table.querySelectorAll('.coordinate-file').forEach((el,i)=>el.textContent='abcdefgh'[this.flipped?7-i:i]);
    this.highlight();
    await Promise.all(work);
  }

  flip() {
    this.flipped=!this.flipped;
    this.cancelAnimations();
    return this.show(this.position,null,false);
  }
}
