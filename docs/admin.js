// Site admin: sign in, then edit board members. Changes are saved to GitHub,
// which rebuilds the public site. The GitHub key is stored encrypted in admin.json
// (made by `node admin-setup.mjs`) and only the right email + password unlock it.
{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement.dataset.root,KEY='pan-admin';
const form=$('#admin-login'),msg=$('#admin-msg'),panel=$('#admin-panel');
const say=(t,bad)=>{msg.textContent=t;msg.className=bad?'bad':''};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const img=u=>/^https?:|^blob:/.test(u)?u:root+u.replace(/^\//,'');

async function unlock(email,password,c){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(email.trim().toLowerCase()+'\n'+password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bytes(c.salt),iterations:c.iterations},base,{name:'AES-GCM',length:256},false,['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(c.iv)},key,bytes(c.data))));
}
const session=()=>{try{return JSON.parse(sessionStorage.getItem(KEY))}catch{return null}};

async function gh(s,p,opt={}){
  const r=await fetch(`${s.api||'https://api.github.com'}/repos/${s.repo}/${p}`,{cache:'no-store',...opt,
    headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+s.token,...(opt.body?{'Content-Type':'application/json'}:{})}});
  if(r.ok)return r.json();
  if(r.status===401)throw Error('GitHub no longer accepts the saved key. It may have expired: make a new one and run admin-setup again.');
  if(r.status===403||r.status===404)throw Error('The saved GitHub key cannot change this repository. Check that it has write access to '+s.repo+'.');
  if(r.status===409||r.status===422)throw Error('The board list changed somewhere else. Reload this page and make your change again.');
  throw Error(`GitHub error ${r.status}. Please try again.`);
}
const put=(s,p,content,message,sha)=>gh(s,'contents/'+p,{method:'PUT',body:JSON.stringify({message,content,branch:s.branch,...(sha?{sha}:{})})});

const shrink=f=>new Promise((ok,no)=>{const i=new Image();
  i.onload=()=>{const k=Math.min(1,800/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
    c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(i.src);c.toBlob(b=>b?ok(b):no(Error('Could not read that photo.')),'image/jpeg',.85)};
  i.onerror=()=>no(Error('That file is not a photo this browser can open. Try a JPG or PNG.'));i.src=URL.createObjectURL(f)});

let team=[],sha='',photos=new Map();
const missing=t=>[!t.image&&'photo',!t.phone&&'phone'].filter(Boolean);
const slugify=(n,taken)=>{const b=n.toLowerCase().replace(/\(.*?\)|,.*$/g,'').normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'member';let s=b,i=2;while(taken.has(s))s=b+'-'+i++;return s};
const card=(t,i)=>{const m=missing(t),p=photos.get(t.slug);return`<li id="${esc(t.slug)}" data-i="${i}">
<div class="pic">${p||t.image?`<img class="face" src="${esc(p?p.url:img(t.image))}" alt="">`:'<div class="face" aria-hidden="true">?</div>'}
<label class="btn light">${t.image||p?'Change photo':'Add photo'}<input type="file" accept="image/*" data-f="photo"></label></div>
<div class="fields"><h2>${esc(t.name||'New member')}</h2>${m.length?`<p class="miss">Missing: ${m.join(', ')}</p>`:''}${p?'<p class="miss">New photo, not saved yet</p>':''}
<label>Name <input data-f="name" value="${esc(t.name)}" required></label>
<label>Roles <span class="note">separate with commas</span><input data-f="roles" value="${esc(t.roles.join(', '))}"></label>
<label>Study and year <input data-f="study" value="${esc(t.study)}"></label>
<label>Phone <input data-f="phone" type="tel" value="${esc(t.phone)}"></label>
<label>LinkedIn or Facebook link <input data-f="link" type="url" value="${esc(t.link)}"></label>
<p><a href="${root}team/${esc(t.slug)}/">View page</a> · <button type="button" class="linkish" data-f="remove">Remove from board</button></p></div></li>`};

function draw(){
  const s=session();
  panel.innerHTML=`<p>Signed in as ${esc(s.email)}. <button type="button" class="linkish" id="admin-out">Sign out</button></p>
<p>Change any detail below, then press <strong>Save changes</strong>. The public website updates about two minutes after saving.</p>
<ul class="editor">${team.map(card).join('')}</ul>
<p class="actions"><button type="button" class="btn ghost" id="admin-add">Add a board member</button></p>
<div class="savebar"><button type="button" class="btn" id="admin-save">Save changes</button><span id="admin-state" role="status"></span></div>`;
  panel.hidden=false;form.hidden=true;
  if(location.hash){const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));el?.scrollIntoView();$('input[data-f=phone]',el||panel)?.focus({preventScroll:true})}
}
const state=(t,bad)=>{const e=$('#admin-state');e.textContent=t;e.className=bad?'bad':''};

async function load(){
  const s=session();say('Loading the board list…');
  try{const f=await gh(s,`contents/content/team.json?ref=${encodeURIComponent(s.branch)}`);sha=f.sha;team=JSON.parse(new TextDecoder().decode(bytes(f.content.replace(/\n/g,''))));say('');draw()}
  catch(e){say(e.message,true);form.hidden=true;panel.hidden=false;panel.innerHTML='<p><button type="button" class="btn ghost" id="admin-out">Sign out</button></p>'}
}

panel.addEventListener('input',e=>{const f=e.target.dataset.f,li=e.target.closest('li[data-i]');if(!li||!f||f==='photo')return;const t=team[li.dataset.i];
  t[f]=f==='roles'?e.target.value.split(',').map(x=>x.trim()).filter(Boolean):e.target.value.trim();if(f==='name')$('h2',li).textContent=t.name||'New member';state('You have unsaved changes.')});
panel.addEventListener('change',async e=>{if(e.target.dataset.f!=='photo')return;const li=e.target.closest('li'),t=team[li.dataset.i],f=e.target.files[0];if(!f)return;
  try{const blob=await shrink(f);photos.get(t.slug)&&URL.revokeObjectURL(photos.get(t.slug).url);photos.set(t.slug,{blob,url:URL.createObjectURL(blob)});draw();state('You have unsaved changes.')}catch(x){state(x.message,true)}});
panel.addEventListener('click',async e=>{
  const id=e.target.id,li=e.target.closest('li[data-i]');
  if(id==='admin-out'){sessionStorage.removeItem(KEY);location.reload()}
  if(id==='admin-add'){const name=prompt('Full name of the new board member');if(!name?.trim())return;const slug=slugify(name,new Set(team.map(t=>t.slug)));
    team.push({slug,name:name.trim(),roles:['Executive Member'],study:'',phone:'',image:'',link:''});location.hash=slug;draw();state('You have unsaved changes.')}
  if(e.target.dataset.f==='remove'&&li){const t=team[li.dataset.i];if(confirm(`Remove ${t.name} from the board? Their page will be taken off the website when you save.`)){team.splice(li.dataset.i,1);photos.delete(t.slug);draw();state('You have unsaved changes.')}}
  if(id==='admin-save'){
    const s=session(),b=e.target;if(team.some(t=>!t.name)){state('Every member needs a name.',true);return}
    b.disabled=true;state('Saving…');
    try{
      for(const t of team){const p=photos.get(t.slug);if(!p)continue;const path=`static/media/team/${t.slug}-${Date.now()}.jpg`;
        state(`Uploading photo for ${t.name}…`);await put(s,path,b64(new Uint8Array(await p.blob.arrayBuffer())),`Add photo for ${t.name}`);t.image='/'+path.slice('static/'.length);photos.delete(t.slug)}
      state('Saving details…');
      const r=await put(s,'content/team.json',b64(new TextEncoder().encode(JSON.stringify(team,null,2)+'\n')),'Update board member details from site admin',sha);sha=r.content.sha;
      draw();state('Saved. The public website updates in about two minutes.');
    }catch(x){state(x.message,true)}finally{const n=$('#admin-save');if(n)n.disabled=false}
  }
});
addEventListener('beforeunload',e=>{if($('#admin-state')?.textContent==='You have unsaved changes.')e.preventDefault()});

form.addEventListener('submit',async e=>{
  e.preventDefault();const d=new FormData(form),b=$('button',form);b.disabled=true;say('Checking…');
  try{
    let c;try{c=await(await fetch(root+'admin.json',{cache:'no-store'})).json()}catch{throw Error('Site admin is not set up yet. See README: run node admin-setup.mjs.')}
    let x;try{x=await unlock(d.get('email'),d.get('password'),c)}catch{throw Error('Wrong email or password.')}
    sessionStorage.setItem(KEY,JSON.stringify({...x,email:d.get('email').trim()}));form.reset();await load();
  }catch(x){say(x.message,true)}finally{b.disabled=false}
});
if(session())load();else form.hidden=false;
}
