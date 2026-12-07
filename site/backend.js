/* サーバーとの通信・ログイン・利用者管理。サーバーなしで開いた場合はお試し表示になる */
(function(){
let me=null,names={},seq=0,docs={},subs=[],loaded=false;
async function api(path,body,method){
  let r;try{r=await fetch('api/'+path,body||method?{method:method||'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}:{cache:'no-store'})}catch{throw{code:'unavailable'}}
  const o=await r.json().catch(()=>({}));if(!r.ok)throw{code:o.code||{401:'login',403:'forbidden',409:'busy'}[r.status]||'unavailable',msg:o.msg,status:r.status};return o}
const copy=o=>o&&JSON.parse(JSON.stringify(o));
const one=p=>({id:p.split('/').pop(),exists:!!docs[p],data:()=>copy(docs[p]),metadata:{fromCache:false}});
const many=c=>{const l=Object.keys(docs).filter(k=>docs[k]&&k.startsWith(c+'/')).map(one);return{docs:l,size:l.length,metadata:{fromCache:false}}};
let pulling=null;
function pull(){return pulling??=(async()=>{try{const o=await api('changes?since='+seq);seq=o.seq;names=o.names;const ch=new Set(o.docs.map(d=>d.path));o.docs.forEach(d=>docs[d.path]=d.data);const first=!loaded;loaded=true;subs.forEach(s=>{if(first||[...ch].some(s.hit))s.f()})}finally{pulling=null}})()}
const sub=(hit,f)=>{subs.push({hit,f});if(loaded)f()};
const db={
  doc:p=>({get:async()=>{const d=(await api('doc',{op:'get',path:p})).data;return{exists:!!d,data:()=>d||undefined}},set:async d=>{await api('doc',{op:'set',path:p,data:d,holder});await pull()},delete:async()=>{await api('doc',{op:'delete',path:p,holder});await pull()},acquire:o=>(holder=o.holder,api('doc',{op:'acquire',path:p,holder:o.holder,ttl:o.ttlMs})),onSnapshot:f=>sub(k=>k===p,()=>f(one(p)))}),
  collection:c=>({get:async()=>{await pull();await pull();return many(c)},onSnapshot:f=>sub(k=>k.startsWith(c+'/'),()=>f(many(c)))})};
let holder='';
const user={id:async()=>me.id,canEdit:async()=>me.role==='admin',can:async()=>me.role!=='viewer',profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:names[i]||''}]))};
const el=(h)=>{const d=document.createElement('div');d.innerHTML=h;return d};
function login(){return new Promise(ok=>{const b=document.getElementById('main');b.innerHTML='<h1>ログイン</h1><form class="sf" id="lf" style="max-width:380px;margin-top:16px"><p><label for="lu">ログインID</label><input id="lu" autocomplete="username" required></p><p><label for="lp">パスワード</label><input id="lp" type="password" autocomplete="current-password" required></p><p id="lm" role="alert"></p><button class="b p">ログイン</button></form>';
  document.getElementById('lf').onsubmit=async e=>{e.preventDefault();try{me=await api('login',{id:document.getElementById('lu').value,pw:document.getElementById('lp').value});ok()}catch(x){document.getElementById('lm').textContent=x.msg||'ログインできませんでした'}}})}
const ROLE={admin:'管理者',staff:'担当者',viewer:'閲覧のみ'};
window.Backend={
  async start(){
    try{me=await api('me')}catch(e){if(e.status===401)await login();else if(e.status===404||e.status===501)return{db:null,user:null};else throw e}
    const m=document.getElementById('me');m.style.cssText='padding:12px 10px;font-size:13px';m.textContent=`${me.name}(${ROLE[me.role]}) `;const a=document.createElement('button');a.className='b';a.style.cssText='background:none;color:inherit;min-height:34px;padding:3px 10px';a.textContent='ログアウト';a.onclick=async()=>{await api('logout',{}).catch(()=>{});location.reload()};m.append(a);
    await pull();setInterval(()=>pull().catch(e=>{if(e.code==='login')location.reload()}),4000);return{db,user}},
  async admin(main,ask,toast){
    if(!me)return;const b=el('<div class="sf"><h2>自分のパスワード</h2><form id="pwf" class="row"><input type="password" id="pw0" placeholder="今のパスワード" aria-label="今のパスワード" autocomplete="current-password" required><input type="password" id="pw1" placeholder="新しいパスワード(12文字以上)" aria-label="新しいパスワード" autocomplete="new-password" minlength="12" required><button class="b">変更する</button></form></div>');main.append(b);
    b.querySelector('#pwf').onsubmit=async e=>{e.preventDefault();try{await api('password',{old:b.querySelector('#pw0').value,pw:b.querySelector('#pw1').value});e.target.reset();toast('パスワードを変更しました')}catch(x){toast(x.msg||'変更できませんでした')}};
    if(me.role!=='admin')return;const u=el('<div class="sf"><h2>利用者</h2><div class="sc"><table id="ul"></table></div><h3>利用者を追加</h3><form id="uf" class="row"><input id="u_id" placeholder="ログインID(半角)" aria-label="ログインID" pattern="[A-Za-z0-9_\\-]{2,30}" autocomplete="off" required><input id="u_n" placeholder="名前" aria-label="名前" required><select id="u_r" aria-label="権限"><option value="staff">担当者</option><option value="viewer">閲覧のみ</option><option value="admin">管理者</option></select><input id="u_p" type="password" placeholder="初期パスワード(12文字以上)" aria-label="初期パスワード" minlength="12" autocomplete="new-password" required><button class="b p">追加</button></form><p class="mut" style="margin-top:8px">担当者は予約の確認・訂正・割当・出力ができます。プラン・部屋・会場の設定と利用者の管理は管理者だけです。</p></div>');main.append(u);
    const list=async()=>{const t=u.querySelector('#ul');t.replaceChildren();for(const x of(await api('users')).users){const r=t.insertRow();[x.id,x.name,ROLE[x.role]].forEach(v=>r.insertCell().textContent=v);const c=r.insertCell();if(x.id!==me.id){const d=document.createElement('button');d.className='b d';d.textContent='削除';d.onclick=async()=>{if(await ask(`${x.name} さんを利用者から削除しますか?`,'削除する'))try{await api('users',{id:x.id},'DELETE');list()}catch(e){toast(e.msg||'削除できませんでした')}};c.append(d)}}};
    u.querySelector('#uf').onsubmit=async e=>{e.preventDefault();const g=i=>u.querySelector(i).value;try{await api('users',{id:g('#u_id'),name:g('#u_n'),role:g('#u_r'),pw:g('#u_p')});e.target.reset();list();toast('追加しました')}catch(x){toast(x.msg||'追加できませんでした')}};list().catch(()=>{})}
};
})();
