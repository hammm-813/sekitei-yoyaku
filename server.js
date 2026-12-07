// 予約業務支援システムのサーバー。外部パッケージ不要(Node.js 22.13以上)
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const{DatabaseSync}=require('node:sqlite');
const PORT=+process.env.PORT||8000,HOST=process.env.HOST||'127.0.0.1',DIR=process.env.DATA_DIR||path.join(__dirname,'data'),SITE=path.join(__dirname,'site'),HTTPS=process.env.HTTPS==='1';
fs.mkdirSync(DIR,{recursive:true,mode:0o700});
const db=new DatabaseSync(path.join(DIR,'sekitei.db'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS docs(path TEXT PRIMARY KEY,data TEXT,seq INTEGER NOT NULL,by TEXT,at TEXT);
CREATE INDEX IF NOT EXISTS docs_seq ON docs(seq);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,role TEXT NOT NULL,pw TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(h TEXT PRIMARY KEY,uid TEXT NOT NULL,exp INTEGER NOT NULL);`);
const q=s=>db.prepare(s),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const mk=pw=>{const s=crypto.randomBytes(16);return s.toString('hex')+':'+crypto.scryptSync(pw,s,64).toString('hex')};
const chk=(pw,st)=>{const[s,h]=st.split(':');return crypto.timingSafeEqual(crypto.scryptSync(pw,Buffer.from(s,'hex'),64),Buffer.from(h,'hex'))};
const DUMMY=mk(crypto.randomUUID());
if(!q('SELECT 1 FROM users LIMIT 1').get()){const pw=crypto.randomBytes(12).toString('base64url');q('INSERT INTO users VALUES(?,?,?,?)').run('admin','管理者','admin',mk(pw));console.log(`\n初回起動: 管理者を作成しました\n  ログインID: admin\n  パスワード: ${pw}\nこの表示は一度だけです。ログイン後に設定画面で変更してください\n`)}
const leases=new Map,tries=new Map;
const held=(p,h)=>{const l=leases.get(p);return l&&l.exp>Date.now()&&l.h!==h};
const nextSeq=()=>(q('SELECT max(seq) m FROM docs').get().m||0)+1;
const err=(status,msg,code)=>Object.assign(new Error(msg),{status,code});
const OK=/^(res|sheets|held|cfg|locks)\/[A-Za-z0-9_~.-]{1,200}$/;
function who(req){const t=/(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie||'')?.[1];if(!t)return null;return q('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.uid WHERE s.h=? AND s.exp>?').get(sha(t),Date.now())||null}
const cookie=(v,age)=>`sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${HTTPS?'; Secure':''}`;
const str=(v,n=200)=>{if(typeof v!=='string'||!v.trim()||v.length>n)throw err(400,'入力内容を確認してください');return v};
const npw=v=>{str(v);if(v.length<12)throw err(400,'パスワードは12文字以上にしてください');return v};
function api(req,res,url,b){
  const m=req.method,r=url.pathname.slice(5);
  if(r==='login'&&m==='POST'){
    const id=str(b.id),k=req.socket.remoteAddress+'|'+id,t=tries.get(k)||{n:0,until:0};if(t.until>Date.now())throw err(429,'失敗が続いたため、数分待ってからお試しください');
    const u=q('SELECT * FROM users WHERE id=?').get(id),ok=chk(str(b.pw),u?u.pw:DUMMY)&&u;
    if(!ok){if(tries.size>5000)tries.clear();t.n++;if(t.n>=5){t.until=Date.now()+3e5;t.n=0}tries.set(k,t);throw err(403,'IDまたはパスワードが違います')}
    tries.delete(k);q('DELETE FROM sessions WHERE exp<?').run(Date.now());const tok=crypto.randomBytes(32).toString('base64url');q('INSERT INTO sessions VALUES(?,?,?)').run(sha(tok),u.id,Date.now()+432e5);res.setHeader('Set-Cookie',cookie(tok,43200));return{id:u.id,name:u.name,role:u.role}}
  const u=who(req);if(!u)throw err(401,'ログインしてください','login');
  if(r==='me'&&m==='GET')return u;
  if(r==='logout'&&m==='POST'){const t=/sid=([\w-]+)/.exec(req.headers.cookie)[1];q('DELETE FROM sessions WHERE h=?').run(sha(t));res.setHeader('Set-Cookie',cookie('',0));return{}}
  if(r==='password'&&m==='POST'){const x=q('SELECT pw FROM users WHERE id=?').get(u.id);if(!chk(str(b.old),x.pw))throw err(403,'今のパスワードが違います');q('UPDATE users SET pw=? WHERE id=?').run(mk(npw(b.pw)),u.id);const t=/sid=([\w-]+)/.exec(req.headers.cookie)[1];q('DELETE FROM sessions WHERE uid=? AND h<>?').run(u.id,sha(t));return{}}
  if(r==='changes'&&m==='GET'){const s=+url.searchParams.get('since')||0,l=q("SELECT path,data,seq FROM docs WHERE seq>? AND path NOT LIKE 'locks/%' ORDER BY seq").all(s);return{seq:q('SELECT max(seq) m FROM docs').get().m||0,docs:l.map(d=>({path:d.path,data:d.data?JSON.parse(d.data):null})),names:Object.fromEntries(q('SELECT id,name FROM users').all().map(x=>[x.id,x.name]))}}
  if(r==='doc'&&m==='POST'){
    const p=b.path;if(typeof p!=='string'||!OK.test(p))throw err(400,'保存先が正しくありません');
    if(b.op==='get'){const d=q('SELECT data FROM docs WHERE path=?').get(p);return{data:d?.data?JSON.parse(d.data):null}}
    if(u.role==='viewer'||p.startsWith('cfg/')&&u.role!=='admin')throw err(403,'この操作をする権限がありません','forbidden');
    const h=u.id+'/'+str(b.holder,100);if(held(p,h)){if(b.op==='acquire')return{acquired:false};throw err(409,'他の担当者が保存中です','busy')}
    if(b.op==='acquire'){const now=Date.now();if(leases.size>2000)for(const[k,l]of leases)if(l.exp<now)leases.delete(k);leases.set(p,{h,exp:now+Math.min(Math.max(+b.ttl||3000,500),10000)});return{acquired:true}}
    if(leases.get(p)?.h!==h&&b.op==='set')throw err(409,'もう一度保存してください','busy');
    if(b.op!=='set'&&b.op!=='delete')throw err(400,'操作が正しくありません');
    if(b.op==='set'&&(!b.data||typeof b.data!=='object'||Array.isArray(b.data)))throw err(400,'内容が正しくありません');
    q('INSERT INTO docs VALUES(?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET data=excluded.data,seq=excluded.seq,by=excluded.by,at=excluded.at').run(p,b.op==='set'?JSON.stringify(b.data):null,nextSeq(),u.id,new Date().toISOString());if(b.op==='set')leases.delete(p);return{}}
  if(r==='users'){if(u.role!=='admin')throw err(403,'管理者だけの操作です','forbidden');
    if(m==='GET')return{users:q('SELECT id,name,role FROM users ORDER BY id').all()};
    if(m==='POST'){if(!/^[A-Za-z0-9_-]{2,30}$/.test(b.id||'')||!['admin','staff','viewer'].includes(b.role))throw err(400,'入力内容を確認してください');if(q('SELECT 1 FROM users WHERE id=?').get(b.id))throw err(400,'このIDは使われています');q('INSERT INTO users VALUES(?,?,?,?)').run(b.id,str(b.name,50),b.role,mk(npw(b.pw)));return{}}
    if(m==='DELETE'){if(b.id===u.id)throw err(400,'自分は削除できません');q('DELETE FROM sessions WHERE uid=?').run(str(b.id));q('DELETE FROM users WHERE id=?').run(b.id);return{}}}
  throw err(404,'見つかりません')}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'};
http.createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  const send=(s,o)=>{res.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(o))};
  let url;try{url=new URL(req.url,'http://x')}catch{return send(400,{})}
  if(!url.pathname.startsWith('/api/')){
    let f;try{f=path.join(SITE,path.normalize(decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname)))}catch{return send(400,{})}
    if(req.method!=='GET'||!f.startsWith(SITE+path.sep)||!MIME[path.extname(f)]||!fs.existsSync(f))return send(404,{msg:'見つかりません'});
    res.writeHead(200,{'Content-Type':MIME[path.extname(f)]});return fs.createReadStream(f).pipe(res)}
  // 他サイトからの書き込みを拒否
  if(req.method!=='GET'){const o=req.headers.origin;let same=true;try{same=!o||new URL(o).host===req.headers.host}catch{same=false}if(!same||!/^application\/json/.test(req.headers['content-type']||''))return send(403,{msg:'許可されていない操作です'})}
  const parts=[];let n=0;req.on('data',c=>{n+=c.length;if(n>1e6){send(413,{msg:'データが大きすぎます'});req.destroy()}else parts.push(c)});
  req.on('end',()=>{if(res.writableEnded)return;try{const b=n?JSON.parse(Buffer.concat(parts)):{};send(200,api(req,res,url,b&&typeof b==='object'?b:{}))}catch(e){if(!e.status&&!(e instanceof SyntaxError))console.error(e);send(e.status||(e instanceof SyntaxError?400:500),{code:e.code,msg:e.status?e.message:'処理できませんでした'})}});
}).listen(PORT,HOST,()=>console.log(`http://${HOST==='0.0.0.0'?'localhost':HOST}:${PORT} で起動しました`));
