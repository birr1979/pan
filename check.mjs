// Checks every internal link, image and anchor in docs/. Run after build: `node check.mjs`
import fs from 'node:fs';import path from 'node:path';
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
const bad=new Set();let n=0;const used=new Set();
for(const f of walk('docs').filter(f=>f.endsWith('index.html'))){
  const h=fs.readFileSync(f,'utf8');
  if(/\{\{|undefined/.test(h))bad.add(f+' has an unfilled value');
  for(const[,u]of h.matchAll(/(?:href|src)="([^"]*)"/g)){
    if(/^(https?:|mailto:|tel:)/.test(u))continue;n++;
    const[p,id]=u.replace(/&amp;/g,'&').split('#'),q=p.split('?')[0];
    let t=q?path.join(path.dirname(f),decodeURIComponent(q)):f;if(q.endsWith('/')||q==='')t=q?path.join(t,'index.html'):f;
    if(!fs.existsSync(t))bad.add(`${f} -> ${u}`);else{used.add(t);if(id&&!fs.readFileSync(t,'utf8').includes(`id="${id}"`))bad.add(`${f} -> missing #${id}`)}
  }}
console.log(n+' internal links checked,',bad.size,'broken');for(const b of bad)console.log(' ',b);
for(const f of walk('docs/wp-content'))if(!used.has(f))console.log('  unused file',f);
process.exit(bad.size?1:0);
