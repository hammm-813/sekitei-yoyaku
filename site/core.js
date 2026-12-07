/* 業務ロジック(画面・保存先に依存しない)。金額・曜日・変換はすべて決められたルールで処理する */
(function(root){
const CH=[['rakuten','楽天トラベル','楽天|rakuten'],['yahoo','Yahoo!トラベル','yahoo|ヤフー'],['jalan','じゃらん','じゃらん|jalan'],['yukoyuko','ゆこゆこ','ゆこゆこ'],['yumeyado','ゆめやど','ゆめやど'],['rurubu','るるぶトラベル','るるぶ'],['agoda','Agoda','agoda|アゴダ'],['expedia','Expedia','expedia|エクスペディア'],['booking','Booking.com','booking|ブッキング'],['knt','近畿日本ツーリスト','近畿日本|knt'],['hp','公式HP','公式|自社'],['macra','直予約・旅行会社','直予約|旅行会社|電話|マクラ']].map(([id,name,re])=>({id,name,re:new RegExp(re,'i')}));
const chName=id=>(CH.find(c=>c.id===id)||{name:id||'経路不明'}).name;
const findCh=s=>{s=nf(s);const c=CH.find(c=>c.id===s||c.name===s)||CH.find(c=>c.re.test(s));return c?c.id:''};
// [key,表示名,型,通知での項目名,区分]
const F=[
['checkin','宿泊日','date','チェックイン日|宿泊日|到着日|チェックイン','宿泊'],
['nights','泊数','num','泊数|宿泊日数','宿泊'],
['arrival','到着予定','time','到着予定|到着予定時刻|チェックイン時刻|チェックイン予定時刻|到着時刻|チェックイン時間','宿泊'],
['guest','代表者','text','代表者|宿泊者名|氏名|お名前|宿泊代表者|宿泊者|代表者名','お客様'],
['booker','予約者(別の場合)','text','予約者|予約者名|幹事名','お客様'],
['phone','電話','text','電話|電話番号|連絡先|tel','お客様'],
['address','住所','text','住所','お客様'],
['group','グループ名','text','グループ名|団体名','お客様'],
['adults','大人','num','大人|大人人数','人数'],['men','うち男性','num','男性|大人男性','人数'],['women','うち女性','num','女性|大人女性','人数'],
['children','子供','num','子供|小人|子ども|小学生','人数'],['infants','幼児','num','幼児|乳幼児','人数'],['rooms','部屋数','num','部屋数|室数|予約部屋数','人数'],
['planName','OTAプラン名','text','プラン|プラン名|宿泊プラン|商品名','プラン'],['planCode','プランコード','text','プランコード|商品コード|プランid','プラン'],['otaRoom','予約の部屋タイプ','text','部屋タイプ|客室タイプ|部屋|客室','プラン'],
['base','元の宿泊代','num','宿泊代|宿泊料金|元の宿泊代|宿泊料金合計|合計料金|料金合計|宿泊代合計','料金'],
['hotelCoupon','宿クーポン(ホテル負担)','num','宿クーポン|ホテル負担クーポン|施設クーポン|施設負担クーポン','料金'],
['points','顧客利用ポイント','num','ポイント|利用ポイント|ポイント利用|ポイント利用額','料金'],
['agencyCoupon','旅行会社負担クーポン','num','旅行会社クーポン|旅行会社負担クーポン|サイトクーポン|サイト負担クーポン','料金'],
['otherDiscount','原資不明の割引','num','割引|クーポン|割引額|クーポン割引|クーポン利用額','料金'],
['statedTotal','通知の割引後合計','num','割引後合計|お支払合計|請求合計|割引後料金','料金'],
['prepaid','事前決済額','num','事前決済|事前決済額|カード決済額|オンライン決済額','料金'],
['onsite','通知の現地支払額','num','現地支払|現地支払額|現地払い','料金'],
['payMethod','支払方法','text','支払方法|決済方法|お支払方法','料金'],['currency','通貨','text','通貨','料金'],
['transport','交通手段','text','交通|交通手段|お越しの方法','補足'],['mealWish','食事希望時間','time','食事時間|希望食事時間|夕食時間|夕食希望時間','補足'],
['request','要望','area','要望|備考|ご要望|お客様要望|連絡事項|特記事項','補足'],['allergy','アレルギー(原文)','area','アレルギー','補足'],['memo','担当メモ','area','担当メモ','補足']
].map(([k,label,type,al,sec])=>({k,label,type,al:al.split('|'),sec}));
const M={otaNo:'予約番号|予約id|ota予約番号|bookingnumber|bookingid',channel:'販売経路|サイト名|経路|旅行会社名|予約サイト|販売元',type:'通知種別|区分|種別|通知区分',noticeAt:'通知日時|受付日時|予約受付日時|変更日時|取消日時|送信日時|予約日時',macraId:'マクラid|マクラ予約id|マクラ予約番号',checkout:'チェックアウト日|チェックアウト|出発日',pax:'人数|宿泊人数|利用人数'};
const LAB={};F.forEach(f=>f.al.forEach(a=>LAB[a.toLowerCase()]=f.k));Object.entries(M).forEach(([k,v])=>v.split('|').forEach(a=>LAB[a]=k));
F.forEach(f=>{const a=f.label.toLowerCase();if(!LAB[a])LAB[a]=f.k});
const FM=Object.fromEntries(F.map(f=>[f.k,f]));
function nf(s){return String(s??'').normalize('NFKC').trim()}
const pad=n=>String(n).padStart(2,'0');
function num(s){const t=nf(s).replace(/[,¥\\円名泊室人様\s]/g,'').replace(/ポイント|pt/gi,'');return /^-?\d+(\.\d+)?$/.test(t)?Number(t):null}
function date(s){const m=nf(s).match(/(\d{4})\D{1,2}(\d{1,2})\D{1,2}(\d{1,2})/);if(!m)return null;const d=new Date(+m[1],m[2]-1,+m[3]);return d.getMonth()===m[2]-1&&d.getDate()===+m[3]?`${m[1]}-${pad(m[2])}-${pad(m[3])}`:null}
function time(s){const m=nf(s).match(/(\d{1,2})(?:[:時])(\d{1,2})?/);return m&&+m[1]<30&&+(m[2]||0)<60?pad(m[1])+':'+pad(m[2]||0):null}
function dt(s){const d=date(s);if(!d)return null;const t=time(nf(s).replace(/^.*?\d{4}\D{1,2}\d{1,2}\D{1,2}\d{1,2}/,''));return t?d+' '+t:null}
const toD=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addD=(s,n)=>{const d=toD(s);d.setDate(d.getDate()+n);return iso(d)};
const wd=s=>s?'日月火水木金土'[toD(s).getDay()]:'';
const jd=s=>s?`${+s.slice(0,4)}年${+s.slice(5,7)}月${+s.slice(8)}日(${wd(s)})`:'未確認';
const sd=s=>s?`${+s.slice(5,7)}/${+s.slice(8)}(${wd(s)})`:'未確認';
const yen=n=>n==null||n===''?'未確認':Number(n).toLocaleString('ja-JP')+'円';
const blank=v=>v==null||v==='';
function cast(k,v){if(blank(v))return null;const t=FM[k]?FM[k].type:'text';return t==='num'?num(v):t==='date'?date(v):t==='time'?time(v):nf(v)}
const nights=v=>v.checkin&&v.nights>0?Array.from({length:Math.min(v.nights,60)},(_,i)=>addD(v.checkin,i)):[];
const pax=v=>(v.adults||0)+(v.children||0);
const clone=o=>JSON.parse(JSON.stringify(o));
function hash(s){let h=5381;for(const c of s)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)+s.length}
const rid=(ch,no)=>ch+'__'+nf(no).replace(/[^A-Za-z0-9_-]/g,c=>'~'+c.codePointAt(0).toString(16));

/* 通知テキスト→項目。書かれていない値は作らない */
function parse(raw,hint={}){
  const n={channel:hint.channel||'',otaNo:'',type:'',noticeAt:'',macraId:'',f:{},bad:[],raw:String(raw).slice(0,12000),source:hint.source||'メール'};
  const nos=new Set;let last=null;
  const put=(k,val)=>{
    if(blank(val))return;
    if(k==='otaNo'){nos.add(nf(val));n.otaNo=n.otaNo||nf(val);return}
    if(k==='channel'){n.channel=findCh(val)||n.channel;return}
    if(k==='type'){n.type=/取消|キャンセル/.test(val)?'cancel':/変更/.test(val)?'change':/新規|予約/.test(val)?'new':'';return}
    if(k==='noticeAt'){n.noticeAt=dt(val)||n.noticeAt;return}
    if(k==='macraId'){n.macraId=nf(val);return}
    if(k==='checkout'){n.checkout=date(val);return}
    if(k==='pax'){const s=nf(val);let any=0;[['adults',/大人\D{0,2}(\d+)/],['men',/男性?\D{0,2}(\d+)/],['women',/女性?\D{0,2}(\d+)/],['children',/(?:子供|子ども|小人|小学生)\D{0,2}(\d+)/],['infants',/幼児\D{0,2}(\d+)/]].forEach(([q,re])=>{const m=s.match(re);if(m){any=1;put(q,m[1])}});if(!any)n.bad.push(`人数「${s}」の内訳を読み取れません`);return}
    if(FM[k].type==='num'&&/USD|US\$|\$|EUR|€/i.test(nf(val)))n.f.currency=/EUR|€/i.test(val)?'EUR':'USD';
    const x=cast(k,FM[k].type==='num'?nf(val).replace(/USD|US\$|\$|EUR|€/gi,''):val);
    if(x==null){n.bad.push(`${FM[k].label}「${nf(val)}」を読み取れません`);return}
    if(!blank(n.f[k])&&n.f[k]!==x){n.bad.push(`${FM[k].label}が通知内で一致しません(${n.f[k]} / ${x})`);return}
    n.f[k]=x};
  const lines=String(raw).split(/\r?\n/);
  for(const line of lines){
    const s=nf(line);if(!s){last=null;continue}
    const m=s.match(/^[■●◆○・*\-\s]*(?:【(.+?)】\s*:?|\[(.+?)\]\s*:?|([^::=]{1,16}?)\s*[:=])\s*(.*)$/);
    const key=m&&LAB[(m[1]||m[2]||m[3]).replace(/\s/g,'').toLowerCase()];
    if(key){put(key,m[4]);last=['request','allergy','address'].includes(key)?key:null}
    else if(last&&n.f[last])n.f[last]+='\n'+s;
  }
  const head=lines.slice(0,4).map(nf).join(' ');
  if(!n.type)n.type=/(取消|キャンセル)(通知|のお知らせ|連絡)/.test(head)?'cancel':/変更(通知|のお知らせ|連絡)/.test(head)?'change':/(新規|予約)(予約)?(通知|のお知らせ|連絡)/.test(head)?'new':'';
  if(!n.channel)n.channel=findCh(head);
  if(n.checkout&&n.f.checkin){const d=Math.round((toD(n.checkout)-toD(n.f.checkin))/864e5);if(blank(n.f.nights)&&d>0)n.f.nights=d;else if(d!==n.f.nights)n.bad.push('泊数とチェックアウト日が一致しません')}
  n.multi=nos.size>1;n.hash=nhash(n);return n;
}
// 同じ内容の通知は経路(メール・FAX)が違っても同じ印になる
function nhash(n){return hash([n.channel,n.otaNo,n.type,n.noticeAt,JSON.stringify(Object.entries(n.f).sort())].join('|'))}
const splitNotices=t=>String(t).split(/^[==]{5,}\s*$/m).map(s=>s.trim()).filter(Boolean);
function noticeProblem(n){if(n.multi)return'一つの通知に複数の予約番号があります';if(!n.channel)return'販売経路が分かりません';if(!n.otaNo)return'予約番号がありません';if(!n.type)return'新規・変更・取消の種別が分かりません';return''}

const log=(r,by,at,act,detail)=>{r.history=[...(r.history||[]),{by,at,act,detail:detail||''}].slice(-200)};
function diffs(v,f){return Object.keys(f).filter(k=>FM[k]&&!blank(f[k])&&f[k]!==v[k]).map(k=>({k,from:blank(v[k])?null:v[k],to:f[k]}))}
function newRes(n,by,at){return{id:rid(n.channel,n.otaNo),channel:n.channel,otaNo:n.otaNo,macraId:n.macraId||'',status:'active',review:'pending',noticeAt:n.noticeAt||'',v:clone(n.f),over:{},bad:n.bad||[],ai:!!n.ai,notices:[],assign:{nights:{},confirmed:false},history:[],ack:{},createdAt:at,rev:0}}
/* 取込。既存予約への反映は必ず pending(担当者確認待ち)を経由する */
function ingest(cur,n,by,at){
  const prob=noticeProblem(n);if(prob)return{result:'held',msg:prob};
  if(cur&&cur.notices.some(x=>x.hash===n.hash))return{result:'dup',msg:'取込済みの通知です。予約は変わりません'};
  const note={hash:n.hash,type:n.type,noticeAt:n.noticeAt||'',at,source:n.source,raw:n.raw,f:n.f,blob:n.blob||''};
  if(!cur){
    if(n.type==='cancel')return{result:'held',msg:'取消通知ですが、元の予約が見つかりません'};
    const r=newRes(n,by,at);r.notices=[note];if(n.type==='change')r.bad=[...r.bad,'変更通知ですが元の予約がありません。新規分の取込漏れを確認してください'];
    log(r,by,at,'予約を取込',`${n.source}・${n.type==='change'?'変更':'新規'}`);return{result:'new',msg:'新しい予約として登録',r};
  }
  const r=clone(cur);const top=[r.noticeAt,r.pending?.noticeAt||''].sort().pop();
  const push=res=>{r.notices=[...r.notices,{...note,result:res}].slice(-15)};
  if(n.macraId&&!r.macraId)r.macraId=n.macraId;
  if(n.noticeAt&&top&&n.noticeAt<top){push('stale');log(r,by,at,'古い通知を受信(反映せず)',n.noticeAt);return{result:'stale',msg:'古い通知のため、記録だけ残しました',r}}
  if(r.status==='cancelled'){push('resend');if(n.type==='cancel'){log(r,by,at,'取消通知を再受信');return{result:'dup',msg:'取消済みです',r}}
    log(r,by,at,'取消後に通知を受信(復活させず)');r.afterCancel=true;return{result:'held2',msg:'取消済みの予約です。復活させず記録だけ残しました',r}}
  const order=n.noticeAt?'':'通知日時がなく、新旧を判定できません';
  if(n.type==='cancel'){push('pending');r.pending={kind:'cancel',noticeAt:n.noticeAt||top,diffs:[],order,bad:n.bad};r.review='pending';log(r,by,at,'取消通知を受信');return{result:'cancel',msg:'取消の確認待ちにしました',r}}
  // 同一通知の別経路(メール→FAX)は空欄の補完、違いは確認待ち
  const base=n.type==='new'?{...r.v,...Object.fromEntries((r.pending?.diffs||[]).map(d=>[d.k,d.to]))}:r.v;
  let ds=diffs(base,n.f);
  if(n.type==='new'){const fill=ds.filter(d=>d.from==null);fill.forEach(d=>r.v[d.k]=d.to);ds=ds.filter(d=>d.from!=null);
    if(!ds.length){push('fill');if(fill.length&&r.review==='done')r.review='pending';log(r,by,at,'別の通知で補完',fill.map(d=>FM[d.k].label).join('、')||'同じ内容');return{result:'fill',msg:fill.length?`同じ予約に${fill.length}項目を補完`:'同じ予約の通知です。変更なし',r}}}
  else if(!ds.length&&!order&&!r.pending){push('same');r.noticeAt=n.noticeAt;log(r,by,at,'変更通知を受信(差分なし)');return{result:'same',msg:'変更通知ですが差分はありません',r}}
  if(r.pending?.kind==='cancel'){push('pending');r.pending.order='取消通知の後に別の通知が届いています。販売元に確認してください';r.review='pending';return{result:'change',msg:'取消確認中の予約に別の通知が届きました',r}}
  push('pending');const old=r.pending?.diffs||[];
  r.pending={kind:n.type==='new'?'conflict':'change',noticeAt:n.noticeAt||top,diffs:[...old.filter(o=>!(o.k in n.f)),...ds].map(d=>({...d,manual:!!r.over[d.k]})),order,bad:n.bad||[]};
  r.review='pending';log(r,by,at,n.type==='new'?'内容が違う通知を受信':'変更通知を受信',r.pending.diffs.map(d=>FM[d.k].label).join('、'));
  return{result:'change',msg:`${r.pending.diffs.length}項目の変更を確認待ちにしました`,r};
}
const KEY=['checkin','nights','adults','children','infants','rooms','planName','planCode','group'];
function touch(r,keys){ // 宿泊条件が変わったら割当を再確認に戻す
  if(!keys.some(k=>KEY.includes(k)))return;const keep=nights(r.v),had=Object.keys(r.assign.nights).length;
  Object.keys(r.assign.nights).forEach(d=>{if(!keep.includes(d))delete r.assign.nights[d]});
  if(had){r.assign.confirmed=false;r.assign.recheck='予約内容が変わったため、部屋・会場の再確認が必要です'}
}
function applyPending(cur,keys,by,at){
  const r=clone(cur),p=r.pending;if(!p)return r;
  if(p.kind==='cancel'){r.status='cancelled';r.review='done';r.noticeAt=p.noticeAt;r.assign.confirmed=false;delete r.pending;log(r,by,at,'取消を確定');return r}
  const use=p.diffs.filter(d=>keys.includes(d.k)),un=p.diffs.filter(d=>!keys.includes(d.k));
  use.forEach(d=>{r.v[d.k]=d.to;delete r.over[d.k];});r.bad=p.bad||[];r.ack={};r.noticeAt=p.noticeAt;delete r.pending;touch(r,use.map(d=>d.k));
  log(r,by,at,'変更を確定',use.map(d=>`${FM[d.k].label}:${d.from??'空欄'}→${d.to}`).join(' / ')+(un.length?`(反映せず:${un.map(d=>FM[d.k].label).join('、')})`:''));r.review='pending';return r;
}
function rejectPending(cur,by,at,why){const r=clone(cur);log(r,by,at,r.pending?.kind==='cancel'?'取消通知を反映せず':'変更を反映せず',why);if(r.pending)r.noticeAt=r.pending.noticeAt;delete r.pending;return r}
function edit(cur,f,by,at,why){
  const r=clone(cur),ch=Object.keys(f).filter(k=>FM[k]&&(f[k]??null)!==(r.v[k]??null));if(!ch.length)return null;
  const tx=ch.map(k=>`${FM[k].label}:${r.v[k]??'空欄'}→${f[k]??'空欄'}`).join(' / ');ch.forEach(k=>{r.v[k]=f[k]??null;r.over[k]=true});
  touch(r,ch);r.review='pending';r.ack={};if(r.pending)r.pending.diffs=r.pending.diffs.map(d=>({...d,from:r.v[d.k]??null,manual:!!r.over[d.k]})).filter(d=>d.from!==d.to);
  log(r,by,at,'項目を訂正',tx+(why?`(理由:${why})`:''));return r;
}
function plan(r,m){const v=r.v;if(blank(v.planCode)&&blank(v.planName))return null;
  return(m.plans||[]).find(p=>(p.channel===r.channel||p.channel==='*')&&(p.code?nf(p.code)===nf(v.planCode):nf(p.name)===nf(v.planName)&&!blank(p.name))&&(!p.from||!v.checkin||v.checkin>=p.from)&&(!p.to||!v.checkin||v.checkin<=p.to))||null}
function rate(r,m){
  const v=r.v,hc=v.hotelCoupon||0,pt=v.points||0,ac=v.agencyCoupon||0,od=v.otherDiscount||0,is=[];
  const ok=(m.settings?.hotelCouponChannels||['rakuten','jalan']).includes(r.channel);
  const e=(code,msg)=>is.push({code,level:'stop',msg});
  const cur=nf(v.currency||'JPY').toUpperCase();
  if(!['JPY','円','日本円'].includes(cur))e('CUR',`通貨が ${cur} です。円換算の扱いを確認してください`);
  if([v.base,hc,pt,ac,od,v.prepaid].some(x=>x<0))e('NEG','マイナスの金額があります');
  if(od>0)e('SRC',`割引 ${yen(od)} の負担元が不明です。宿・旅行会社のどちらかに振り分けてください`);
  if(hc>0&&!ok)e('HC',`${chName(r.channel)}の宿クーポンは処理ルールが未登録です`);
  const has=!blank(v.base),net=has?v.base-(ok?hc:0):null,point=pt+ac;
  if(has&&net<0)e('NEG2','宿クーポンが宿泊代を超えています');
  if(has&&!blank(v.statedTotal)){const c=v.base-hc-pt-ac-od;if(c!==v.statedTotal)e('SUM',`通知の割引後合計 ${yen(v.statedTotal)} と計算結果 ${yen(c)} が一致しません`)}
  return{base:v.base??null,hc:ok?hc:0,net,points:pt,agency:ac,point,prepaid:v.prepaid??null,issues:is};
}
function issues(r,m){
  const v=r.v,o=[];if(r.status==='cancelled')return o;
  const s=(code,msg)=>o.push({code,level:'stop',msg}),w=(code,msg)=>o.push({code,level:'warn',msg});
  ['checkin','nights','guest','adults','rooms','base'].forEach(k=>{if(k==='base'&&r.channel==='macra')return;if(blank(v[k]))s('MISS_'+k,`${FM[k].label}がありません`)});
  if(v.nights<1&&!blank(v.nights)||v.rooms<1&&!blank(v.rooms))s('ZERO','泊数・部屋数を確認してください');
  if(r.channel!=='macra'){if(blank(v.planName)&&blank(v.planCode))s('MISS_plan','プラン名がありません');else if(!plan(r,m))s('PLAN',`未登録のプランです:${v.planName||v.planCode}`)}
  o.push(...rate(r,m).issues);
  if((!blank(v.men)||!blank(v.women))&&!blank(v.adults)&&(v.men||0)+(v.women||0)!==v.adults)w('GEN',`男女内訳(男${v.men??'?'}・女${v.women??'?'})と大人${v.adults}名が合いません`);
  (r.bad||[]).forEach((b,i)=>w('BAD'+i,b));
  if(!blank(v.allergy))w('ALG','アレルギーの記載があります。原文を確認してください');
  if(r.ai)w('AI','AIで読み取った予約です。全項目を原文と見比べてください');
  if(r.afterCancel)w('AFT','取消後に通知が届いています');
  return o.map(x=>({...x,ack:x.level==='warn'&&!!r.ack?.[x.code]}));
}
function confirm(cur,m,by,at){const is=issues(cur,m);if(cur.pending)return{err:'先に変更・取消の内容を確定してください'};if(is.some(i=>i.level==='stop'))return{err:'未解決の項目があります:'+is.find(i=>i.level==='stop').msg};if(is.some(i=>!i.ack))return{err:'確認事項にチェックを入れてください'};const r=clone(cur);r.review='done';log(r,by,at,'内容を確認完了');return{r}}
function stage(r){if(r.status==='cancelled')return['取消済','off'];if(r.pending)return r.pending.kind==='cancel'?['取消確認待ち','bad']:[r.pending.kind==='conflict'?'内容相違':'変更あり','chg'];if(r.review==='hold')return['保留','hold'];if(r.review==='done')return['確認完了','ok'];return['要確認','warn']}
const meals=(r,m)=>plan(r,m)?.meals||(r.channel==='macra'?(r.v.mealPlan||'夕朝食'):'未確認');
const has=(ml,x)=>ml==='夕朝食'||ml===x||ml==='未確認';
/* 割当チェック */
function venueHint(r,all,m){const g=nf(r.v.group);let n=pax(r.v);if(g)all.forEach(x=>{if(x.id!==r.id&&x.status==='active'&&nf(x.v.group)===g&&x.v.checkin===r.v.checkin)n+=pax(x.v)});return{n,kind:n>=7?'小宴会場':'食事処'}}
function checkAssign(r,as,all,m){
  const err=[],warn=[];
  for(const d of nights(r.v)){const a=as[d]||{},rooms=(a.rooms||[]).filter(x=>x.no),t=sd(d);
    if(rooms.length!==r.v.rooms)err.push(`${t} 予約は${r.v.rooms}室ですが、${rooms.length}室が選ばれています`);
    if(new Set(rooms.map(x=>x.no)).size!==rooms.length)err.push(`${t} 同じ部屋が二度選ばれています`);
    const tot=rooms.reduce((s,x)=>s+(+x.pax||0),0),all3=pax(r.v)+(r.v.infants||0);
    if(rooms.length&&tot!==all3)err.push(`${t} 部屋ごとの人数合計${tot}名が、予約の${all3}名と合いません`);
    for(const x of rooms){const rm=(m.rooms||[]).find(q=>q.no===x.no);
      if(!rm){err.push(`${x.no}は部屋マスタにありません`);continue}
      if(+x.pax>rm.cap)err.push(`${t} ${x.no}の定員${rm.cap}名を超えています(${x.pax}名)`);
      if(nf(rm.off).includes(d))err.push(`${t} ${x.no}は使用不可日です`);
      const p=plan(r,m);if(p?.roomType&&rm.type!==p.roomType)warn.push(`${t} ${x.no}は${rm.type}です(プランは${p.roomType})`);
      const o=all.find(q=>q.id!==r.id&&q.status==='active'&&nights(q.v).includes(d)&&(q.assign.nights[d]?.rooms||[]).some(y=>y.no===x.no));
      if(o)err.push(`${t} ${x.no}は${o.v.guest||o.otaNo}様と重複しています`)}
    const ml=meals(r,m);
    for(const[k,l]of[['dinner','夕食'],['breakfast','朝食']]){const e=a[k]||{};
      if(!has(ml,l)){if(e.venue)err.push(`${t} ${l}なしのプランに会場が設定されています`);continue}
      if(!e.venue||!e.time){err.push(`${t} ${l}の会場・時間が未設定です`);continue}
      const vn=(m.venues||[]).find(q=>q.name===e.venue);if(!vn){err.push(`${e.venue}は会場マスタにありません`);continue}
      let sum=pax(r.v);all.forEach(q=>{if(q.id!==r.id&&q.status==='active'&&nights(q.v).includes(d)){const z=q.assign.nights[d]?.[k];if(z&&z.venue===e.venue&&z.time===e.time){sum+=pax(q.v);if(z.table&&e.table&&z.table===e.table)err.push(`${t} ${l} ${e.venue}の卓「${e.table}」は${q.v.guest}様と重複しています`)}}});
      if(sum>vn.cap)err.push(`${t} ${l} ${e.venue} ${e.time}は定員${vn.cap}名を超えます(合計${sum}名)`);
      if(k==='dinner'){const h=venueHint(r,all,m);if(vn.kind!==h.kind)warn.push(`${t} ${h.n}名の基本ルールは${h.kind}です`)}}
  }
  return{err,warn:[...new Set(warn)]};
}
const aState=r=>r.assign.confirmed?['割当済','ok']:r.assign.recheck?['再確認','chg']:Object.keys(r.assign.nights).length?['割当中','warn']:['未割当','none'];
const roomTxt=(r,d)=>{const a=r.assign.nights[d];return a?.rooms?.filter(x=>x.no).map(x=>x.no).join('・')||'未割当'};
const mealTxt=e=>e?.venue?`${e.venue}${e.table?' '+e.table:''} ${e.time||'時間未設定'}`:'未設定';
/* 帳票・マクラの「版」は出力時の内容と現在の内容の比較で判定する */
function cardFields(r,m){
  const v=r.v,p=plan(r,m),q=rate(r,m),ns=nights(v),u=x=>blank(x)?'未確認':String(x);
  const per=f=>{const t=ns.map(d=>f(d));return!t.length?'未割当':new Set(t).size===1?t[0]:ns.map((d,i)=>sd(d)+' '+t[i]).join('\n')};
  return[['宿泊日',jd(v.checkin)+(v.nights?` ${v.nights}泊`:' 泊数未確認')],['代表者',u(v.guest)+(v.guest?' 様':'')],['電話',u(v.phone)],['住所',u(v.address)],
  ['人数・部屋数',`大人${v.adults??'?'}名${!blank(v.men)||!blank(v.women)?`(男${v.men??'?'}・女${v.women??'?'})`:''}${v.children?` 子供${v.children}名`:''}${v.infants?` 幼児${v.infants}名`:''} ${v.rooms??'?'}室`],
  ['到着予定',u(v.arrival)],['交通手段',u(v.transport)],['販売経路',chName(r.channel)],['予約番号',r.otaNo],['マクラID',u(r.macraId)],
  ['プラン',p?.inName||v.planName||'未確認'],['料理',p?.course||'要確認'],['食事条件',meals(r,m)],['部屋タイプ',p?.roomType||v.otaRoom||'要確認'],
  ['部屋番号',per(d=>roomTxt(r,d))+(r.assign.confirmed||!Object.keys(r.assign.nights).length?'':'(未確定)')],
  ['希望食事時間',u(v.mealWish)],['確定夕食',per(d=>mealTxt(r.assign.nights[d]?.dinner))],['確定朝食',per(d=>mealTxt(r.assign.nights[d]?.breakfast))],
  ['元の宿泊代',yen(v.base)],['宿クーポン',yen(v.hotelCoupon||0)],['館内処理後の宿泊代',q.issues.length?'要確認':yen(q.net)],['ポイント',yen(q.point)],['ポイント内訳',`ポイント${yen(q.points)} / 旅行会社クーポン${yen(q.agency)}`],['事前決済額',blank(v.prepaid)?'なし・未確認':yen(v.prepaid)],['支払方法',u(v.payMethod)],
  ['要望',v.request||'なし'],['アレルギー',v.allergy||'記載なし'],['担当メモ',v.memo||'']];
}
const snap=(r,m)=>r.status+'|'+JSON.stringify(cardFields(r,m));
function cardState(r,m){if(!r.card)return['未出力','none'];return r.card.snap===hash(snap(r,m))?[`出力済 改訂${r.card.rev}`,'ok']:['再出力','chg']}
function printed(cur,m,by,at){const r=clone(cur);r.card={rev:(r.card?.rev||0)+1,at,by,snap:hash(snap(r,m)),fields:cardFields(r,m)};log(r,by,at,`予約カードを出力(改訂${r.card.rev})`);return r}
function cardDiff(r,m){if(!r.card?.fields)return[];const o=Object.fromEntries(r.card.fields);return cardFields(r,m).filter(([k,v])=>o[k]!==v).map(([k,v])=>({k,from:o[k]||'',to:v}))}
const MK=['部屋番号','確定夕食','確定朝食','料理','部屋タイプ','到着予定','交通手段','館内処理後の宿泊代','ポイント','事前決済額','要望','アレルギー'];
const macraItems=(r,m)=>{const o=Object.fromEntries(cardFields(r,m));return MK.map(k=>[k,o[k]])};
const msnap=(r,m)=>hash(JSON.stringify(macraItems(r,m)));
function macraState(r,m){const x=r.macra;if(!x||x.st==='none')return['未反映','none'];if(x.snap!==msnap(r,m))return['再反映','chg'];return{checking:['結果確認待ち','warn'],done:['反映済','ok'],fail:['失敗・不明','bad']}[x.st]}
function macraSet(cur,m,st,by,at){const r=clone(cur);r.macra={st,snap:msnap(r,m),at,by};log(r,by,at,'マクラ反映:'+({checking:'入力した(確認待ち)',done:'反映を確認',fail:'失敗・成功不明',none:'未反映に戻す'}[st]));return r}
function sheet(d,all,m){
  const act=all.filter(r=>r.status==='active'),stay=act.filter(r=>nights(r.v).includes(d)),bf=act.filter(r=>nights(r.v).includes(addD(d,-1)));
  const first=r=>roomTxt(r,d);
  const rows=stay.map(r=>({r,room:first(r),a:r.assign.nights[d]||{},p:plan(r,m),ml:meals(r,m)})).sort((a,b)=>a.room.localeCompare(b.room,'ja',{numeric:true}));
  const sum=(l,f)=>l.reduce((s,r)=>s+f(r),0),V=(l,k)=>sum(l,r=>r.v[k]||0);
  const din=rows.filter(x=>has(x.ml,'夕食')).map(x=>x.r),bfr=bf.filter(r=>has(meals(r,m),'朝食'));
  const ck=[];rows.forEach(({r,ml})=>{const g=(r.v.guest||r.otaNo)+'様',a=(t)=>ck.push({id:r.id,msg:g+':'+t});const st=stage(r);if(st[1]!=='ok')a('予約内容が'+st[0]);if(!r.assign.confirmed)a('部屋・会場が'+aState(r)[0]);if(ml==='未確認')a('食事条件が未確認');const ms=macraState(r,m);if(ms[1]!=='ok')a('マクラが'+ms[0]);const cs=cardState(r,m);if(cs[0]==='再出力')a('予約カードの再出力が必要')});
  const courses={};rows.filter(x=>has(x.ml,'夕食')).forEach(x=>{const k=x.p?.course||'要確認';courses[k]=(courses[k]||0)+pax(x.r.v)});
  return{d,rows,bf:bfr,ck,courses,tot:{groups:stay.length,rooms:V(stay,'rooms'),adults:V(stay,'adults'),children:V(stay,'children'),infants:V(stay,'infants'),dinner:sum(din,r=>pax(r.v)),breakfast:sum(bfr,r=>pax(r.v)),inn:stay.filter(r=>r.v.checkin===d).length,out:bf.filter(r=>!stay.includes(r)).length}};
}
const sheetSnap=(s,m)=>{const o={};[...s.rows.map(x=>x.r),...s.bf].forEach(r=>{o[r.id]={h:hash(snap(r,m)),g:r.v.guest||r.otaNo}});return o};
function sheetDiff(old,s,m){const now=sheetSnap(s,m),o=[];if(!old)return o;for(const k in now)if(!old[k])o.push({id:k,g:now[k].g,t:'追加'});else if(old[k].h!==now[k].h)o.push({id:k,g:now[k].g,t:'変更'});for(const k in old)if(!now[k])o.push({id:k,g:old[k].g,t:'対象外(取消・日程変更)'});return o}
function csv(t){const R=[];let r=[],c='',q=false;t=t.replace(/^﻿/,'');for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===','){r.push(c);c=''}else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;r.push(c);R.push(r);r=[];c=''}else c+=x}if(c||r.length){r.push(c);R.push(r)}return R.filter(r=>r.some(x=>x.trim()))}
function csvNotices(t,source){const R=csv(t);if(R.length<2)return[];const h=R[0];return R.slice(1).map(r=>parse(h.map((k,i)=>`${nf(k)}:${(r[i]||'').replace(/\r?\n/g,' ')}`).join('\n'),{source}))}
function reconcile(ns,all){const o=[],seen=new Set,hit=n=>all.find(r=>n.macraId&&r.macraId===n.macraId||n.otaNo&&r.otaNo===n.otaNo&&(!n.channel||r.channel===n.channel));
  const dates=ns.map(n=>n.f.checkin).filter(Boolean).sort();
  ns.forEach(n=>{const r=hit(n),name=n.f.guest||n.otaNo||n.macraId||'不明';if(!r){o.push({t:'システムに未登録',g:name,msg:'マクラにあり、システムにありません'});return}
    if(seen.has(r.id))o.push({t:'重複候補',g:name,id:r.id,msg:'マクラの一覧に同じ予約が二度あります'});seen.add(r.id);
    if(r.status==='cancelled')o.push({t:'状態の相違',g:name,id:r.id,msg:'システムでは取消済みです'});
    ['checkin','nights','adults','children','rooms'].forEach(k=>{if(!blank(n.f[k])&&(r.v[k]??0)!==n.f[k])o.push({t:'内容の相違',g:name,id:r.id,msg:`${FM[k].label}:システム ${r.v[k]??'空欄'} / マクラ ${n.f[k]}`})})});
  if(dates.length)all.filter(r=>r.status==='active'&&r.v.checkin>=dates[0]&&r.v.checkin<=dates[dates.length-1]&&!seen.has(r.id)).forEach(r=>o.push({t:'マクラに見当たらない',g:r.v.guest,id:r.id,msg:'取消とは断定できません。取得範囲・連携遅れ・取消を確認してください'}));
  return{list:o,matched:seen.size,total:ns.length}}
root.Core={CH,F,FM,chName,findCh,nf,num,date,time,dt,addD,iso,wd,jd,sd,yen,blank,cast,nights,pax,clone,hash,rid,parse,nhash,splitNotices,noticeProblem,log,ingest,applyPending,rejectPending,edit,plan,rate,issues,confirm,stage,meals,has,venueHint,checkAssign,aState,roomTxt,mealTxt,cardFields,cardState,printed,cardDiff,macraItems,macraState,macraSet,sheet,sheetSnap,sheetDiff,csv,csvNotices,reconcile};
if(typeof module!=='undefined')module.exports=root.Core;
})(typeof window!=='undefined'?window:globalThis);
