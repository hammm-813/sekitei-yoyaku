# site/ から、サーバー不要のデモページ docs/index.html を作る
import re, pathlib
root = pathlib.Path(__file__).parent
h = (root/'site/index.html').read_text()
START = """async start(){
    const C=window.Core,K='sekitei-demo2',seed=()=>{const s=window.Sample.make(C.iso(new Date()),C,true);localStorage.setItem(K,JSON.stringify({m:{...s.masters,id:'masters',rev:1},res:Object.fromEntries(s.res.map(r=>[r.id,r])),sheets:{},held:{}}))};
    try{if(!localStorage.getItem(K))seed()}catch{}
    const b=document.createElement('button');b.className='b';b.style.cssText='background:none;color:inherit;margin:8px 10px;min-height:36px;padding:4px 10px';b.textContent='デモを最初に戻す';b.onclick=()=>{try{seed()}catch{}history.replaceState(null,'',location.pathname);location.reload()};document.getElementById('me').append(b);
    return{db:null,user:null};
"""
def js(m):
    s = (root/'site'/m.group(1)).read_text()
    if m.group(1) == 'backend.js':
        assert 'async start(){\n' in s; s = s.replace('async start(){\n', START, 1)
    if m.group(1) == 'app.js':
        s = s.replace("'sekitei'", "'sekitei-demo2'").replace("app:'sekitei-demo2'", "app:'sekitei'").replace("app!=='sekitei-demo2'", "app!=='sekitei'")
        for x, y in [(',.pdf"', '"'), ('CSV・テキスト・文字入りのPDFを選びます', 'CSV・テキストを選びます'), ('画像だけのFAX PDFは自動で読み取れません。内容を本文欄に入力してください。', 'デモではPDFの読み込みは使えません。'), ('お試し表示です。データはこのブラウザだけに保存されます。', 'デモ版です。入力内容はこのブラウザだけに保存されます。')]:
            assert x in s, x; s = s.replace(x, y)
    assert '</script' not in s
    return '<script>' + s + '</script>'
h = re.sub(r'<script src="([^"]+)"></script>', js, h)
h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex,nofollow">', 1)
(root/'docs/index.html').write_text(h)
