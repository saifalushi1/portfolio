// One legal Ruy Lopez line, not a free-play engine. Each full move opens a chapter.
// Add content in templates/panels.mjs; add its chapter and legal move pair here.
export const chapters = [
  { id: 'opening', label: 'The first move', title: 'The Portfolio Gambit', note: 'A good opening leaves room for curiosity.' },
  { id: 'player', label: 'Meet the player', title: 'A curious opening', note: '1. e4 e5 · Start in the center. Stay curious.' },
  { id: 'house-rules', label: 'House Rules', title: 'Bring everyone to the table', note: '2. Nf3 Nc6 · Develop the pieces. Connect the players.' },
  { id: 'hollow-elm', label: 'Hollow Elm', title: 'Into unfamiliar territory', note: '3. Bb5 a6 · A little pressure changes everything.' },
  { id: 'cue-us-in', label: 'Cue Us In', title: 'Better with two', note: '4. Ba4 Nf6 · Sometimes the right move is staying connected.' },
  { id: 'mack', label: 'Mack', title: 'Keep the conversation moving', note: '5. O-O Be7 · Find a little room to build.' },
  { id: 'toolkit', label: 'The toolkit', title: 'Every piece has a purpose', note: '6. Re1 b5 · Put the right piece on the right square.' },
  { id: 'experience', label: 'The move list', title: 'Experience changes the game', note: '7. Bb3 d6 · Every move leaves you with something to learn.' },
  { id: 'contact', label: 'Your next move', title: 'The game is just getting started', note: '8. c3 O-O · A sound position. An open invitation.' },
];

export const moves = [
  { san:'e4', from:'e2', to:'e4' }, { san:'e5', from:'e7', to:'e5' },
  { san:'Nf3', from:'g1', to:'f3' }, { san:'Nc6', from:'b8', to:'c6' },
  { san:'Bb5', from:'f1', to:'b5' }, { san:'a6', from:'a7', to:'a6' },
  { san:'Ba4', from:'b5', to:'a4' }, { san:'Nf6', from:'g8', to:'f6' },
  { san:'O-O', from:'e1', to:'g1', rook:['h1','f1'] }, { san:'Be7', from:'f8', to:'e7' },
  { san:'Re1', from:'f1', to:'e1' }, { san:'b5', from:'b7', to:'b5' },
  { san:'Bb3', from:'a4', to:'b3' }, { san:'d6', from:'d7', to:'d6' },
  { san:'c3', from:'c2', to:'c3' }, { san:'O-O', from:'e8', to:'g8', rook:['h8','f8'] },
];

export function initialPosition() {
  const back = ['rook','knight','bishop','queen','king','bishop','knight','rook'];
  return ['white','black'].flatMap(color => {
    const rank = color === 'white' ? 1 : 8;
    return back.map((type,i)=>({ id:`${color}-${type}-${i}`, color, type, square:`${'abcdefgh'[i]}${rank}` }))
      .concat(Array.from({length:8},(_,i)=>({id:`${color}-pawn-${i}`,color,type:'pawn',square:`${'abcdefgh'[i]}${color==='white'?2:7}`})));
  });
}

export function applyMove(position, move) {
  const next = position.filter(p=>p.square!==move.to).map(p=>({...p}));
  const mover = next.find(p=>p.square===move.from);
  if (!mover) throw new Error(`No piece on ${move.from}`);
  mover.square = move.to;
  if (move.rook) {
    const rook = next.find(p=>p.square===move.rook[0]);
    if (!rook || rook.type !== 'rook') throw new Error('Invalid castling rook');
    rook.square = move.rook[1];
  }
  return next;
}

export const positions = moves.reduce((all,move)=>[...all,applyMove(all.at(-1),move)],[initialPosition()]);
export function coordinates(square, flipped = false) {
  const x = 'abcdefgh'.indexOf(square[0]);
  const y = 8 - Number(square[1]);
  return flipped ? [7-x,7-y] : [x,y];
}
