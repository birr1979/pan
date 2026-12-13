{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const nav=$('nav'),menu=$('.menu');
menu?.addEventListener('click',()=>menu.setAttribute('aria-expanded',nav.classList.toggle('open')));
const shut=x=>$$('nav li.open').forEach(li=>{if(li!==x){li.classList.remove('open');$('.more',li).setAttribute('aria-expanded',false)}});
$$('nav .more').forEach(b=>b.addEventListener('click',()=>{const li=b.closest('li');shut(li);b.setAttribute('aria-expanded',li.classList.toggle('open'))}));
document.addEventListener('keydown',e=>e.key==='Escape'&&shut());
document.addEventListener('click',e=>!e.target.closest('nav')&&shut());

// Forms have no server: they compose an email in the visitor's own mail app.
$$('form[data-mail]').forEach(f=>f.addEventListener('submit',e=>{
  e.preventDefault();
  const body=[...new FormData(f)].filter(([,v])=>v).map(([k,v])=>`${k}: ${v}`).join('\n');
  location.href=`mailto:${f.dataset.mail}?subject=${encodeURIComponent(f.dataset.subject)}&body=${encodeURIComponent(body)}`;
}));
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
}
}

// Membership dues: show the visitor's region first, guessed from the device time zone
// (nothing is sent anywhere). Every region stays listed.
{
const rows=[...document.querySelectorAll('table.dues tbody tr[data-r]')];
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
    n.textContent=`Your region is shown first and highlighted, based on your device's time zone. Live somewhere else? Choose your region below.`;
    row.closest('.scroll,table').before(n);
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
  const items=[...document.querySelectorAll('main .band>*,.news article,.team li,.projects section,.cards section,.shots,.timeline li,.goals li,.mission>div,.person')];
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
  items.forEach((el,i)=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add('reveal');el.style.transitionDelay=(i%4)*60+'ms';io.observe(el)}});
}
}
