// Admin dashboard: sign in, then manage board members, news, photos and site settings.
// Saves go to GitHub through its API; the "Build site" workflow then rebuilds the public site.
// admin.json holds the GitHub key, encrypted. Format 2 (several admins): {admins:[...],vault}.
// Each admin entry is locked with that admin's email + password and holds the shared site key k;
// k unlocks the vault, which holds the GitHub key. So any admin can add or remove admins, or replace
// an expired GitHub key, without knowing anyone else's password. Names (labels) are public; emails and passwords are not.
// The older single-admin format (written by `node admin-setup.mjs`) is upgraded at the first sign-in.
{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement.dataset.root,KEY='pan-admin';
const form=$('#admin-login'),msg=$('#admin-msg'),panel=$('#admin-panel'),members=$('#members-note');
const say=(t,bad)=>{msg.textContent=t;msg.className=bad?'bad':''};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const enc=t=>b64(new TextEncoder().encode(t)),dec=s=>new TextDecoder().decode(bytes(s.replace(/\n/g,'')));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const img=u=>/^https?:|^blob:/.test(u)?u:root+String(u).replace(/^\//,'');
const today=()=>new Date().toISOString().slice(0,10);
const slugify=(n,taken)=>{const b=n.toLowerCase().replace(/\(.*?\)|,.*$/g,'').normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'item';let s=b,i=2;while(taken.has(s))s=b+'-'+i++;return s};

async function unlock(email,password,c){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(email.trim().toLowerCase()+'\n'+password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bytes(c.salt),iterations:c.iterations},base,{name:'AES-GCM',length:256},false,['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(c.iv)},key,bytes(c.data))));
}
async function lock(email,password,payload){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=600000;
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(email.trim().toLowerCase()+'\n'+password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},base,{name:'AES-GCM',length:256},false,['encrypt']);
  const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload))));
  return{iterations,salt:b64(salt),iv:b64(iv),data:b64(data)};
}
const aes=(k,use)=>crypto.subtle.importKey('raw',bytes(k),'AES-GCM',false,[use]);
async function seal(k,obj){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv:b64(iv),data:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aes(k,'encrypt'),new TextEncoder().encode(JSON.stringify(obj)))))}}
async function open(k,v){return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv)},await aes(k,'decrypt'),bytes(v.data))))}
const newKey=()=>b64(crypto.getRandomValues(new Uint8Array(32))),newId=()=>[...crypto.getRandomValues(new Uint8Array(6))].map(x=>x.toString(16).padStart(2,'0')).join('');
const pack=f=>enc(JSON.stringify(f,null,1)+'\n');
// Tries every admin entry; returns the GitHub details plus who signed in.
async function signIn(email,password,c){
  if(!c.admins){const x=await unlock(email,password,c);return{x,old:true}}
  for(const a of c.admins){let k;try{k=(await unlock(email,password,a)).k}catch{continue}return{x:{...await open(k,c.vault),k,id:a.id,label:a.label}}}
  throw Error('no match');
}
const ADMIN='static/admin.json';
const strong=(a,b)=>{if(a!==b)throw Error('The two new passwords do not match.');if(a.length<14)throw Error('Use at least 14 characters. A short sentence you will remember works well.')};
const session=()=>{try{return JSON.parse(sessionStorage.getItem(KEY))}catch{return null}};

// GitHub
async function gh(p,opt={}){
  const s=session();
  const r=await fetch(`${s.api||'https://api.github.com'}/repos/${s.repo}/${p}`,{cache:'no-store',...opt,
    headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+s.token,...(opt.body?{'Content-Type':'application/json'}:{})}});
  if(r.ok)return r.status===204?{}:r.json();
  if(r.status===401)throw Error('GitHub no longer accepts the saved key. It may have expired: make a new one on GitHub and paste it under Settings, GitHub key.');
  if(r.status===403)throw Error('The saved GitHub key is not allowed to do this. Check it has Contents: Read and write.');
  if(r.status===404)throw Error('Not found on GitHub. Reload the page and try again.');
  if(r.status===409||r.status===422)throw Error('This changed somewhere else in the meantime. Reload the page and make your change again.');
  throw Error(`GitHub error ${r.status}. Please try again.`);
}
const ref=()=>`ref=${encodeURIComponent(session().branch)}`;
const getText=async p=>{const f=await gh(`contents/${p}?${ref()}`);return{sha:f.sha,text:dec(f.content)}};
const getJSON=async p=>{const f=await getText(p);return{sha:f.sha,data:JSON.parse(f.text)}};
const put=(p,content,message,sha)=>gh('contents/'+p,{method:'PUT',body:JSON.stringify({message,content,branch:session().branch,...(sha?{sha}:{})})});
const putJSON=(p,data,message,sha)=>put(p,enc(JSON.stringify(data,null,2)+'\n'),message,sha);
const remove=(p,message,sha)=>gh('contents/'+p,{method:'DELETE',body:JSON.stringify({message,sha,branch:session().branch})});
const shrink=(f,max)=>new Promise((ok,no)=>{const i=new Image();
  i.onload=()=>{const k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
    c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(i.src);c.toBlob(b=>b?ok(b):no(Error('Could not read that photo.')),'image/jpeg',.85)};
  i.onerror=()=>no(Error(`“${f.name}” is not a photo this browser can open. Try a JPG or PNG.`));i.src=URL.createObjectURL(f)});
// Uploads a photo file under static/<dir>/ and returns its public path.
async function upload(file,dir,name,max=1600){
  const blob=await shrink(file,max),path=`static/${dir}/${name}-${Date.now()}.jpg`;
  await put(path,b64(new Uint8Array(await blob.arrayBuffer())),`Add photo ${name}`);
  if(max>800){const t=await shrink(file,640);await put('static/thumbs/'+path.slice(7),b64(new Uint8Array(await t.arrayBuffer())),`Add thumbnail ${name}`)}
  return '/'+path.slice(7);
}

// Dashboard shell
const tabs=[['overview','Overview'],['board','Board members'],['news','News'],['events','Events'],['photos','Photos'],['settings','Settings']];
let busy=false,dirty=false;
const status=(t,bad)=>{const e=$('#dash-state');if(e){e.textContent=t;e.className=bad?'bad':''}};
const mark=()=>{dirty=true;status('You have unsaved changes.')};
async function save(fn){if(busy)return;busy=true;$$('[data-save]').forEach(b=>b.disabled=true);status('Saving…');
  try{const m=await fn();dirty=false;status(m||'Saved. The public website updates in about two minutes.')}catch(x){status(x.message,true)}
  finally{busy=false;$$('[data-save]').forEach(b=>b.disabled=false)}}
function shell(){
  const s=session();
  panel.innerHTML=`<div class="dash-top"><p>Signed in as <strong>${esc(s.email)}</strong></p><button type="button" class="btn ghost" id="admin-out">Sign out</button></div>
<nav class="dash-tabs" aria-label="Dashboard">${tabs.map(([k,t])=>`<a href="#${k}" data-tab="${k}">${t}</a>`).join('')}</nav>
<div id="dash-view"></div><p id="dash-state" role="status"></p>`;
  panel.hidden=false;form.hidden=true;members.hidden=true;say('');
  const h=$('.head h1');if(h)h.textContent='Admin dashboard';document.title='Admin dashboard – Poly Alumni Network';
}
async function route(){
  if(!session())return;
  const [tab,arg]=(decodeURIComponent(location.hash.slice(1))||'overview').split('/');
  const k=tabs.some(t=>t[0]===tab)?tab:'board',view=$('#dash-view');
  $$('.dash-tabs a').forEach(a=>a.toggleAttribute('aria-current',a.dataset.tab===k));
  status('');view.innerHTML='<p>Loading…</p>';dirty=false;
  try{await views[k](view,k==='board'&&tab!=='board'?tab:arg)}catch(x){view.innerHTML='';status(x.message,true)}
}
addEventListener('hashchange',()=>{if(dirty&&!confirm('You have unsaved changes. Leave without saving?'))return;route()});
addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()});

const views={};

// Overview
views.overview=async v=>{
  const [team,runs,posts]=await Promise.all([getJSON('content/team.json'),gh('actions/runs?per_page=1').catch(()=>null),gh(`contents/content/posts?${ref()}`)]);
  const r=runs?.workflow_runs?.[0],missing=team.data.filter(t=>!t.image||!t.phone);
  const site=r?r.status!=='completed'?['Updating now…','']:r.conclusion==='success'?['Up to date','']:['The last update failed. Ask Claude to check the “Build site” run on GitHub.','bad']:['Unknown',''];
  const s=session();
  v.innerHTML=`<div class="cards">
<section><h2>Website</h2><p class="${site[1]}">${site[0]}</p>${r?`<p class="note">Last change ${new Date(r.updated_at).toLocaleString()}</p>`:''}<p><a href="${root}">View the website</a></p></section>
<section><h2>Board members</h2><p>${team.data.length} members${missing.length?`, <strong class="bad">${missing.length} missing a photo or phone</strong>`:''}</p><p><a href="#board">Edit board members</a></p></section>
<section><h2>News</h2><p>${posts.length} posts</p><p><a href="#news/new">Write a news post</a></p></section>
<section><h2>Money</h2><p><a href="https://dashboard.stripe.com/">Stripe dashboard</a>: payments, subscriptions, payouts</p><p><a href="https://billing.stripe.com/p/login/5kA4hacuiaCL4LucMM">Members' subscription portal</a></p></section>
<section><h2>Email</h2><p><a href="https://mail.polyalumninetwork.com/">pan@polyalumninetwork.com webmail</a></p></section>
<section><h2>Behind the scenes</h2><p><a href="https://github.com/${esc(s.repo)}">Website files on GitHub</a></p><p><a href="https://www.awardspace.com/">AwardSpace (domain and email)</a></p></section>
</div>`;
};

// Board members
views.board=async(v,focus)=>{
  const {sha:s0,data:team}=await getJSON('content/team.json');let sha=s0;const photos=new Map();
  const card=(t,i)=>{const p=photos.get(t.slug),m=[!t.image&&!p&&'photo',!t.phone&&'phone'].filter(Boolean);return`<li id="m-${esc(t.slug)}" data-i="${i}">
<div class="pic">${p||t.image?`<img class="face" src="${esc(p?p.url:img(t.image))}" alt="">`:'<div class="face" aria-hidden="true">?</div>'}
<label class="btn light">${t.image||p?'Change photo':'Add photo'}<input type="file" accept="image/*" data-f="photo"></label></div>
<div class="fields"><h2>${esc(t.name||'New member')}</h2>${m.length?`<p class="miss">Missing: ${m.join(', ')}</p>`:''}${p?'<p class="miss">New photo, not saved yet</p>':''}
<label>Name <input data-f="name" value="${esc(t.name)}" required></label>
<label>Roles <span class="note">separate with commas</span><input data-f="roles" value="${esc(t.roles.join(', '))}"></label>
<label>Study and year <input data-f="study" value="${esc(t.study)}"></label>
<label>Phone <input data-f="phone" type="tel" value="${esc(t.phone)}"></label>
<label>LinkedIn or Facebook link <input data-f="link" type="url" value="${esc(t.link)}"></label>
<p><a href="${root}team/${esc(t.slug)}/">View page</a> · <button type="button" class="linkish" data-f="remove">Remove from board</button></p></div></li>`};
  const draw=()=>{v.innerHTML=`<p>Change any detail, then press <strong>Save board members</strong>.</p><ul class="editor">${team.map(card).join('')}</ul>
<p class="actions"><button type="button" class="btn ghost" id="add">Add a board member</button></p><div class="savebar"><button type="button" class="btn" data-save>Save board members</button></div>`};
  draw();
  if(focus){const el=$('#m-'+CSS.escape(focus));el?.scrollIntoView();$('input[data-f=phone]',el||v)?.focus({preventScroll:true})}
  v.oninput=e=>{const f=e.target.dataset.f,li=e.target.closest('li[data-i]');if(!li||!f||f==='photo')return;const t=team[li.dataset.i];
    t[f]=f==='roles'?e.target.value.split(',').map(x=>x.trim()).filter(Boolean):e.target.value.trim();if(f==='name')$('h2',li).textContent=t.name||'New member';mark()};
  v.onchange=async e=>{if(e.target.dataset.f!=='photo')return;const t=team[e.target.closest('li').dataset.i],f=e.target.files[0];if(!f)return;
    try{const blob=await shrink(f,800);photos.set(t.slug,{file:f,url:URL.createObjectURL(blob)});draw();mark()}catch(x){status(x.message,true)}};
  v.onclick=e=>{const li=e.target.closest('li[data-i]');
    if(e.target.id==='add'){const name=prompt('Full name of the new board member');if(!name?.trim())return;const slug=slugify(name,new Set(team.map(t=>t.slug)));
      team.push({slug,name:name.trim(),roles:['Executive Member'],study:'',phone:'',image:'',link:''});draw();$('#m-'+slug)?.scrollIntoView();mark()}
    if(e.target.dataset.f==='remove'&&li){const t=team[li.dataset.i];if(confirm(`Remove ${t.name} from the board? Their page will be taken off the website when you save.`)){team.splice(li.dataset.i,1);photos.delete(t.slug);draw();mark()}}
    if(e.target.hasAttribute('data-save'))save(async()=>{
      if(team.some(t=>!t.name))throw Error('Every member needs a name.');
      for(const t of team){const p=photos.get(t.slug);if(!p)continue;status(`Uploading photo for ${t.name}…`);t.image=await upload(p.file,'media/team',t.slug,800);photos.delete(t.slug)}
      status('Saving…');sha=(await putJSON('content/team.json',team,'Update board members from the admin dashboard',sha)).content.sha;draw()})};
};

// News
const parsePost=t=>{const m=t.match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/);if(!m)throw Error('This post has an unexpected format.');return{meta:JSON.parse(m[1]),body:m[2]}};
const textToHtml=t=>t.trim().split(/\n\s*\n/).map(p=>`<p>${esc(p.trim()).replace(/\n/g,'<br>').replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1">$1</a>')}</p>`).join('\n');
const plain=h=>h.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
views.news=async(v,slug)=>{
  const list=(await gh(`contents/content/posts?${ref()}`)).filter(f=>f.name.endsWith('.html'));
  if(!slug){
    const posts=await Promise.all(list.map(async f=>{const {meta}=parsePost((await getText(f.path)).text);return{slug:f.name.slice(0,-5),...meta}}));
    posts.sort((a,b)=>b.date.localeCompare(a.date));
    v.innerHTML=`<p class="actions"><a class="btn" href="#news/new">Write a news post</a></p>
<ul class="rows">${posts.map(p=>`<li><time datetime="${esc(p.date)}">${esc(p.date)}</time><span><a href="#news/${esc(p.slug)}">${esc(p.title)}</a> <span class="note">· <a href="${root}${esc(p.slug)}/">view</a></span></span></li>`).join('')}</ul>`;return;
  }
  const isNew=slug==='new',file=isNew?null:await getText(`content/posts/${slug}.html`),post=isNew?{meta:{title:'',date:today(),author:'PAN',categories:['uncategorized'],tags:[],image:'',excerpt:'',comments:[]},body:''}:parsePost(file.text);
  const m=post.meta;let photo=null;
  v.innerHTML=`<p><a href="#news">← All news</a></p><form id="post" class="wide-form">
<h2>${isNew?'New news post':'Edit news post'}</h2>
<label>Title <input name="title" value="${esc(m.title)}" required></label>
<label>Date <input name="date" type="date" value="${esc(m.date)}" required></label>
<label>Written by <input name="author" value="${esc(m.author||'PAN')}"></label>
<div class="pic">${m.image?`<img src="${esc(img(m.image))}" alt="" class="thumb">`:''}<label class="btn light">${m.image?'Change main photo':'Add a main photo'}<input type="file" accept="image/*" name="photo"></label></div>
${isNew?`<label>Text <span class="note">leave an empty line between paragraphs; web links become clickable</span><textarea name="text" rows="14" required></textarea></label>`
:`<label>Text <span class="note">this post is stored as web page code (HTML); edit the words between the &lt;p&gt; tags</span><textarea name="html" rows="18" required>${esc(post.body)}</textarea></label>`}
<div class="savebar"><button class="btn" data-save>${isNew?'Publish post':'Save post'}</button>${isNew?'':'<button type="button" class="btn ghost" id="del">Delete post</button>'}</div></form>`;
  const f=$('#post');f.oninput=mark;
  f.photo.onchange=()=>{photo=f.photo.files[0]||null;if(photo)status(`Photo chosen: ${photo.name}. It is uploaded when you save.`)};
  f.onsubmit=e=>{e.preventDefault();save(async()=>{
    const d=new FormData(f),title=d.get('title').trim();if(!title)throw Error('The post needs a title.');
    let s=slug;if(isNew){status('Checking the web address…');
      const [pages,posts,redir]=await Promise.all([gh(`git/trees/${encodeURIComponent(session().branch)}?recursive=1`),Promise.resolve(list),getJSON('content/redirects.json')]);
      const taken=new Set([...pages.tree.filter(x=>x.path.startsWith('content/pages/')).map(x=>x.path.slice(14).replace(/\.html$/,'')),...posts.map(x=>x.name.slice(0,-5)),...Object.keys(redir.data).map(k=>k.replace(/^\/|\/$/g,'')),'admin','team','gallery','search','category','tag','author','media','wp-content']);
      s=slugify(title,taken)}
    const body=isNew?textToHtml(d.get('text')):d.get('html');
    if(photo){status('Uploading photo…');m.image=await upload(photo,'media/news',s)}
    Object.assign(m,{title,date:d.get('date'),author:d.get('author').trim()||'PAN',excerpt:plain(body).slice(0,220)});
    status('Saving…');
    await put(`content/posts/${s}.html`,enc(`<!--\n${JSON.stringify(m,null,2)}\n-->\n${body.trim()}\n`),`${isNew?'Add':'Update'} news post: ${title}`,file?.sha);
    dirty=false;if(location.hash==='#news/'+s)route();else location.hash='news/'+s})};
  $('#del')?.addEventListener('click',()=>{if(confirm(`Delete “${m.title}”? It will be removed from the website.`))save(async()=>{await remove(`content/posts/${slug}.html`,`Delete news post: ${m.title}`,file.sha);dirty=false;location.hash='news'})});
};

// Events
views.events=async(v,slug)=>{
  let {sha,data:ev}=await getJSON('content/events.json');
  const today_=today();
  if(!slug){
    const up=ev.filter(e=>e.date>=today_).sort((a,b)=>a.date.localeCompare(b.date)),past=ev.filter(e=>e.date<today_).sort((a,b)=>b.date.localeCompare(a.date));
    const row=e=>`<li><time datetime="${esc(e.date)}">${esc(e.date)}${e.time?' '+esc(e.time):''}</time><span><a href="#events/${esc(e.slug)}">${esc(e.title)}</a>${e.place?` <span class="note">· ${esc(e.place)}</span>`:''}</span></li>`;
    v.innerHTML=`<p class="actions"><a class="btn" href="#events/new">Add an event</a></p><h2>Coming up</h2>${up.length?`<ul class="rows">${up.map(row).join('')}</ul>`:'<p>No upcoming events. Add one and it appears on the home page with a countdown.</p>'}
<h2>Past events</h2><ul class="rows">${past.map(row).join('')}</ul>`;return;
  }
  const isNew=slug==='new',i=ev.findIndex(e=>e.slug===slug),e=isNew?{slug:'',title:'',date:today_,time:'',place:'',description:'',link:'',report:'',image:''}:ev[i];
  if(!e)throw Error('That event was not found.');
  v.innerHTML=`<p><a href="#events">← All events</a></p><form id="ev" class="wide-form"><h2>${isNew?'New event':'Edit event'}</h2>
<label>Title <input name="title" value="${esc(e.title)}" required></label>
<label>Date <input name="date" type="date" value="${esc(e.date)}" required></label>
<label>Start time <span class="note">optional, local time of the event</span><input name="time" type="time" value="${esc(e.time)}"></label>
<label>Place <input name="place" value="${esc(e.place)}" placeholder="Venue and city, or “Online, via Zoom”"></label>
<label>Short description <textarea name="description" rows="4">${esc(e.description)}</textarea></label>
<label>Link for details or registration <span class="note">optional: a page on this site (like /pan-networking/) or a full web address</span><input name="link" value="${esc(e.link)}"></label>
<label>Link to a report or photos afterwards <span class="note">optional</span><input name="report" value="${esc(e.report)}"></label>
<div class="savebar"><button class="btn" data-save>${isNew?'Add event':'Save event'}</button>${isNew?'':'<button type="button" class="btn ghost" id="del">Delete event</button>'}</div></form>`;
  const f=$('#ev');f.oninput=mark;
  f.onsubmit=x=>{x.preventDefault();save(async()=>{const d=new FormData(f);
    const n={...e,...Object.fromEntries(['title','date','time','place','description','link','report'].map(k=>[k,d.get(k).trim()]))};
    if(!n.title)throw Error('The event needs a title.');
    if(isNew){n.slug=slugify(n.title+'-'+n.date.slice(0,4),new Set(ev.map(x=>x.slug)));ev.push(n)}else ev[i]=n;
    ev.sort((a,b)=>b.date.localeCompare(a.date));
    sha=(await putJSON('content/events.json',ev,`${isNew?'Add':'Update'} event: ${n.title}`,sha)).content.sha;dirty=false;location.hash='events'})};
  $('#del')?.addEventListener('click',()=>{if(confirm(`Delete “${e.title}”?`))save(async()=>{ev.splice(i,1);sha=(await putJSON('content/events.json',ev,`Delete event: ${e.title}`,sha)).content.sha;dirty=false;location.hash='events'})});
};

// Photos
views.photos=async v=>{
  let {sha,data:gal}=await getJSON('content/galleries.json');
  const draw=()=>{v.innerHTML=`<form id="up" class="wide-form"><h2>Add photos</h2>
<label>Gallery <select name="g">${gal.map((g,i)=>`<option value="${i}">${esc(g.title)} (${g.images.length} photos)</option>`).join('')}<option value="new">+ New gallery…</option></select></label>
<label>Photos <span class="note">you can choose several at once</span><input type="file" name="files" accept="image/*" multiple required></label>
<div class="savebar"><button class="btn" data-save>Upload photos</button></div></form>
${gal.map((g,i)=>`<section class="gal"><h2>${esc(g.title)} <span class="note">· <a href="${root}gallery/${esc(g.slug)}/">view</a></span></h2><ul class="thumbs">${g.images.map((u,j)=>`<li><img src="${esc(img(u))}" alt="" loading="lazy"><button type="button" class="linkish" data-g="${i}" data-j="${j}">Remove</button></li>`).join('')}</ul></section>`).join('')}`};
  draw();
  v.onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),files=[...e.target.files.files];save(async()=>{
    let i=d.get('g');if(i==='new'){const title=prompt('Name of the new gallery, for example “2025 annual meeting”');if(!title?.trim())throw Error('The new gallery needs a name.');
      gal.push({slug:slugify(title,new Set(gal.map(g=>g.slug))),title:title.trim(),date:today(),images:[]});i=gal.length-1}
    const g=gal[i];for(const[n,f]of files.entries()){status(`Uploading photo ${n+1} of ${files.length}…`);g.images.push(await upload(f,`media/gallery/${g.slug}`,String(n+1)))}
    status('Saving…');sha=(await putJSON('content/galleries.json',gal,`Add ${files.length} photo${files.length>1?'s':''} to ${g.title}`,sha)).content.sha;draw()})};
  v.onclick=e=>{const b=e.target.closest('[data-j]');if(!b)return;const g=gal[b.dataset.g];if(!confirm(`Remove this photo from “${g.title}”?`))return;
    save(async()=>{g.images.splice(b.dataset.j,1);sha=(await putJSON('content/galleries.json',gal,`Remove a photo from ${g.title}`,sha)).content.sha;draw()})};
};

// Settings
views.settings=async v=>{
  let {sha,data:site}=await getJSON('content/site.json');
  const field=(k,label,type='text',note='')=>`<label>${label}${note?` <span class="note">${note}</span>`:''}<input name="${k}" type="${type}" value="${esc(site[k])}"></label>`;
  site.payLinks||={};
  v.innerHTML=`<form id="set" class="wide-form">
<h2>Organization</h2>${field('motto','Motto')}${field('phone','Phone','tel')}${field('email','Email','email')}${field('address','Mailing address')}${field('facebook','Facebook page','url')}
<h2>Look</h2><label>Default colour theme <span class="note">visitors can still pick their own with the palette button</span><select name="theme">${[['blue','PAN Blue'],['heritage','Heritage (green, gold, red)'],['night','Night (dark)'],['royal','Royal (purple and gold)'],['auto','Auto (follows the visitor’s device)']].map(([k,t])=>`<option value="${k}"${(site.theme||'blue')===k?' selected':''}>${t}</option>`).join('')}</select></label>
<h2>Numbers on the home page</h2><p class="note">Shown in a row under the motto. Leave both boxes empty to hide a number. Use real figures only.</p>
${[0,1,2,3].map(i=>`<div class="pair"><label>Number <input name="sv-${i}" value="${esc(site.stats?.[i]?.value)}" placeholder="for example 120+"></label><label>What it counts <input name="sl-${i}" value="${esc(site.stats?.[i]?.label)}" placeholder="for example members worldwide"></label></div>`).join('')}
<h2>Money</h2>${field('donate','“Donate any amount” Stripe link','url')}${field('manageSubscription','“Manage subscription” Stripe link','url')}${field('zelle','Zelle details')}
<h2>Membership dues</h2><p class="note">Changing an amount here changes the text on the website only. The Stripe link keeps charging what it was created with: if the price changes, make a new link in Stripe and paste it here.</p>
${site.dues.map((d,i)=>`<fieldset><legend>${esc(d.region)}</legend>
<label>One-time registration ($) <input name="fee-${i}" type="number" min="0" value="${d.fee}"></label>
<label>Monthly ($) <input name="month-${i}" type="number" min="0" value="${d.month}"></label>
<label>Monthly Stripe link <input name="ml-${i}" type="url" value="${esc(site.payLinks[d.mplan]||'')}"></label>
<label>Annual ($) <input name="year-${i}" type="number" min="0" value="${d.year}"></label>
<label>Annual Stripe link <input name="yl-${i}" type="url" value="${esc(site.payLinks[d.yplan]||'')}"></label></fieldset>`).join('')}
<div class="savebar"><button class="btn" data-save>Save settings</button></div></form>
<form id="pw" class="wide-form"><h2>Change your admin password</h2>
<label>New password <span class="note">at least 14 characters</span><input name="p1" type="password" autocomplete="new-password" required></label>
<label>New password again <input name="p2" type="password" autocomplete="new-password" required></label>
<div class="savebar"><button class="btn" data-save>Change password</button></div></form>
<form id="adm" class="wide-form"><h2>Admins</h2><p class="note">Everyone here can sign in and change the whole website. Their names are visible in the website's public code; emails and passwords are not.</p>
<ul class="rows" id="adm-list"><li>Loading…</li></ul>
<h3>Add an admin</h3>
<label>Their name <span class="note">as it should show in this list</span><input name="label" required></label>
<label>Their email <span class="note">they sign in with this</span><input name="email" type="email" autocomplete="off" required></label>
<label>Temporary password <span class="note">at least 14 characters; they change it after signing in</span><input name="p1" type="password" autocomplete="new-password" required></label>
<label>Temporary password again <input name="p2" type="password" autocomplete="new-password" required></label>
<div class="savebar"><button class="btn" data-save>Add admin</button></div></form>
<form id="key" class="wide-form"><h2>GitHub key</h2><p class="note">The website saves changes with a GitHub key, which expires. Before it does, make a new one on GitHub (Settings, Developer settings, Fine-grained tokens; pan repository; Contents and Workflows: Read and write) and paste it here. Every admin keeps working.</p>
<label>New GitHub key <input name="token" autocomplete="off" spellcheck="false" required></label>
<div class="savebar"><button class="btn" data-save>Replace GitHub key</button></div></form>`;
  $('#pw').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);save(async()=>{strong(d.get('p1'),d.get('p2'));const s=session();
    const {sha,data:f}=await getJSON(ADMIN);const i=f.admins?.findIndex(a=>a.id===s.id);
    if(!f.admins||i<0)throw Error('Your admin entry was not found. Sign out, sign in again and retry.');
    f.admins[i]={id:s.id,label:f.admins[i].label,...await lock(s.email,d.get('p1'),{k:s.k})};
    await put(ADMIN,pack(f),'Change admin password',sha);
    e.target.reset();return 'Password changed. Use the new one next time you sign in (it takes effect in 5 to 10 minutes).'})};
  // Admins: list, add, remove
  const team=$('#adm-list'),drawAdmins=async()=>{const {data:f}=await getJSON(ADMIN);const me=session().id;
    team.innerHTML=(f.admins||[]).map(a=>`<li><b>${esc(a.label)}</b><span>${a.id===me?'You':`<button type="button" class="linkish" data-rm="${esc(a.id)}">Remove</button>`}</span></li>`).join('')};
  drawAdmins().catch(()=>{team.innerHTML='<li>Could not load the admin list.</li>'});
  $('#adm').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);save(async()=>{
    const label=d.get('label').trim(),email=d.get('email').trim();if(!label)throw Error('Add their name.');if(!email.includes('@'))throw Error('Add their email.');
    strong(d.get('p1'),d.get('p2'));const {sha,data:f}=await getJSON(ADMIN);
    if(f.admins.some(a=>a.label.toLowerCase()===label.toLowerCase()))throw Error(`There is already an admin called “${label}”. Use another name, for example with a last initial.`);
    f.admins.push({id:newId(),label,...await lock(email,d.get('p1'),{k:session().k})});
    await put(ADMIN,pack(f),`Add admin ${label}`,sha);e.target.reset();await drawAdmins();
    return `${label} is now an admin. Send them the sign-in page, their email and the temporary password privately (not in the same message). They can sign in in about 5 to 10 minutes and should change the password under Settings.`})};
  team.onclick=e=>{const b=e.target.closest('[data-rm]');if(!b)return;const name=b.closest('li').querySelector('b').textContent;
    if(!confirm(`Remove ${name} as an admin? They will no longer be able to sign in.`))return;
    save(async()=>{const {sha,data:f}=await getJSON(ADMIN);f.admins=f.admins.filter(a=>a.id!==b.dataset.rm);await put(ADMIN,pack(f),`Remove admin ${name}`,sha);await drawAdmins();
      return `${name} can no longer sign in (in about 5 to 10 minutes). If you are worried they kept a copy of the GitHub key, also replace it below.`})};
  // Replace the shared GitHub key (for example when it expires): only the vault changes, every admin keeps working
  $('#key').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),token=d.get('token').trim();save(async()=>{const s=session();
    const api=(p,o={})=>fetch(`${s.api||'https://api.github.com'}/repos/${s.repo}/${p}`,{cache:'no-store',...o,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(o.body?{'Content-Type':'application/json'}:{})}});
    const r=await api('');const j=await r.json().catch(()=>({}));
    if(!r.ok)throw Error('GitHub did not accept that key. Make sure you copied all of it and that it is for the '+s.repo+' repository.');
    if(!j.permissions?.push)throw Error('That key can read the website but cannot change it. Give it Contents and Workflows: Read and write.');
    // uses the new key throughout, so this also works after the old key has expired
    const cur=await(await api(`contents/${ADMIN}?ref=${encodeURIComponent(s.branch)}`)).json(),f=JSON.parse(dec(cur.content));
    f.vault=await seal(s.k,{token,repo:s.repo,branch:s.branch,api:s.api});
    const w=await api(`contents/${ADMIN}`,{method:'PUT',body:JSON.stringify({message:'Replace the website GitHub key',branch:s.branch,content:pack(f),sha:cur.sha})});
    if(!w.ok)throw Error(`GitHub could not save the new key (error ${w.status}). Please try again.`);sessionStorage.setItem(KEY,JSON.stringify({...s,token}));e.target.reset();
    return 'GitHub key replaced for every admin. You can now delete the old key on GitHub.'})};
  const f=$('#set');f.oninput=mark;
  f.onsubmit=e=>{e.preventDefault();save(async()=>{const d=new FormData(f);
    for(const k of['motto','phone','email','address','facebook','donate','manageSubscription','zelle'])site[k]=d.get(k).trim();
    site.theme=d.get('theme');site.stats=[0,1,2,3].map(i=>({value:d.get('sv-'+i).trim(),label:d.get('sl-'+i).trim()})).filter(x=>x.value&&x.label);
    site.dues.forEach((x,i)=>{x.fee=+d.get('fee-'+i);x.month=+d.get('month-'+i);x.year=+d.get('year-'+i);
      for(const[n,p]of[['ml',x.mplan],['yl',x.yplan]]){const u=d.get(`${n}-${i}`).trim();if(u)site.payLinks[p]=u;else delete site.payLinks[p]}});
    sha=(await putJSON('content/site.json',site,'Update site settings from the admin dashboard',sha)).content.sha})};
};

panel.addEventListener('click',e=>{if(e.target.id==='admin-out'){sessionStorage.removeItem(KEY);location.hash='';location.reload()}});
form.addEventListener('submit',async e=>{
  e.preventDefault();const d=new FormData(form),b=$('button',form);b.disabled=true;say('Checking…');
  try{
    let c;try{c=await(await fetch(root+'admin.json',{cache:'no-store'})).json()}catch{throw Error('Admin sign-in is not set up yet.')}
    let r;try{r=await signIn(d.get('email'),d.get('password'),c)}catch{throw Error('Wrong email or password.')}
    let x=r.x;
    if(r.old){ // upgrade the single-admin file to the several-admins format, keeping this sign-in
      say('Upgrading admin sign-in…');const k=newKey(),id=newId(),label='Site owner',{token,repo,branch,api}=x;
      sessionStorage.setItem(KEY,JSON.stringify({token,repo,branch,api,k,id,label,email:d.get('email').trim()}));
      let sha;try{sha=(await gh(`contents/${ADMIN}?${ref()}`)).sha}catch{}
      await put(ADMIN,pack({admins:[{id,label,...await lock(d.get('email'),d.get('password'),{k})}],vault:await seal(k,{token,repo,branch,api})}),'Upgrade admin sign-in to allow several admins',sha);
    }else sessionStorage.setItem(KEY,JSON.stringify({...x,email:d.get('email').trim()}));
    form.reset();say('');shell();await route();
    const l=$('.tools .login');if(l){l.textContent='Dashboard';l.classList.add('signed-in')}
  }catch(x){say(x.message,true)}finally{b.disabled=false}
});
const forgot=$('#admin-forgot'),fl=$('#forgot-link');
fl?.addEventListener('click',e=>{e.preventDefault();forgot.hidden=false;form.hidden=true;say('');forgot.querySelector('input').focus()});
$('#forgot-back')?.addEventListener('click',()=>{forgot.hidden=true;form.hidden=false;say('')});
forgot?.addEventListener('submit',async e=>{
  e.preventDefault();const d=new FormData(forgot),b=$('button[type=submit]',forgot),repo=forgot.dataset.repo,branch=forgot.dataset.branch,token=d.get('token').trim();
  b.disabled=true;say('Checking your GitHub key…');
  try{
    strong(d.get('p1'),d.get('p2'));
    const base=forgot.dataset.api||'https://api.github.com',api=(p,o={})=>fetch(`${base}/repos/${repo}/${p}`,{cache:'no-store',...o,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(o.body?{'Content-Type':'application/json'}:{})}});
    const r=await api('');const j=await r.json().catch(()=>({}));
    if(!r.ok)throw Error('GitHub did not accept that key. Make sure you copied all of it and that it is for the '+repo+' repository.');
    if(!j.permissions?.push)throw Error('That key can read the website but cannot change it. Give it Contents: Read and write.');
    const cur=await api(`contents/${ADMIN}?ref=${encodeURIComponent(branch)}`);const sha=cur.ok?(await cur.json()).sha:undefined;
    say('Saving your new password…');
    // A new site key and vault are made with the new GitHub key, so only you are kept; other admins are added again from Settings.
    const k=newKey(),label=d.get('label')?.trim()||'Site owner';
    const file={admins:[{id:newId(),label,...await lock(d.get('email'),d.get('p1'),{k})}],vault:await seal(k,{token,repo,branch,api:base})};
    const w=await api(`contents/${ADMIN}`,{method:'PUT',body:JSON.stringify({message:'Reset admin password',branch,content:pack(file),...(sha?{sha}:{})})});
    if(!w.ok)throw Error(`GitHub could not save the new password (error ${w.status}). Please try again.`);
    forgot.reset();forgot.hidden=true;form.hidden=false;
    say('Done. Your new password works in about 5 to 10 minutes, once the website has updated. Then sign in here. Any other admins need to be added again under Settings.');
  }catch(x){say(x.message,true)}finally{b.disabled=false}
});
if(session()){shell();route()}else{form.hidden=false;members.hidden=false}
}
