/* 説明用データ。実在の予約・プラン・部屋ではない */
(function(root){
function make(today,C,full){
const D=n=>C.addD(today,n),T=(n,t)=>D(n)+' '+t;
const masters={
plans:[['rakuten','R-101','【記念日】会席プラン','記念日会席','料理A','和室'],['jalan','J-201','選べる会席プラン','会席スタンダード','料理A','和室'],['booking','','Dinner and Breakfast Plan','会席スタンダード','料理A','和室'],['yahoo','Y-11','グループ歓迎プラン','グループ会席','料理B','特別室'],['rurubu','','春夏秋冬 会席プラン','会席スタンダード','料理A','和室'],['knt','K-7','家族旅行プラン','ファミリー','料理C','和室'],['yukoyuko','YK-3','平日お得プラン','平日会席','料理C','和室'],['hp','','朝食付きプラン','朝食付き','なし','和洋室']].map(([channel,code,name,inName,course,roomType],i)=>({channel,code,name,inName,course,roomType,meals:i===7?'朝食':'夕朝食',from:'',to:''})),
rooms:[['201','和室',5],['202','和室',5],['203','和室',5],['205','和室',4],['301','和洋室',4],['302','和洋室',4],['501','特別室',8],['502','特別室',8]].map(([no,type,cap],i)=>({no,type,cap,off:i===3?D(2):''})),
venues:[{name:'食事処',kind:'食事処',cap:24,slots:'18:00,18:30,19:00,7:30,8:00'},{name:'小宴会場 松',kind:'小宴会場',cap:20,slots:'18:00,18:30,19:00,7:30,8:00'},{name:'小宴会場 竹',kind:'小宴会場',cap:12,slots:'18:00,18:30,19:00'}],
settings:{hotelCouponChannels:['rakuten','jalan'],paper:'A5'}};
const n=(o,ex='')=>Object.entries(o).map(([k,v])=>k+':'+v).join('\n')+(ex?'\n'+ex:'');
const base=(ch,no,type,at,o)=>n({通知種別:type,販売経路:ch,予約番号:no,通知日時:at,...o});
const texts=[
base('楽天トラベル','RKT-900101','新規予約',T(-3,'10:12'),{チェックイン日:D(2),泊数:1,代表者:'サンプルA',電話:'000-0000-0001',住所:'説明用住所1',大人:2,男性:1,女性:1,部屋数:1,プランコード:'R-101',プラン名:'【記念日】会席プラン',宿泊料金:'46,000円',クーポン割引:'2,000円',ポイント利用:'1,500',到着予定時刻:'15:30',支払方法:'現地払い',要望:'結婚記念日です。'}),
base('じゃらん','JLN-900202','新規予約',T(-4,'18:40'),{チェックイン日:D(1),泊数:1,代表者:'サンプルB',電話:'000-0000-0002',大人:4,男性:2,女性:2,部屋数:1,プランコード:'J-201',プラン名:'選べる会席プラン',宿泊料金:'54,000円',宿クーポン:'5,400円',割引後合計:'48,600円',到着予定時刻:'16:30',交通手段:'自家用車',夕食希望時間:'18:30',支払方法:'現地払い',マクラID:'MC-4002'}),
base('Booking.com','BKG-900303','新規予約',T(-5,'09:00'),{チェックイン日:D(1),泊数:2,代表者:'サンプルC',電話:'000-0000-0003',大人:2,部屋数:1,プラン名:'Dinner and Breakfast Plan',宿泊料金:'88,000円',事前決済額:'88,000円',到着予定時刻:'16:30',支払方法:'オンライン決済'}),
base('Yahoo!トラベル','YHO-900404','新規予約',T(-2,'21:05'),{チェックイン日:D(1),泊数:1,代表者:'サンプルD',電話:'000-0000-0004',大人:7,男性:4,女性:3,部屋数:1,プランコード:'Y-11',プラン名:'グループ歓迎プラン',宿泊料金:'126,000円',旅行会社クーポン:'6,000円',ポイント利用:'2,000',割引後合計:'118,000円',到着予定時刻:'15:00',交通手段:'送迎希望',支払方法:'現地払い'}),
base('Agoda','AGD-900505','新規予約',T(-1,'07:30'),{チェックイン日:D(2),泊数:1,代表者:'SAMPLE E',大人:2,部屋数:1,プラン名:'Special Winter Stay',宿泊料金:'39,800円',支払方法:'オンライン決済',事前決済額:'39,800円'}),
base('ゆこゆこ','YKY-900606','新規予約',T(-6,'13:00'),{チェックイン日:D(2),泊数:1,代表者:'サンプルF',電話:'000-0000-0006',大人:2,部屋数:1,プランコード:'YK-3',プラン名:'平日お得プラン',宿泊料金:'24,000円',支払方法:'現地払い'}),
base('るるぶトラベル','RRB-900707','新規予約',T(-2,'11:20'),{チェックイン日:D(1),泊数:1,代表者:'サンプルG',電話:'000-0000-0007',大人:3,男性:1,女性:1,部屋数:1,プラン名:'春夏秋冬 会席プラン',宿泊料金:'57,000円',到着予定時刻:'17:00',支払方法:'現地払い',アレルギー:'えび、かに(1名)'}),
base('近畿日本ツーリスト','KNT-900808','新規予約',T(-7,'15:45'),{チェックイン日:D(1),泊数:2,代表者:'サンプルH',電話:'000-0000-0008',大人:4,子供:2,幼児:1,部屋数:2,プランコード:'K-7',プラン名:'家族旅行プラン',宿泊料金:'152,000円',支払方法:'クーポン精算',到着予定時刻:'14:30',要望:'2部屋は近くを希望'}),
base('直予約','MC-5001','新規予約',T(-9,'10:00'),{チェックイン日:D(1),泊数:1,代表者:'サンプルI',大人:2,部屋数:1,マクラID:'MC-5001',要望:'常連様'}),
base('公式HP','HP-901010','新規予約',T(-1,'20:10'),{チェックイン日:D(3),泊数:1,代表者:'サンプルJ',電話:'000-0000-0010',大人:2,部屋数:1,プラン名:'朝食付きプラン',宿泊料金:'28,000円',支払方法:'現地払い'}),
base('Booking.com','BKG-900303','変更',T(-1,'12:30'),{到着予定時刻:'17:30'}),
base('ゆこゆこ','YKY-900606','取消',T(-1,'16:00'),{})];
const at=T(0,'08:00'),S={};let r;
const go=t=>{const p=C.parse(t,{source:/BKG|YHO|RKT|AGD/.test(t)?'メール':'FAX'});const id=C.rid(p.channel,p.otaNo);const x=C.ingest(S[id],p,'',at);if(x.r)S[id]=x.r};
texts.slice(0,10).forEach(go);
const id=q=>Object.keys(S).find(k=>k.includes(q));
['JLN','BKG','YHO','KNT','MC-','YKY'].forEach(q=>{const c=C.confirm(S[id(q)],masters,'',at);if(c.r)S[id(q)]=c.r});
const put=(q,rooms,v,t)=>{const x=S[id(q)];C.nights(x.v).forEach(d=>x.assign.nights[d]={rooms,dinner:{venue:v,time:t,table:''},breakfast:{venue:'食事処',time:'08:00',table:''}});x.assign.confirmed=true;x.assign.at=at;C.log(x,'',at,'部屋・会場を確定')};
put('JLN',[{no:'201',pax:4}],'食事処','18:30');put('BKG',[{no:'202',pax:2}],'食事処','18:00');put('MC-',[{no:'301',pax:2}],'食事処','18:30');
['JLN','BKG'].forEach(q=>{S[id(q)]=C.printed(S[id(q)],masters,'',at)});S[id('JLN')]=C.macraSet(S[id('JLN')],masters,'done','',at);
texts.slice(10).forEach(go);
if(full){ // 仮台帳の見え方を確かめるための70室と直予約(すべて架空)
 const ex=Object.fromEntries(masters.rooms.map(r=>[r.no,r])),rooms=[];
 for(let f=2;f<=6;f++)for(let i=1;i<=14;i++){const no=f+String(i).padStart(2,'0');rooms.push(ex[no]||{no,type:f===3?'和洋室':'和室',cap:f===3?4:5,off:'',note:no==='614'?'宴会向け':''})}
 masters.rooms=rooms;masters.venues[0].cap=100;
 ['小宴会場 梅','中宴会場','大広間1','大広間2','大広間3'].forEach((name,i)=>masters.venues.push({name,kind:'小宴会場',cap:[16,40,60,60,60][i],slots:'18:00,18:30,19:00'}));
 masters.plans.push(...[['直予約 2食付','料理A','夕朝食'],['直予約 朝食付','なし','朝食']].map(([name,course,meals])=>({channel:'macra',code:'',name,inName:name,course,roomType:'和室',meals,from:'',to:''})));
 const nos=['204','206','207','208','210','401','402','403','404','405','406','408','409','411','412','601','602','603','605','606','608','609','611','613'];
 nos.forEach((no,i)=>{const eat=i%5!==4,n=2+(i*7)%3,mc='MC-6'+String(i+1).padStart(3,'0');
  const p=C.parse(base('直予約',mc,'新規予約',T(-10,'10:00'),{チェックイン日:D(1),泊数:i%6===0?2:1,代表者:'架空'+String(i+1).padStart(2,'0'),大人:n,部屋数:1,マクラID:mc,プラン名:eat?'直予約 2食付':'直予約 朝食付'}),{source:'直接登録'}),k=C.rid(p.channel,p.otaNo);
  let x=C.confirm(C.ingest(null,p,'',at).r,masters,'',at).r;const bf={venue:'食事処',time:i%2?'08:00':'07:30',table:''};
  C.nights(x.v).forEach(d=>x.assign.nights[d]={rooms:[{no,pax:n}],...(eat?{dinner:{venue:'食事処',time:['18:00','18:30','19:00'][i%3],table:''}}:{}),breakfast:bf});x.assign.confirmed=true;
  x=C.macraSet(C.printed(x,masters,'',at),masters,'done','',at);S[k]=x})}
Object.values(S).forEach(x=>x.demo=true);
return{masters,res:Object.values(S),text:texts[3].replace('YHO-900404','YHO-901111').replace('サンプルD','サンプルK').replace(/大人:7\n男性:4\n女性:3/,'大人:2')};
}
root.Sample={make};if(typeof module!=='undefined')module.exports=root.Sample;
})(typeof window!=='undefined'?window:globalThis);
