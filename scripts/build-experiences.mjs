import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {renderPage} from '../templates/layout.mjs';
import {renderClassic} from '../templates/classic/page.mjs';
import {renderWelcome} from '../templates/welcome.mjs';
const data=JSON.parse(await readFile('content/resumeData.json','utf8'));
const projects=JSON.parse(await readFile('content/projects.json','utf8'));
for(const directory of ['dist','dist/play','dist/classic','dist/styles','dist/ui'])await mkdir(directory,{recursive:true});
for(const base of ['dist','dist/play','dist/classic']){
  for(const asset of ['display.woff','profile.jpg','resume.pdf'])await cp(`public/${asset}`,`${base}/${asset}`);
  await writeFile(`${base}/favicon.svg`,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#203e34"/><path d="M22 9l8 5c10 0 17 8 17 19v14H23c-1-11 13-15 11-21l-11 8-11-5 8-12zM20 49h29v6H20z" fill="#f5f2e9"/></svg>');
}
// Three independent entry points. Neither mode loads until selected.
for(const directory of ['game','ui','styles'])await cp(`src/${directory}`,`dist/play/${directory}`,{recursive:true});
await cp('src/app.js','dist/play/app.js');
await writeFile('dist/play/index.html',renderPage(data,projects));
await writeFile('dist/classic/index.html',renderClassic(data,projects));
for(const file of ['main.js','styles.css'])await cp(`src/classic/${file}`,`dist/classic/${file}`);
await writeFile('dist/index.html',renderWelcome(data));
await cp('src/styles/tokens.css','dist/styles/tokens.css');
await cp('src/ui/preferences.js','dist/ui/preferences.js');
for(const file of ['welcome.js','welcome.css'])await cp(`src/${file}`,`dist/${file}`);
const names=['index.html','welcome.js','welcome.css','styles/tokens.css','ui/preferences.js','play/index.html','play/app.js','play/game/line.js','play/game/board.js','classic/index.html','classic/main.js','classic/styles.css'];
const sizes=await Promise.all(names.map(async file=>{const body=await readFile(`dist/${file}`);return {file,bytes:body.length,gzip:gzipSync(body).length};}));
await writeFile('bundle-sizes.json',JSON.stringify(sizes,null,2));console.table(sizes);
