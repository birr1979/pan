// Builds the static site from content/ + src/ + static/ into docs/. No dependencies: `node build.mjs`
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const J=f=>JSON.parse(fs.readFileSync(f,'utf8')),OUT='docs';
const site=J('content/site.json'),team=J('content/team.json'),galleries=J('content/galleries.json'),projects=J('content/bitec-projects.json'),redirects=J('content/redirects.json'),events=J('content/events.json').sort((a,b)=>b.date.localeCompare(a.date));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const read=f=>{const t=fs.readFileSync(f,'utf8'),m=t.match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/);if(!m)throw Error('Bad header in '+f);return{...JSON.parse(m[1]),body:m[2]}};
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});
const text=h=>h.replace(/<[^>]+>/g,' ').replace(/\{\{[^}]+\}\}/g,' ').replace(/&amp;/g,'&').replace(/&[a-z#0-9]+;/g,' ').replace(/\s+/g,' ').trim();

const posts=walk('content/posts').map(f=>({slug:path.basename(f,'.html'),...read(f)})).sort((a,b)=>b.date.localeCompare(a.date));
for(const p of posts){p.url=`/${p.slug}/`;p.image||=p.body.match(/<img src="([^"]+)"/)?.[1]||''}

// The gear from the PAN logo
const gear=(()=>{const n=16,p=[];for(let i=0;i<n;i++)for(const[a,r]of[[-.27,82],[-.17,98],[.17,98],[.27,82]]){const t=(i+a)*2*Math.PI/n;p.push((100+r*Math.cos(t)).toFixed(1)+' '+(100+r*Math.sin(t)).toFixed(1))}
return`<svg class="gear" viewBox="0 0 200 200" aria-hidden="true"><path fill-rule="evenodd" d="M${p.join('L')}ZM100 36a64 64 0 1 0 0 128a64 64 0 1 0 0-128Z"/></svg>`})();

const portal=site.memberPortal,plan=n=>site.payLinks?.[n]||`${portal}/checkout/?plan=${n}`;
const card=(p,h='h2')=>`<article>${p.image?`<a href="${p.url}" tabindex="-1" aria-hidden="true"><img src="${thumb(p.image)}" alt="" loading="lazy"></a>`:`<div class="noimg">${gear}</div>`}<${h}><a href="${p.url}">${esc(p.title)}</a></${h}><time datetime="${p.date}">${date(p.date)}</time><p>${esc(p.excerpt)}</p></article>`;
const news=(l,h)=>`<div class="news">${l.map(p=>card(p,h)).join('\n')}</div>`;
const initials=n=>n.replace(/[,(].*/,'').split(' ').slice(0,2).map(w=>w[0]).join('');
const face=(t,e='')=>t.image?`<img class="face" src="${t.image}" alt="${esc(t.name)}" ${e}>`:`<div class="face" aria-hidden="true">${initials(t.name)}</div>`;
const people=l=>`<ul class="team">${l.map(t=>`<li>${face(t,'loading="lazy"')}<h2><a href="/team/${t.slug}/">${esc(t.name)}</a></h2><p><strong>${esc(t.roles.join(', '))}</strong></p><p>${esc(t.study)}</p></li>`).join('\n')}</ul>`;
const thumb=u=>u&&fs.existsSync('static/thumbs'+u)?'/thumbs'+u:u;
const shots=g=>`<div class="shots${g.images.length<4?' one':''}">${g.images.map((u,i)=>`<a href="${u}"><img src="${thumb(u)}" alt="${esc(g.title)}, photo ${i+1}" loading="lazy"></a>`).join('')}</div>`;
const comments=p=>p.comments.length?`<section class="comments"><h2>${p.comments.length===1?'1 comment':p.comments.length+' comments'}</h2><ul>${p.comments.map(c=>`<li><strong>${esc(c.name)}</strong><time datetime="${c.date}">${date(c.date)}</time><br>${esc(c.text)}</li>`).join('')}</ul></section>`:'';
const themes=[['blue','PAN Blue','#0072b5','#0a93dc'],['heritage','Heritage','#078930','#fcdd09'],['night','Night','#0b1622','#38bdf8'],['royal','Royal','#4c1d95','#f5b301'],['auto','Auto (follows your device)','#0072b5','#0b1622']];
const ics=e=>{const d=e.date.replace(/-/g,''),t=e.time?e.time.replace(':','')+'00':'';const end=t?'':new Date(Date.parse(e.date+'T12:00:00Z')+864e5).toISOString().slice(0,10).replace(/-/g,'');
 const x=v=>String(v||'').replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n');
 return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Poly Alumni Network//Events//EN','BEGIN:VEVENT',`UID:${e.slug}@polyalumninetwork.com`,`DTSTAMP:${d}T000000Z`,
  t?`DTSTART:${d}T${t}`:`DTSTART;VALUE=DATE:${d}`,...(t?[]:[`DTEND;VALUE=DATE:${end}`]),`SUMMARY:${x(e.title)}`,...(e.place?[`LOCATION:${x(e.place)}`]:[]),...(e.description?[`DESCRIPTION:${x(e.description)}`]:[]),'END:VEVENT','END:VCALENDAR'].join('\r\n')+'\r\n'};
const evDate=e=>`<div class="evdate"><b>${new Date(e.date+'T12:00:00Z').toLocaleDateString('en-US',{day:'numeric',timeZone:'UTC'})}</b>${new Date(e.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'})}</div>`;
const evCard=e=>`<article class="event" data-date="${e.date}${e.time?'T'+e.time:''}">${evDate(e)}<div><h3>${e.link?`<a href="${e.link}">${esc(e.title)}</a>`:esc(e.title)}</h3><p class="note">${e.time?esc(e.time)+' · ':''}${esc(e.place)}</p>${e.description?`<p>${esc(e.description)}</p>`:''}<p class="countdown" aria-live="off"></p><p class="actions"><a class="btn" href="/events/${e.slug}.ics" download>Add to calendar</a>${e.link?` <a class="btn ghost" href="${e.link}">Details</a>`:''}</p></div></article>`;
const vars={
 gear,portal,manage:site.manageSubscription,donate:site.donate,
 sparkles:()=>`<div class="sparkles" aria-hidden="true">${Array.from({length:16},(_,i)=>`<i style="left:${(i*37+11)%97}%;top:${(i*53+7)%91}%;--d:${(i%5)*.7}s;--s:${6+(i*7)%9}px"></i>`).join('')}</div>`,
 stats:()=>site.stats?.length?`<section class="band stats"><ul>${site.stats.map(x=>`<li><b>${esc(x.value)}</b>${esc(x.label)}</li>`).join('')}</ul></section>`:'',
 upcoming:()=>events.length?`<section class="band upcoming" data-upcoming hidden><h2>Coming up</h2><div class="events">${[...events].reverse().map(evCard).join('')}</div><p><a href="/program-events/">All events</a></p></section>`:'',
 events:()=>`<h2>Coming up</h2><div class="events" data-upcoming-list>${[...events].reverse().map(evCard).join('')}</div><p class="none-upcoming" hidden>No upcoming event is announced right now. Check back soon, or follow PAN on Facebook.</p>
<h2>Past events</h2><ul class="rows past-events">${events.map(e=>`<li data-date="${e.date}"><b>${date(e.date)}</b><span>${e.link?`<a href="${e.link}">${esc(e.title)}</a>`:esc(e.title)}${e.place?`<br>${esc(e.place)}`:''}${e.report?` <a href="${e.report}">See how it went</a>`:''}</span></li>`).join('')}</ul>`,
 news:()=>news(posts),latest:()=>news(posts.slice(0,6),'h3'),team:()=>people(team),
 forum:()=>`<ul class="rows">${posts.map(p=>`<li><time datetime="${p.date}">${date(p.date)}</time><span><a href="${p.url}">${esc(p.title)}</a><br>${p.comments.length?p.comments.length+(p.comments.length>1?' comments':' comment'):'No comments yet'}</span></li>`).join('')}</ul>`,
 galleries:()=>galleries.map(g=>`<h2><a href="/gallery/${g.slug}/">${esc(g.title)}</a></h2>${shots(g)}`).join('\n'),
 projects:()=>`<div class="projects">${projects.map(p=>`<section>${p.image?`<img src="${p.image}" alt="" loading="lazy">`:''}<h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><p><a href="/bitec-contact/?project=${encodeURIComponent(p.title)}">Contact us for business partnership</a></p></section>`).join('\n')}</div>`,
 dues:()=>`<div class="scroll"><table class="dues"><thead><tr><th>Where you live</th><th>One-time registration</th><th>Monthly</th><th>Annual</th></tr></thead><tbody>${site.dues.map((d,i)=>`<tr data-r="${['na','sa','af'][i]}"><th scope="row">${esc(d.region)}</th><td data-l="One-time registration">$${d.fee}</td><td data-l="Monthly">$${d.month} <a href="${plan(d.mplan)}">Pay monthly</a></td><td data-l="Annual">$${d.year} <a href="${plan(d.yplan)}">Pay yearly</a></td></tr>`).join('')}</tbody></table></div>`,
 plan:i=>{const d=site.dues[i];return`<p>${esc(d.region)}: $${d.fee} one-time registration, then $${d.month} a month or $${d.year} a year.</p><p class="actions"><a class="btn" href="${plan(d.mplan)}">Monthly subscription</a> <a class="btn" href="${plan(d.yplan)}">Annual subscription</a></p>`}};
const fill=h=>h.replace(/\{\{(\w+)(?::(\w+))?\}\}/g,(m,k,a)=>{if(!(k in vars))throw Error('Unknown placeholder '+m);return typeof vars[k]==='function'?vars[k](a):vars[k]});

const search='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
const lines='<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
const link=([t,u],here)=>`<a href="${u}"${u===here?' aria-current="page"':''}>${esc(t)}</a>`;
const layout=(p,url)=>`<!DOCTYPE html>
<html lang="en" data-root="/">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.home?'Poly Alumni Network – Bahir Dar University graduates':esc(p.title)+' – Poly Alumni Network'}</title>
<meta name="description" content="${esc((p.description||p.excerpt||text(p.body)).slice(0,160))}">
${p.noindex?'<meta name="robots" content="noindex">':`<link rel="canonical" href="${site.url+url}">`}
<meta property="og:title" content="${esc(p.title)}"><meta property="og:site_name" content="${site.name}"><meta property="og:image" content="${site.url}/wp-content/uploads/2022/09/PAN-AA-1.jpeg">
<link rel="icon" href="/wp-content/uploads/2024/07/cropped-PAN-Identitiy.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Noto+Sans+Ethiopic:wght@400;700&display=swap">
<script>(function(){var t;try{t=localStorage.getItem("pan-theme")}catch(e){}t=t||"${site.theme||"blue"}";document.documentElement.dataset.mode=t;document.documentElement.dataset.theme=t=="auto"?(matchMedia("(prefers-color-scheme: dark)").matches?"night":"blue"):t})()</script>
${site.formKey?`<meta name="pan-forms" content="${esc([].concat(site.formKey).join(','))}">`:''}
<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0072b5"><link rel="apple-touch-icon" href="/icons/icon-192.png">
<link rel="stylesheet" href="/style.css"><script src="/site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header><div class="bar">
<a class="logo" href="/" aria-label="Poly Alumni Network home"><span class="logo-mark"></span></a>
<nav aria-label="Main"><ul>${site.nav.map(([t,u,s])=>`<li><div class="top">${link([t,u],url)}<button class="more" aria-expanded="false" aria-label="More in ${esc(t)}"></button></div><ul>${s.map(x=>`<li>${link(x,url)}</li>`).join('')}</ul></li>`).join('')}</ul></nav>
<div class="tools"><a class="icon" href="/search/" aria-label="Search">${search}</a><div class="theme-pick"><button class="icon theme-btn" aria-expanded="false" aria-haspopup="true" aria-label="Colour theme"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.7-1.3-.7-2.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor"/><circle cx="10" cy="7" r="1.2" fill="currentColor"/><circle cx="15" cy="7" r="1.2" fill="currentColor"/></svg></button><div class="themes" role="menu" hidden>${themes.map(([k,t,a,b])=>`<button role="menuitemradio" data-theme="${k}"><i style="background:linear-gradient(135deg,${a} 50%,${b} 50%)"></i>${t}</button>`).join('')}</div></div><a class="btn ghost login" href="/admin/">Login</a><a class="btn give" href="/donate/">Donate</a><button class="icon menu" aria-expanded="false" aria-label="Menu">${lines}</button></div>
</div></header>
<main id="main">
${p.home?fill(p.body):`<div class="head">${gear}<h1>${esc(p.title)}</h1>${p.date?`<p><time style="color:inherit" datetime="${p.date}">${date(p.date)}</time>${p.author?' by '+esc(p.author):''}</p>`:''}</div>
<div class="band body">${p.wide?fill(p.body):`<div class="prose">${fill(p.body)}</div>`}</div>`}
</main>
<footer><div class="foot">
<div><strong>${site.name}</strong><p>${esc(site.motto)}</p><a href="tel:+1${site.phone.replace(/\D/g,'')}">${site.phone}</a><br><a href="mailto:${site.email}">${site.email}</a><br>${esc(site.address)}<br><a href="${site.facebook}">Facebook</a></div>
${site.footer.map(([t,l])=>`<div><h2>${esc(t)}</h2><ul>${l.map(x=>`<li>${link(x)}</li>`).join('')}</ul></div>`).join('')}
</div><p class="copy">© 2022–${new Date().getFullYear()} PAN Alumni Network, Poly Bahir Dar University</p></footer>
</body></html>`;

// Root-absolute links become relative, so the site works at a domain root and under /pan/ on GitHub Pages.
const rel=(h,url)=>{const up='../'.repeat(url.split('/').filter(Boolean).length)||'./';return h.replace(/((?:href|src|data-root)=")\/(?!\/)/g,'$1'+up)};
const write=(url,html)=>{const f=path.join(OUT,url,'index.html');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,rel(html,url))};
fs.rmSync(OUT,{recursive:true,force:true});fs.cpSync('static',OUT,{recursive:true,filter:f=>!f.endsWith('.DS_Store')});
for(const f of['style.css','site.js','admin.js'])fs.copyFileSync('src/'+f,`${OUT}/${f}`);
fs.writeFileSync(OUT+'/.nojekyll','');

fs.writeFileSync(OUT+'/manifest.webmanifest',JSON.stringify({name:site.name,short_name:'PAN',description:site.motto,start_url:'./',scope:'./',display:'standalone',background_color:'#ffffff',theme_color:'#0072b5',
 icons:[{src:'icons/icon-192.png',sizes:'192x192',type:'image/png'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png'}],
 shortcuts:[{name:'Donate',url:'donate/'},{name:'Membership dues',url:'checkout/'},{name:'News',url:'news-builder/'}]},null,1));

const pages=new Map();const add=(url,p)=>{if(pages.has(url))throw Error('Duplicate '+url);pages.set(url,p)};
for(const f of walk('content/pages')){const s=f.slice('content/pages/'.length,-5);add(s==='index'?'/':`/${s}/`,read(f))}
for(const p of posts)add(p.url,{...p,body:p.body+comments(p)+'<p><a href="/news-builder/">All news</a></p>'});
for(const t of team)add(`/team/${t.slug}/`,{title:t.name,description:`${t.name}, ${t.roles.join(', ')}, Poly Alumni Network`,wide:true,body:`<div class="person" data-slug="${t.slug}">${face(t)}<div><h2>${esc(t.roles.join(', '))}</h2>${t.study?`<p>${esc(t.study)}</p>`:''}<p><a href="mailto:${site.email}">${site.email}</a>${t.phone?`<br><a href="tel:${t.phone.replace(/[^+\d]/g,'')}">${t.phone}</a>`:''}${t.link?`<br><a href="${t.link}">${t.link.includes('linkedin')?'LinkedIn':'Facebook'}</a>`:''}</p><p><a href="/board-of-governors/">Board of Governors</a></p></div></div>`});
for(const g of galleries)add(`/gallery/${g.slug}/`,{title:g.title,wide:true,body:shots(g)+'<p><a href="/university-gallery/">Full gallery</a></p>'});
const list=(url,title,l)=>l.length&&add(url,{title,wide:true,noindex:true,body:news(l)});
const cats={uncategorized:'Uncategorized',arrangement:'Arrangement',blogroll:'Blogroll',championship:'Championship',markup:'Markup','media-2':'Media'};
for(const[s,t]of Object.entries(cats))list(`/category/${s}/`,t,posts.filter(p=>p.categories.includes(s)));
for(const[s,t]of Object.entries({bdu:'BDU',pan:'PAN','post-formats':'Post formats'}))list(`/tag/${s}/`,t,posts.filter(p=>p.tags.includes(s)));
for(const[s,t]of[['birr_1979','Birhanu Dagnew'],['pan2022','PAN2022']])list(`/author/${s}/`,`Posts by ${t}`,posts.filter(p=>p.author===t));
for(const m of new Set(posts.map(p=>p.date.slice(0,7))))list(`/${m.replace('-','/')}/`,new Date(m+'-15').toLocaleDateString('en-US',{month:'long',year:'numeric'}),posts.filter(p=>p.date.startsWith(m)));
const role={'executive-director':'Executive Director','education-and-training':'Education and training',secretary:'Secretary','research-and-development':'Research and development','strategic-planning':'Strategic planning','vice-president':'Vice President','executive-team-it-support':'IT Support','executive-member':'Executive Member',president:'President'};
for(const[s,t]of Object.entries(role))add(`/team_designation/${s}/`,{title:t,wide:true,noindex:true,body:people(team.filter(x=>x.roles.includes(t)))});

for(const[u,p]of pages)write(u,layout(p,u));
for(const[u,t]of Object.entries(redirects)){if(pages.has(u))throw Error('Redirect shadows page '+u);write(u,`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=__TO__"><link rel="canonical" href="${site.url+t}"></head><body><p>This page has moved. <a href="${t}">Continue</a></p></body></html>`.replace('__TO__','../'.repeat(u.split('/').filter(Boolean).length)+t.slice(1)))}
fs.mkdirSync(OUT+'/events',{recursive:true});for(const e of events)fs.writeFileSync(`${OUT}/events/${e.slug}.ics`,ics(e));
fs.writeFileSync(OUT+'/404.html',`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found – Poly Alumni Network</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;padding:24px;background:#0072b5;color:#fff;font:18px/1.5 Montserrat,system-ui,sans-serif}h1{font-size:40px;margin:0}a{color:#fff}</style></head><body><h1>Page not found</h1><p>That page isn’t here. <a id="h" href="/">Go to the PAN home page</a></p><script>if(location.hostname.endsWith('github.io'))document.getElementById('h').href='/'+location.pathname.split('/')[1]+'/'</script></body></html>`);
const pub=[...pages].filter(([,p])=>!p.noindex);
fs.writeFileSync(OUT+'/search.json',JSON.stringify(pub.map(([u,p])=>({u,t:p.title,x:text(p.body).slice(0,5000)}))));
fs.writeFileSync(OUT+'/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pub.map(([u])=>`<url><loc>${site.url+u}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(OUT+'/robots.txt',`User-agent: *\nDisallow: /alumni-materials/\nDisallow: /admin/\nSitemap: ${site.url}/sitemap.xml\n`);
// App version = fingerprint of the built site, so identical builds give identical files
{const h=crypto.createHash('sha256');for(const f of walk(OUT).filter(f=>/\.(html|css|js|json|webmanifest)$/.test(f)&&!f.endsWith('/sw.js')).sort())h.update(f+fs.readFileSync(f));
fs.writeFileSync(OUT+'/sw.js',fs.readFileSync('src/sw.js','utf8').replace('__BUILD__',h.digest('hex').slice(0,10)))}
console.log(`${pages.size} pages, ${Object.keys(redirects).length} redirects`);
