{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const nav=$('nav'),menu=$('.menu');
menu?.addEventListener('click',()=>menu.setAttribute('aria-expanded',nav.classList.toggle('open')));
const shut=x=>$$('nav li.open').forEach(li=>{if(li!==x){li.classList.remove('open');$('.more',li).setAttribute('aria-expanded',false)}});
$$('nav .more').forEach(b=>b.addEventListener('click',()=>{const li=b.closest('li');shut(li);b.setAttribute('aria-expanded',li.classList.toggle('open'))}));
document.addEventListener('keydown',e=>e.key==='Escape'&&shut());
document.addEventListener('click',e=>!e.target.closest('nav')&&shut());

// Forms are delivered to the PAN inbox by Web3Forms (no server needed). If that service
// cannot be reached, the form falls back to opening the visitor's own email app.
{
// Several keys (comma separated) send each message to several inboxes, e.g. pan@ and the Gmail backup.
const keys=(document.querySelector('meta[name=pan-forms]')?.content||'').split(',').map(k=>k.trim()).filter(Boolean),key=keys.length>0;
$$('form[data-mail]').forEach(f=>{
  const hp=document.createElement('input');hp.type='checkbox';hp.name='botcheck';hp.tabIndex=-1;hp.autocomplete='off';hp.className='hp';hp.setAttribute('aria-hidden','true');f.append(hp);
  const note=f.querySelector('.note');if(key&&note&&/email app/.test(note.textContent))note.textContent='Your message goes straight to the PAN team. We reply by email.';
  if(key){const b=f.querySelector('button:not([type=button])');if(b&&/email/i.test(b.textContent))b.textContent='Send'}
  const fields=()=>[...new FormData(f)].filter(([k,v])=>v&&k!=='botcheck');
  const mailto=()=>{const body=fields().map(([k,v])=>`${k}: ${v}`).join('\n');
    location.href=`mailto:${f.dataset.mail}?subject=${encodeURIComponent(f.dataset.subject)}&body=${encodeURIComponent(body)}`};
  f.addEventListener('submit',async e=>{
    e.preventDefault();if(!key)return mailto();
    if(hp.checked)return; // filled in by a spam robot
    const b=f.querySelector('button:not([type=button])'),out=f.querySelector('.sent')||f.appendChild(Object.assign(document.createElement('p'),{className:'sent',role:'status'}));
    const email=f.querySelector('input[type=email]')?.value;
    b.disabled=true;out.className='sent';out.textContent='Sending…';
    try{
      const send=async k=>{const body=new FormData();
        for(const[n,v]of[['access_key',k],['subject',f.dataset.subject],['from_name','PAN website'],...(email?[['replyto',email]]:[]),['page',location.pathname],...fields()])body.append(n,v);
        const r=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{Accept:'application/json'},body});
        const j=await r.json().catch(()=>({}));
        if(!r.ok||!j.success)throw Error(j.message||'not sent')};
      await Promise.any(keys.map(send)); // sent if at least one inbox got it
      f.reset();out.className='sent ok';out.textContent='Thank you! Your message was sent to the PAN team. We will reply by email.';
    }catch{
      out.className='sent bad';out.innerHTML='Sorry, the message could not be sent right now. <button type="button" class="linkish">Send it with your email app instead</button>';
      out.querySelector('button').onclick=mailto;
    }finally{b.disabled=false}
  });
});
}
const project=$('#project');
if(project)project.value=new URLSearchParams(location.search).get('project')||'';

// Gallery viewer
const links=$$('.shots a');
if(links.length&&window.HTMLDialogElement){
  const d=document.createElement('dialog');d.setAttribute('aria-label','Photo');
  d.innerHTML='<img alt=""><p><button class="btn" data-s="-1">Previous</button><button class="btn" data-s="1">Next</button><button class="btn light" data-s="0">Close</button></p>';
  document.body.append(d);let i=0;
  const show=n=>{i=(n+links.length)%links.length;$('img',d).src=links[i].href;$('img',d).alt=$('img',links[i]).alt};
  links.forEach((a,n)=>a.addEventListener('click',e=>{e.preventDefault();show(n);d.showModal()}));
  d.addEventListener('click',e=>{const s=e.target.dataset?.s;if(s==='0'||e.target===d)d.close();else if(s)show(i+Number(s))});
  d.addEventListener('keydown',e=>{if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)});
}

// Search page
const form=$('#search');
if(form){
  const root=document.documentElement.dataset.root,q=$('#q'),out=$('#results'),count=$('#count');
  const run=async s=>{
    out.replaceChildren();if(!s){count.textContent='';return}
    const words=s.toLowerCase().split(/\s+/).filter(Boolean);
    let list;try{list=await(await fetch(root+'search.json')).json()}catch{count.textContent='Search could not load. Please try again.';return}
    const hits=list.map(p=>({p,n:words.every(w=>(p.t+' '+p.x).toLowerCase().includes(w))?1+words.filter(w=>p.t.toLowerCase().includes(w)).length*5:0})).filter(h=>h.n).sort((a,b)=>b.n-a.n);
    count.textContent=hits.length?`${hits.length} result${hits.length>1?'s':''} for “${s}”`:`Nothing found for “${s}”. Try another word.`;
    for(const{p}of hits){
      const li=document.createElement('li'),a=document.createElement('a'),sp=document.createElement('span');
      a.href=root+p.u.slice(1);a.textContent=p.t;
      const at=Math.max(0,p.x.toLowerCase().indexOf(words[0])-60);sp.textContent=(at?'… ':'')+p.x.slice(at,at+170)+'…';
      li.append(a,sp);out.append(li);
    }};
  q.value=new URLSearchParams(location.search).get('s')||'';run(q.value.trim());
  form.addEventListener('submit',e=>{e.preventDefault();history.replaceState(null,'','?s='+encodeURIComponent(q.value));run(q.value.trim())});
}
}

// Signed-in site admin: a bar on every page, and an edit link on board member pages.
{
let a=null;try{a=JSON.parse(sessionStorage.getItem('pan-admin'))}catch{}
if(a){
  const root=document.documentElement.dataset.root,bar=document.createElement('div'),person=document.querySelector('.person[data-slug]');
  bar.className='adminbar';bar.innerHTML=`<span>Site admin</span><a href="${root}admin/">Dashboard</a>${person?`<a href="${root}admin/#board/${person.dataset.slug}">Edit this member</a>`:''}<button type="button">Sign out</button>`;
  bar.querySelector('button').onclick=()=>{sessionStorage.removeItem('pan-admin');location.reload()};
  document.body.append(bar);document.body.classList.add('has-adminbar');
  const l=document.querySelector('.tools .login');if(l){l.textContent='Dashboard';l.classList.add('signed-in')}
}
}

// Membership dues: show the visitor's region first, guessed from the device time zone
// (nothing is sent anywhere). Every region stays listed.
{
const rows=[...document.querySelectorAll('.dues [data-r]')];
if(rows.length){
  const z=Intl.DateTimeFormat().resolvedOptions().timeZone||'',c=z.split('/')[0];
  const south=/^(Europe\/(Istanbul|Nicosia)|America\/(Mexico_City|Monterrey|Merida|Chihuahua|Ciudad_Juarez|Hermosillo|Mazatlan|Tijuana|Cancun|Matamoros|Ojinaga|Bahia_Banderas|Costa_Rica|El_Salvador|Guatemala|Tegucigalpa|Managua|Panama|Bogota)$|America\/(Argentina|Sao_Paulo|Bogota|Lima|Santiago|Caracas|La_Paz|Montevideo|Asuncion|Guayaquil|Cayenne|Paramaribo|Guyana|Belem|Fortaleza|Recife|Manaus|Bahia|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Maceio|Araguaina|Santarem|Noronha|Punta_Arenas|Eirunepe))/;
  const r=c==='Africa'||/^Indian\/(Antananarivo|Comoro|Mayotte|Mauritius|Reunion|Mahe)/.test(z)?'af'
    :c==='Asia'||c==='Indian'||south.test(z)?'sa'
    :/^(America|Europe|Australia|Pacific|Atlantic|Arctic)$/.test(c)?'na':'';
  const row=rows.find(x=>x.dataset.r===r);
  if(row){
    row.classList.add('mine');row.parentNode.prepend(row);
    const n=document.createElement('p');n.className='note';
    n.textContent=`Your region is shown first, based on your device's time zone. Live somewhere else? Pick the card for your region.`;
    row.closest('.dues').before(n);
  }
}
}

// App: works offline and can be installed on phones
if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register(document.documentElement.dataset.root+'sw.js').catch(()=>{}));

// Modern touches: header shadow on scroll, sections fade in as they appear
{
const h=document.querySelector('header');
const onScroll=()=>h?.classList.toggle('scrolled',scrollY>8);addEventListener('scroll',onScroll,{passive:true});onScroll();
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const items=[...document.querySelectorAll('.sec-head,.why-grid>*,.tile,.goals li,.plan,.news article,.team li,.projects section,.cards section,.shots,.timeline li,.history li,.person,.event,.cta,.prose>*')];
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
  items.forEach((el,i)=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add('reveal');el.style.transitionDelay=(i%4)*60+'ms';io.observe(el)}});
}
}

// Colour themes: remembered on this device; "auto" follows the device's light or dark setting
{
const el=document.documentElement,btn=document.querySelector('.theme-btn'),menu=document.querySelector('.themes');
const dark=matchMedia('(prefers-color-scheme: dark)');
const apply=t=>{el.dataset.mode=t;el.dataset.theme=t==='auto'?(dark.matches?'night':'blue'):t;
  menu?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-checked',b.dataset.theme===t))};
apply(el.dataset.mode||'blue');
dark.addEventListener?.('change',()=>el.dataset.mode==='auto'&&apply('auto'));
btn?.addEventListener('click',e=>{e.stopPropagation();const open=menu.hidden;menu.hidden=!open;btn.setAttribute('aria-expanded',open);if(open)menu.querySelector('[aria-checked=true]')?.focus()});
menu?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;try{localStorage.setItem('pan-theme',b.dataset.theme)}catch{}apply(b.dataset.theme);menu.hidden=true;btn.setAttribute('aria-expanded',false);btn.focus()});
document.addEventListener('click',e=>{if(menu&&!menu.hidden&&!e.target.closest('.theme-pick')){menu.hidden=true;btn.setAttribute('aria-expanded',false)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu&&!menu.hidden){menu.hidden=true;btn.setAttribute('aria-expanded',false);btn.focus()}});
}

// Events: only future events show under "Coming up", with a live countdown
{
const now=Date.now(),cards=[...document.querySelectorAll('.event[data-date]')];
const when=d=>Date.parse(d.length>10?d:d+'T23:59');
let n=0;cards.forEach(c=>{const t=when(c.dataset.date);if(t<now)c.hidden=true;else n++});
document.querySelectorAll('.past-events li[data-date]').forEach(li=>{if(when(li.dataset.date)>=now)li.hidden=true});
{const d=new Date(),today=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;document.querySelectorAll('.history li[data-date]').forEach(li=>{if(li.dataset.date>today)li.hidden=true})}
document.querySelector('.history li:not([hidden])')?.classList.add('latest');
document.querySelector('.none-upcoming')?.toggleAttribute('hidden',n>0);
const home=document.querySelector('[data-upcoming]');if(home&&n)home.hidden=false;
const tick=()=>cards.forEach(c=>{if(c.hidden)return;const ms=when(c.dataset.date)-Date.now(),d=Math.floor(ms/864e5),h=Math.floor(ms/36e5)%24;
  c.querySelector('.countdown').textContent=ms<=0?'Happening now':d>0?`In ${d} day${d>1?'s':''}${d<7?`, ${h} hour${h!==1?'s':''}`:''}`:`In ${Math.max(1,Math.floor(ms/36e5))} hour${Math.floor(ms/36e5)>1?'s':''}`});
if(n){tick();setInterval(tick,60000)}
}

// Install the PAN app. Android and computers (Chrome, Edge): one tap opens the browser's install window.
// iPhone and iPad: Safari has no install button for websites, so a short guide shows how to Add to Home Screen.
{
const root=document.documentElement.dataset.root;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const phone=matchMedia('(pointer: coarse)').matches;
let prompt=null;
const later=()=>{try{return Date.now()<+localStorage.getItem('pan-install-later')}catch{return false}};
const all=s=>document.querySelectorAll(s);
const guide=()=>{let d=document.querySelector('.ios-guide');
  if(!d){d=document.createElement('dialog');d.className='ios-guide';d.setAttribute('aria-labelledby','ios-guide-h');
    d.innerHTML=`<img src="${root}icons/apple-touch-icon.png" alt="" width="72" height="72"><h2 id="ios-guide-h">Add PAN to your Home Screen</h2>
<ol><li>Tap the <b>Share</b> button <span class="share-ico" aria-hidden="true"></span> ${/ipad/i.test(navigator.userAgent)||navigator.maxTouchPoints>1&&!/iphone/i.test(navigator.userAgent)?'at the top of Safari':'at the bottom of Safari'}.</li>
<li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. PAN appears on your home screen with its logo.</li></ol>
<p class="note">Using Chrome on iPhone? Tap <b>Share</b> at the top right, then Add to Home Screen.</p><p><button class="btn" type="button">Got it</button></p>`;
    d.querySelector('button').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()});document.body.append(d)}
  d.showModal()};
const done=()=>{all('[data-install]').forEach(b=>b.hidden=true);document.querySelector('.install-bar')?.remove();all('[data-installed]').forEach(x=>x.hidden=false)};
const install=async()=>{
  if(ios)return guide();
  if(prompt){const p=prompt;prompt=null;try{p.prompt();const r=await p.userChoice;if(r.outcome==='accepted')done()}catch{location.href=root+'app/'}return}
  location.href=root+'app/'};
const bar=()=>{if(standalone||!phone||later()||document.querySelector('.install-bar'))return;
  const b=document.createElement('div');b.className='install-bar';b.setAttribute('role','region');b.setAttribute('aria-label','Install the PAN app');
  b.innerHTML=`<img src="${root}icons/icon-192.png" alt="" width="44" height="44"><div><b>Get the PAN app</b><span>On your home screen, with the PAN logo</span></div><button class="btn" type="button">${ios?'How to':'Install'}</button><button class="x" type="button" aria-label="Not now">×</button>`;
  b.querySelector('.btn').onclick=install;
  b.querySelector('.x').onclick=()=>{try{localStorage.setItem('pan-install-later',Date.now()+14*864e5)}catch{}b.classList.add('out');setTimeout(()=>b.remove(),300)};
  document.body.append(b);requestAnimationFrame(()=>b.classList.add('in'))};
const offer=()=>{if(standalone)return;all('[data-install]').forEach(b=>b.hidden=false);setTimeout(bar,2500)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-install]');if(b){e.preventDefault();install()}});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;offer()});
addEventListener('appinstalled',done);
if(standalone)done();else if(ios)offer();
}
