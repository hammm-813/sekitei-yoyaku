/* 帳票の描画とPDF化。画面プレビューと印刷PDFは同じ描画を使う */
(function(){
const C=window.Core,FONT='"Hiragino Sans","Yu Gothic","Meiryo","Noto Sans JP","Noto Sans CJK JP",sans-serif';
function page(w,h,px){const c=document.createElement('canvas');c.width=px;c.height=Math.round(px*h/w);const x=c.getContext('2d');x.scale(px/w,px/w);x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#111';x.strokeStyle='#333';x.textBaseline='top';return{c,x}}
function wrap(x,t,w){const o=[];for(const p of String(t).split('\n')){let l='';for(const ch of p){if(x.measureText(l+ch).width>w&&l){o.push(l);l=ch}else l+=ch}o.push(l)}return o}
function text(x,t,X,Y,w,h,size,opt={}){ // 枠に収まるまで縮め、それでも溢れる場合は「…」で示す
  let s=size,ls;for(;;){x.font=(opt.b?'700 ':'400 ')+s+'px '+FONT;ls=wrap(x,t,w);if(ls.length*s*1.3<=h||s<=(opt.min||2.2))break;s-=.2}
  const max=Math.max(1,Math.floor(h/(s*1.3)));let cut=false;if(ls.length>max){ls=ls.slice(0,max);ls[max-1]=ls[max-1].slice(0,-5)+'…続きあり';cut=true}
  const y0=opt.mid?Y+(h-ls.length*s*1.3)/2+s*.15:Y;ls.forEach((l,i)=>{x.textAlign=opt.al||'left';x.fillText(l,opt.al==='right'?X+w:opt.al==='center'?X+w/2:X,y0+i*s*1.3)});x.textAlign='left';return cut}
function card(r,m,rev,at,px=1400){
  const W=148,H=210,{c,x}=page(W,H,px),f=Object.fromEntries(C.cardFields(r,m)),st=C.stage(r),L=8,w=W-16;
  text(x,'予約カード',L,8,60,9,6.5,{b:1});text(x,'ホテル石庭',L+42,10,40,6,3.6);
  text(x,`改訂 ${String(rev).padStart(2,'0')}  ${at} 作成`,L,9,w,4,2.8,{al:'right'});text(x,`通知 ${r.noticeAt||'日時なし'}  マクラ ${C.macraState(r,m)[0]}`,L,13,w,4,2.8,{al:'right'});
  if(st[1]!=='ok'){x.fillStyle='#111';x.fillRect(L,18,w,6);x.fillStyle='#fff';text(x,`未確定 ${st[0]} このカードの内容は確定していません`,L,18,w,6,3.4,{b:1,al:'center',mid:1});x.fillStyle='#111'}
  let y=26;const row=(h,cells)=>{let X=L;for(const[k,frac,big]of cells){const cw=w*frac;x.lineWidth=.25;x.strokeRect(X,y,cw,h);x.fillStyle='#555';text(x,k,X+1.2,y+.9,cw-2,3,2.5);x.fillStyle='#111';text(x,f[k]??'',X+1.5,y+4.2,cw-3,h-4.8,big||4,{b:!!big,mid:1});X+=cw}y+=h};
  row(14,[['宿泊日',.62,6],['到着予定',.38,6]]);row(14,[['代表者',.62,6],['人数・部屋数',.38]]);row(10,[['電話',.34],['住所',.66]]);row(10,[['販売経路',.3],['予約番号',.4],['マクラID',.3]]);
  row(12,[['プラン',.6],['交通手段',.4]]);row(13,[['料理',.34,5],['食事条件',.26],['部屋タイプ',.4,5]]);row(13,[['部屋番号',.4,5.5],['希望食事時間',.6]]);row(14,[['確定夕食',.5],['確定朝食',.5]]);
  row(13,[['元の宿泊代',.3],['宿クーポン',.3],['館内処理後の宿泊代',.4,5.5]]);row(13,[['ポイント',.26,4.6],['ポイント内訳',.44],['事前決済額',.3,4.6]]);row(9,[['支払方法',1]]);row(14,[['アレルギー',1]]);row(15,[['要望',1]]);row(H-8-y,[['担当メモ',1]]);
  return c}
function sheet(s,m,kind,rev,at,px=2000){
  const W=297,H=210,per=kind==='kitchen'?13:12,pages=[],rows=s.rows,tot=s.tot,np=Math.max(1,Math.ceil(rows.length/per));
  const g=r=>(r.v.guest||r.otaNo)+' 様',P=r=>`大${r.v.adults??'?'}`+(r.v.children?` 子${r.v.children}`:'')+(r.v.infants?` 幼${r.v.infants}`:''),alg=r=>r.v.allergy?`【アレルギー${r.ack?.ALG?'確認済':'未確認'}】${r.v.allergy}`:'';
  const un=r=>C.stage(r)[1]!=='ok'||!r.assign.confirmed?'※未確定 ':'';
  const cols=kind==='kitchen'?[['部屋',24,a=>a.room],['お名前',44,a=>un(a.r)+g(a.r)],['人数',30,a=>P(a.r)],['料理',34,a=>C.has(a.ml,'夕食')?a.p?.course||'要確認':'夕食なし'],['夕食',50,a=>C.has(a.ml,'夕食')?C.mealTxt(a.a.dinner):'なし'],['アレルギー(原文)・確認状況',97,a=>alg(a.r)]]
  :[['部屋',22,a=>a.room],['お名前',40,a=>un(a.r)+g(a.r)],['経路',27,a=>C.chName(a.r.channel)],['人数',24,a=>P(a.r)],['泊',11,a=>`${C.nights(a.r.v).indexOf(s.d)+1}/${a.r.v.nights}`],['到着',17,a=>a.r.v.checkin===s.d?a.r.v.arrival||'未確認':'連泊'],['料理',24,a=>a.p?.course||(C.has(a.ml,'夕食')?'要確認':'なし')],['夕食',38,a=>C.has(a.ml,'夕食')?C.mealTxt(a.a.dinner):'なし'],['注意事項',76,a=>[alg(a.r),a.r.v.request,a.r.v.transport,a.r.v.memo].filter(Boolean).join(' / ')]];
  const total=np+(s.bf.length?1:0);
  for(let p=0;p<np;p++){const{c,x}=page(W,H,px);head(x,p+1,total);let y=35;const L=9;let X=L;x.fillStyle='#e6e6e2';x.fillRect(L,y,279,7);x.fillStyle='#111';cols.forEach(([k,w])=>{x.lineWidth=.25;x.strokeRect(X,y,w,7);text(x,k,X+1,y,w-2,7,3.2,{b:1,mid:1});X+=w});y+=7;
    const h=(H-12-y)/per;rows.slice(p*per,p*per+per).forEach(a=>{X=L;cols.forEach(([k,w,f],i)=>{x.strokeRect(X,y,w,h);text(x,f(a)||'',X+1,y+.6,w-2,h-1,i<2?4.2:3.5,{b:i<2,mid:1});X+=w});y+=h});if(!rows.length)text(x,'この日の宿泊はありません',L,y+10,279,10,5,{al:'center'});pages.push(c)}
  if(s.bf.length){const{c,x}=page(W,H,px);head(x,total,total);text(x,`朝食(${C.sd(s.d)}の朝) ${tot.breakfast}名分`,9,36,200,7,5,{b:1});let y=46;const n=Math.max(1,s.bf.length),h=Math.min(12,150/n);s.bf.forEach(r=>{const e=r.assign.nights[C.addD(s.d,-1)];[[40,C.roomTxt(r,C.addD(s.d,-1))],[60,g(r)],[40,P(r)],[60,C.mealTxt(e?.breakfast)],[79,alg(r)]].reduce((X,[w,t])=>{x.lineWidth=.25;x.strokeRect(X,y,w,h);text(x,t,X+1,y,w-2,h,4,{mid:1});return X+w},9);y+=h});pages.push(c)}
  function head(x,p,n){text(x,`${kind==='kitchen'?'厨房用':''}予定表  ${C.jd(s.d)}`,9,8,170,9,7,{b:1});text(x,`改訂 ${String(rev).padStart(2,'0')}  ${at} 作成  ${p}/${n}ページ`,9,9,279,5,3.2,{al:'right'});
    const t=kind==='kitchen'?`夕食 ${tot.dinner}名  朝食 ${tot.breakfast}名  料理 ${Object.entries(s.courses).map(([k,v])=>`${k}:${v}名`).join(' ')||'なし'}`:`宿泊 ${tot.groups}組 ${tot.rooms}室  大人${tot.adults} 子供${tot.children} 幼児${tot.infants}  到着${tot.inn}組 出発${tot.out}組  夕食${tot.dinner}名 朝食${tot.breakfast}名`;
    text(x,t,9,19,279,6,4.2,{b:1});if(s.ck.length)text(x,`未確定・未反映が${s.ck.length}件あります`,9,26,279,5,3.6)}
  return pages}
async function pdf(canvases,wmm,hmm){
  const enc=new TextEncoder,parts=[],off=[];let len=0;const add=b=>{if(typeof b==='string')b=enc.encode(b);parts.push(b);len+=b.length},obj=(n,f)=>{off[n]=len;add(n+' 0 obj\n');f();add('\nendobj\n')};
  const W=(wmm*72/25.4).toFixed(2),H=(hmm*72/25.4).toFixed(2),N=canvases.length;add('%PDF-1.4\n');
  obj(1,()=>add('<</Type/Catalog/Pages 2 0 R>>'));obj(2,()=>add(`<</Type/Pages/Count ${N}/Kids[${canvases.map((_,i)=>3+i*3+' 0 R').join(' ')}]>>`));
  for(let i=0;i<N;i++){const b=new Uint8Array(await(await new Promise(r=>canvases[i].toBlob(r,'image/jpeg',.9))).arrayBuffer()),k=3+i*3,cs=`q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(k,()=>add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${k+2} 0 R>>>>/Contents ${k+1} 0 R>>`));obj(k+1,()=>add(`<</Length ${cs.length}>>stream\n${cs}\nendstream`));
    obj(k+2,()=>{add(`<</Type/XObject/Subtype/Image/Width ${canvases[i].width}/Height ${canvases[i].height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>stream\n`);add(b);add('\nendstream')})}
  const x=len,n=3+N*3;add(`xref\n0 ${n}\n0000000000 65535 f \n`);for(let i=1;i<n;i++)add(String(off[i]).padStart(10,'0')+' 00000 n \n');add(`trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}
window.Print={card,sheet,pdf};
})();
