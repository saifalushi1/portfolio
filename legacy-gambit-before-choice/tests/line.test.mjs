import test from 'node:test';
import assert from 'node:assert/strict';
import { initialPosition, applyMove, positions, coordinates, chapters, moves } from '../src/game/line.js';

function placement(position) {
  const letters={pawn:'p',rook:'r',knight:'n',bishop:'b',queen:'q',king:'k'};
  return Array.from({length:8},(_,y)=>{
    let row='',empty=0;
    for(const file of 'abcdefgh'){
      const p=position.find(p=>p.square===`${file}${8-y}`);
      if(!p){empty++;continue;}
      if(empty){row+=empty;empty=0;}
      row+=p.color==='white'?letters[p.type].toUpperCase():letters[p.type];
    }
    if(empty)row+=empty;
    return row;
  }).join('/');
}

test('the annotated opening reaches its independently verified Ruy Lopez position',()=>{
  assert.equal(placement(positions.at(-1)),'r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1');
  assert.equal(positions.length,17);
  for(const position of positions){
    assert.equal(position.length,32);
    assert.equal(new Set(position.map(p=>p.square)).size,32);
    assert.equal(new Set(position.map(p=>p.id)).size,32);
  }
});

test('castling moves the correct rook without mutating earlier positions',()=>{
  assert.equal(positions[9].find(p=>p.id==='white-king-4').square,'g1');
  assert.equal(positions[9].find(p=>p.id==='white-rook-7').square,'f1');
  assert.equal(positions[8].find(p=>p.id==='white-king-4').square,'e1');
  assert.equal(positions[16].find(p=>p.id==='black-king-4').square,'g8');
  assert.equal(positions[16].find(p=>p.id==='black-rook-7').square,'f8');
  const start=initialPosition();const snapshot=JSON.stringify(start);applyMove(start,moves[0]);assert.equal(JSON.stringify(start),snapshot);
});

test('flipping maps every square to the opposite visual coordinate',()=>{
  for(const file of 'abcdefgh')for(let rank=1;rank<=8;rank++){
    const normal=coordinates(`${file}${rank}`),flipped=coordinates(`${file}${rank}`,true);
    assert.equal(normal[0]+flipped[0],7);assert.equal(normal[1]+flipped[1],7);
  }
});

test('every chapter has a unique route and a full move pair',()=>{
  assert.equal(chapters.length,9);assert.equal(moves.length,(chapters.length-1)*2);
  assert.equal(new Set(chapters.map(c=>c.id)).size,chapters.length);
});
