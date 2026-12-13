// Sets up the site admin sign-in. Run: node admin-setup.mjs
// It locks a GitHub key with the admin's email + password and writes static/admin.json.
// Only the encrypted key is stored; the email, password and key itself are never saved in the repo.
// Where it gets each value:
//   email     PAN_ADMIN_EMAIL, or it asks
//   password  PAN_ADMIN_PASSWORD, or the password line in creds.rtf, or it asks
//   key       PAN_GITHUB_TOKEN, or the file .admin-token, or it asks
// Optional: PAN_REPO (default birr1979/pan), PAN_BRANCH (default: current git branch), PAN_API (for testing).
import fs from 'node:fs';import {execFileSync} from 'node:child_process';import readline from 'node:readline/promises';
const {subtle}=globalThis.crypto,env=process.env;

async function ask(q,hidden){
  const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:true});
  if(hidden)rl._writeToOutput=s=>process.stdout.write(s.startsWith(q)?s:'');
  const a=await rl.question(q);rl.close();if(hidden)process.stdout.write('\n');return a.trim();
}
function fromRtf(){
  if(!fs.existsSync('creds.rtf'))return'';
  const t=execFileSync('textutil',['-convert','txt','-stdout','creds.rtf'],{encoding:'utf8'});
  const line=t.split('\n').find(l=>/pass|pwd/i.test(l))||t.split('\n').find(l=>l.trim());
  return(line||'').replace(/^[^:]*:\s*/,'').trim();
}
const email=(env.PAN_ADMIN_EMAIL||await ask('Admin email: ')).toLowerCase();
const password=env.PAN_ADMIN_PASSWORD||fromRtf()||await ask('Admin password: ',true);
const token=env.PAN_GITHUB_TOKEN||(fs.existsSync('.admin-token')?fs.readFileSync('.admin-token','utf8').trim():'')||await ask('GitHub key (fine-grained token): ',true);
const repo=env.PAN_REPO||'birr1979/pan',api=env.PAN_API||'https://api.github.com';
const branch=env.PAN_BRANCH||execFileSync('git',['rev-parse','--abbrev-ref','HEAD'],{encoding:'utf8'}).trim();
if(!email.includes('@')||!password||!token)throw Error('Email, password and GitHub key are all needed.');
if(password.length<12)console.warn(`Warning: the password is ${password.length} characters. Anyone can download admin.json and guess offline, so 14 or more characters is much safer.`);

if(!env.PAN_API){
  const r=await fetch(`${api}/repos/${repo}`,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'}});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(`GitHub refused the key for ${repo} (${r.status}). Check that it is for this repository.`);
  if(!j.permissions?.push)throw Error(`The key can read ${repo} but cannot change it. Give it Contents: Read and write.`);
}

const iterations=600000,salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
const base=await subtle.importKey('raw',new TextEncoder().encode(email.trim()+'\n'+password),'PBKDF2',false,['deriveKey']);
const key=await subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},base,{name:'AES-GCM',length:256},false,['encrypt']);
const data=new Uint8Array(await subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify({token,repo,branch,api}))));
const b=u=>Buffer.from(u).toString('base64');
fs.writeFileSync('static/admin.json',JSON.stringify({iterations,salt:b(salt),iv:b(iv),data:b(data)})+'\n');
console.log(`Wrote static/admin.json for ${repo} (${branch}). Now run: node build.mjs, then commit and push.`);
