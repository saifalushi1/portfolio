import { piece, escapeHTML as e } from './pieces.mjs';
import { chapters, moves } from '../src/game/line.js';

function chapter(id, number, label, body) {
  return `<article id="${id}" class="chapter" data-chapter="${id}"><div class="annotation-label"><span>${String(number).padStart(2,'0')} / ${label}</span><span aria-hidden="true">${number===0?'♟':'↗'}</span></div>${body}</article>`;
}

export function renderPanels(data, projects) {
  const m = data.main;
  const opening = chapter('opening',0,'Before the first move',`<p class="opening-mark" aria-hidden="true">${piece('knight')}</p><h1>A portfolio.<br><em>Played out.</em></h1><p class="standfirst">I’m ${e(m.name)}.<br>${e(m.occupation)}. ${e(m.address.city)}.</p><p>Welcome to my side of the board. Eight moves through the things I build, the tools I use, and how I got here.</p><div class="invitation"><span class="notation">e4</span><p>Play the highlighted pawn.<br>See where it takes you.</p></div><a href="#player" class="inline-action" data-go="1">Make the first move <span aria-hidden="true">↗</span></a><p class="fine-print">A guided Ruy Lopez. No chess knowledge needed. Jump to any move, anytime.</p>`);
  const profile = chapter('player',1,'The player',`<h2>Curiosity is my<br><em>opening move.</em></h2><div class="profile"><img src="profile.jpg" width="56" height="56" alt="${e(m.name)}" loading="lazy"><div><h3>${e(m.name)}</h3><p>${e(m.occupation)}<br>${e(m.address.city)}, ${e(m.address.state)}</p></div></div><p class="pullquote">“I love headaches…<br>I mean, building cool software.”</p><p>${e(m.bio)}</p><a class="inline-action" href="resume.pdf">Read my résumé <span aria-hidden="true">↗</span></a>`);
  // Project data remains separate from the board route. Never invent live-demo links.
  const projectPanels = projects.map((p,i)=>chapter(p.slug,i+2,'Selected game',`<div class="project-seal ${e(p.slug)}" aria-hidden="true"><span>${piece(p.piece)}</span><small>${e(p.label)}</small><b>${String(i+1).padStart(2,'0')}</b></div><p class="overline">${e(p.type)}</p><h2>${e(p.title)}</h2><p class="project-description">${e(p.description)}</p><h3 class="small-heading">The pieces in play</h3><ul class="tech-list">${p.tags.map(t=>`<li>${e(t)}</li>`).join('')}</ul><a class="inline-action" href="${e(p.repo)}">Explore the source <span aria-hidden="true">↗</span></a>`)).join('');
  const groups = [
    ['knight','Languages',['TypeScript','JavaScript','Python','Java']],
    ['bishop','Interfaces',['React','Angular','RxJS']],
    ['queen','Server-side',['Node.js','Express','Django']],
    ['rook','Data & infrastructure',['MongoDB','kafka','AWS','SQL','Postgres']],
    ['pawn','Testing',['Mocha','Chai','Sinon','Jest']],
  ];
  const known = new Set(groups.flatMap(g=>g[2]));
  const extra = data.resume.skills.filter(s=>!known.has(s.name)).map(s=>s.name);
  if(extra.length) groups.push(['king','More tools',extra]);
  const skills = chapter('toolkit',6,'The toolkit',`<h2>Know your<br><em>pieces.</em></h2><p>Different tools. Different strengths. The right piece for the problem.</p><div class="toolkit">${groups.map(([p,label,names])=>`<section class="tool-group">${piece(p)}<div><h3>${e(label)}</h3><p>${names.filter(name=>data.resume.skills.some(s=>s.name===name)).map(e).join(' · ')}</p></div></section>`).join('')}</div><p class="fine-print">Pieces represent categories, not proficiency ratings.</p>`);
  const career = chapter('experience',7,'The move list',`<h2>Every move<br><em>teaches something.</em></h2><p>From connecting with people to connecting systems.</p><ol class="career">${data.resume.work.map((w,i)=>`<li><span class="career-number">${i+1}.</span><div><p class="overline">${e(w.years)}</p><h3>${e(w.company)}</h3><p class="career-role">${e(w.title)}</p><details><summary>Read this move <span aria-hidden="true">+</span></summary><p>${e(w.description)}</p></details></div></li>`).join('')}${data.resume.education.map((edu,i)=>`<li><span class="career-number">${data.resume.work.length+i+1}.</span><div><p class="overline">${e(edu.graduated||'Date not provided')}</p><h3>${e(edu.school)}</h3><p class="career-role">${e(edu.degree)}</p>${edu.description?`<p>${e(edu.description)}</p>`:''}</div></li>`).join('')}</ol><a class="inline-action" href="resume.pdf">Download résumé <span aria-hidden="true">↓</span></a>`);
  const contact = chapter('contact',8,'An open position',`<div class="contact-piece" aria-hidden="true">${piece('king')}${piece('king')}</div><h2>Your move.</h2><p class="standfirst">Good things start<br>with a conversation.</p><p>${e(m.contactmessage)} Have something in mind? Let’s figure out the next move together.</p><a class="inline-action" href="mailto:${e(m.email)}">Let’s build something <span aria-hidden="true">↗</span></a><a class="email" href="mailto:${e(m.email)}">${e(m.email)}</a><div class="contact-links">${m.social.map(s=>`<a href="${e(s.url)}">${s.name==='github'?'GitHub':'LinkedIn'} <span aria-hidden="true">↗</span></a>`).join('')}</div><p class="fine-print">No checkmate here. Just a good place to start.</p>`);
  return opening+profile+projectPanels+skills+career+contact;
}

export function renderScoresheet() {
  return `<a class="score-start" href="#opening" data-go="0"><span>↺</span><span>The starting position</span></a><ol class="score-list">${chapters.slice(1).map((c,i)=>`<li><a href="#${c.id}" class="score-move" data-go="${i+1}"><span class="move-no">${i+1}.</span><span class="move-pair"><span>${moves[i*2].san}</span><span>${moves[i*2+1].san}</span></span><span class="score-caption">${e(c.label)}</span></a></li>`).join('')}</ol>`;
}
