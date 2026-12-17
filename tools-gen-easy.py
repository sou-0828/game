import pathlib
root = pathlib.Path(__file__).parent

def page(dir, title, style, note, script):
    html = f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<link rel="stylesheet" href="../shared/ui.css">
<style>{style}</style>
</head>
<body>
<main>
<a class="back" href="../">← ゲームメニュー</a>
<h1>{title}</h1>
<div id="status"></div>
<div id="board"></div>
<div id="panel" class="panel"></div>
<p class="note">{note}</p>
</main>
<script src="https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js"></script>
<script src="../shared/net.js"></script>
<script>
{script}
</script>
</body>
</html>
"""
    d = root / dir
    d.mkdir(exist_ok=True)
    (d / "index.html").write_text(html)
    print(dir, len(html))

# ---------- マンカラ ----------
page("mancala", "マンカラ", """
#board{width:min(560px,100%)}
.row{display:grid;grid-template-columns:64px repeat(6,1fr) 64px;gap:6px;align-items:stretch}
.pit{min-height:74px;border-radius:16px;background:#ffffff12;border:1px solid #ffffff26;color:#fff;font-size:24px;font-weight:800}
.pit small{display:block;font-size:11px;color:#c9d2ea;font-weight:400}
.pit.store{background:#ffd23f26;border-color:#ffd23f66}
.pit.mine:not(:disabled):hover{background:#ffffff26}
.pit:disabled{opacity:1}
""", "自分の穴を選ぶと石を1つずつ配る。自分の倉庫で止まればもう一回、空の穴で止まれば向かいの石を取れる。倉庫の石が多い方の勝ち。", r"""
GameApp({
  id:'man',
  newState:()=>({pits:[4,4,4,4,4,4,0,4,4,4,4,4,4,0],turn:0,over:false,win:null}),
  apply(s,p,m){
    const base=p*7;
    if(m<base||m>base+5||s.pits[m]===0)return false;
    let stones=s.pits[m];s.pits[m]=0;let i=m;
    while(stones>0){i=(i+1)%14;if(i===(1-p)*7+6)continue;s.pits[i]++;stones--;}
    const myStore=base+6;
    if(i!==myStore){
      if(i>=base&&i<base+6&&s.pits[i]===1){
        const opp=12-i;
        if(s.pits[opp]>0){s.pits[myStore]+=s.pits[opp]+1;s.pits[opp]=0;s.pits[i]=0;}
      }
      s.turn=1-p;
    }
    const side0=s.pits.slice(0,6).reduce((a,b)=>a+b,0);
    const side1=s.pits.slice(7,13).reduce((a,b)=>a+b,0);
    if(side0===0||side1===0){
      s.pits[6]+=side0;s.pits[13]+=side1;
      for(let j=0;j<6;j++){s.pits[j]=0;s.pits[7+j]=0;}
      s.over=true;s.win=s.pits[6]===s.pits[13]?-1:(s.pits[6]>s.pits[13]?0:1);
    }
    return true;
  },
  cpuMove(s,level){
    const ms=[7,8,9,10,11,12].filter(i=>s.pits[i]>0);
    if(level===0&&Math.random()<0.7)return ms[Math.random()*ms.length|0];
    const sim=(st,p,m)=>{const c=JSON.parse(JSON.stringify(st));
      // apply相当を再利用するため一時的にcfg経由は使わず手動複製
      return c;};
    const score=m=>{
      const c={pits:[...s.pits],turn:1,over:false,win:null};
      // applyを直接呼ぶ
      this._a(c,1,m);
      return c.pits[13]*2-c.pits[6]+(c.turn===1?3:0)+Math.random()*(level===1?4:0.5);
    };
    return ms.map(m=>({m,v:score(m)})).sort((a,b)=>b.v-a.v)[0].m;
  },
  status(s,me,mode){
    if(s.over)return (s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち'))+'（倉庫 '+s.pits[me*7+6]+' - '+s.pits[(1-me)*7+6]+'）';
    return (s.turn===me?'あなたの番':'相手の番')+'　倉庫 あなた '+s.pits[me*7+6]+' - 相手 '+s.pits[(1-me)*7+6];
  },
  render(el,s,me,mode,onCell){
    const pit=(i,label)=>{
      const mine=i>=me*7&&i<me*7+6;
      return '<button class="pit '+(i%7===6?'store':'')+(mine?' mine':'')+'" data-i="'+i+'" '+
        (mine&&s.turn===me&&!s.over&&s.pits[i]>0?'':'disabled')+'><small>'+label+'</small>'+s.pits[i]+'</button>';
    };
    const top=[13,12,11,10,9,8,7],bottom=[6,0,1,2,3,4,5];
    // 相手側を上、自分側を下に表示（me=1のときは入れ替え）
    const oppRow=me===0?[13,12,11,10,9,8,7]:[6,5,4,3,2,1,0];
    const myRow=me===0?[6,0,1,2,3,4,5]:[13,7,8,9,10,11,12];
    const label=i=>i%7===6?(i===me*7+6?'あなたの倉庫':'相手の倉庫'):'';
    el.innerHTML='<div class="row">'+oppRow.map(i=>pit(i,label(i))).join('')+'</div>'+
      '<div class="row" style="margin-top:6px">'+myRow.map(i=>pit(i,label(i))).join('')+'</div>';
    el.querySelectorAll('.pit').forEach(c=>c.onclick=()=>onCell(+c.dataset.i));
  }
});
""")

# fix mancala cpuMove self-reference: replace this._a with direct apply via stored cfg
p = root/"mancala/index.html"; s = p.read_text()
s = s.replace("GameApp({", "const CFG={")
s = s.replace("      this._a(c,1,m);", "      CFG.apply(c,1,m);")
s = s.replace("    const sim=(st,p,m)=>{const c=JSON.parse(JSON.stringify(st));\n      // apply相当を再利用するため一時的にcfg経由は使わず手動複製\n      return c;};\n", "")
s = s.rstrip()
assert s.endswith("</html>")
s = s.replace("});\n</script>", "};\nGameApp(CFG);\n</script>")
p.write_text(s)

# ---------- ドット＆ボックス ----------
page("dots-boxes", "ドット＆ボックス", """
#board{width:min(440px,100%)}
.db{display:grid;gap:0}
.dot{width:10px;height:10px;border-radius:50%;background:#c9d2ea;place-self:center}
.edge{border:none;background:#ffffff14;border-radius:4px;padding:0;min-height:14px}
.edge.h{min-height:10px}.edge.v{min-width:10px}
.edge.on0{background:#6ee7ff}.edge.on1{background:#ffd23f}
.edge:not(:disabled):hover{background:#ffffff38}
.box{display:grid;place-items:center;font-size:26px;font-weight:900;min-height:52px}
.box.b0{background:#6ee7ff2b;color:#6ee7ff}.box.b1{background:#ffd23f2b;color:#ffd23f}
""", "点と点の間に線を引いて、四角を完成させたらそのマスが自分のもの＆もう一回。多く取った方の勝ち。", r"""
const N=4; // 4x4 boxes, 5x5 dots
// edge id: horizontal h(r,c) r=0..4 c=0..3 -> r*4+c ; vertical v(r,c) r=0..3 c=0..4 -> 20+r*5+c
const HID=(r,c)=>r*4+c, VID=(r,c)=>20+r*5+c;
function boxEdges(r,c){return[HID(r,c),HID(r+1,c),VID(r,c),VID(r,c+1)];}
GameApp({
  id:'dab',
  newState:()=>({e:Array(40).fill(null),boxes:Array(16).fill(null),turn:0,over:false,win:null,score:[0,0]}),
  apply(s,p,m){
    if(s.e[m]!=null)return false;
    s.e[m]=p;let made=0;
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      const bi=r*4+c;
      if(s.boxes[bi]==null&&boxEdges(r,c).every(i=>s.e[i]!=null)){
        s.boxes[bi]=p;s.score[p]++;made++;
      }
    }
    if(s.boxes.every(v=>v!=null)){s.over=true;
      s.win=s.score[0]===s.score[1]?-1:(s.score[0]>s.score[1]?0:1);}
    else if(!made)s.turn=1-p;
    return true;
  },
  cpuMove(s,level){
    const free=s.e.map((v,i)=>v==null?i:-1).filter(i=>i>=0);
    const completes=i=>{let n=0;
      for(let r=0;r<4;r++)for(let c=0;c<4;c++)
        if(s.boxes[r*4+c]==null&&boxEdges(r,c).includes(i)&&
           boxEdges(r,c).filter(j=>s.e[j]!=null).length===3)n++;
      return n;};
    const danger=i=>{let n=0;
      for(let r=0;r<4;r++)for(let c=0;c<4;c++)
        if(s.boxes[r*4+c]==null&&boxEdges(r,c).includes(i)&&
           boxEdges(r,c).filter(j=>s.e[j]!=null).length===2)n++;
      return n;};
    if(level===0&&Math.random()<0.6)return free[Math.random()*free.length|0];
    const win=free.filter(i=>completes(i)>0);
    if(win.length)return win.sort((a,b)=>completes(b)-completes(a))[0];
    const safe=free.filter(i=>danger(i)===0);
    const pool=safe.length?safe:free;
    return pool[Math.random()*pool.length|0];
  },
  status(s,me,mode){
    const sc='あなた '+s.score[me]+' - '+(mode==='cpu'?'CPU':'相手')+' '+s.score[1-me];
    if(s.over)return (s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち'))+'（'+sc+'）';
    return (s.turn===me?'あなたの番':'相手の番')+'　'+sc;
  },
  render(el,s,me,mode,onCell){
    let h='<div class="db" style="grid-template-columns:14px repeat(4,1fr 14px)">';
    for(let r=0;r<5;r++){
      for(let c=0;c<5;c++){
        h+='<div class="dot"></div>';
        if(c<4){const i=HID(r,c);
          h+='<button class="edge h '+(s.e[i]!=null?'on'+s.e[i]:'')+'" data-i="'+i+'" '+(s.e[i]!=null||s.over?'disabled':'')+'></button>';}
      }
      if(r<4)for(let c=0;c<5;c++){
        const i=VID(r,c);
        h+='<button class="edge v '+(s.e[i]!=null?'on'+s.e[i]:'')+'" data-i="'+i+'" '+(s.e[i]!=null||s.over?'disabled':'')+'></button>';
        if(c<4){const b=s.boxes[r*4+c];
          h+='<div class="box '+(b!=null?'b'+b:'')+'">'+(b==null?'':b===me?'○':'×')+'</div>';}
      }
    }
    el.innerHTML=h+'</div>';
    el.querySelectorAll('.edge').forEach(c=>c.onclick=()=>onCell(+c.dataset.i));
  }
});
""")

# ---------- コネクトフォー ----------
page("connect-four", "コネクトフォー", """
#board{width:min(480px,100%)}
.grid{gap:5px;background:#1d3fae;padding:8px;border-radius:16px}
.cell{background:#0b1030;border:none;border-radius:50%}
.cell .disc{width:88%;height:88%;border-radius:50%;display:block;animation:fall .25s ease}
.p0{background:radial-gradient(circle at 35% 30%,#ffe98a,#f5b301)}
.p1{background:radial-gradient(circle at 35% 30%,#ff9db1,#e63950)}
.cell.win{box-shadow:inset 0 0 0 3px #fff}
@keyframes fall{from{transform:translateY(-260%)}}
.cols{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;padding:0 8px;margin-bottom:6px}
.cols button{padding:6px 0}
""", "列を選んでコマを落とし、縦・横・斜めに4つ並べたら勝ち。", r"""
const W=7,H=6;
function winAt(b,p,i){
  const x=i%W,y=i/W|0;
  for(const[dx,dy]of[[1,0],[0,1],[1,1],[1,-1]]){
    const line=[i];
    for(const sg of[1,-1]){let cx=x+dx*sg,cy=y+dy*sg;
      while(cx>=0&&cx<W&&cy>=0&&cy<H&&b[cy*W+cx]===p){line.push(cy*W+cx);cx+=dx*sg;cy+=dy*sg;}}
    if(line.length>=4)return line;
  }
  return null;
}
function dropRow(b,c){for(let y=H-1;y>=0;y--)if(b[y*W+c]==null)return y;return -1;}
GameApp({
  id:'c4',
  newState:()=>({b:Array(W*H).fill(null),turn:0,over:false,win:null,line:null}),
  apply(s,p,c){
    const y=dropRow(s.b,c);if(y<0)return false;
    const i=y*W+c;s.b[i]=p;
    const line=winAt(s.b,p,i);
    if(line){s.over=true;s.win=p;s.line=line;}
    else if(s.b.every(v=>v!=null)){s.over=true;s.win=-1;}
    else s.turn=1-p;
    return true;
  },
  cpuMove(s,level){
    const cols=[0,1,2,3,4,5,6].filter(c=>dropRow(s.b,c)>=0);
    if(level===0&&Math.random()<0.65)return cols[Math.random()*cols.length|0];
    const winsFor=p=>cols.filter(c=>{const b=[...s.b];const y=dropRow(b,c);b[y*W+c]=p;return winAt(b,p,y*W+c);});
    const w=winsFor(1);if(w.length)return w[0];
    const block=winsFor(0);if(block.length)return block[0];
    if(level===1)return cols.sort((a,b)=>Math.abs(a-3)-Math.abs(b-3)+Math.random()-0.5)[0];
    // つよい: 2手先読み（相手の勝ち手を作らない）
    const safe=cols.filter(c=>{
      const b=[...s.b];b[dropRow(b,c)*W+c]=1;
      return ![0,1,2,3,4,5,6].some(c2=>{const y=dropRow(b,c2);if(y<0)return false;
        const b2=[...b];b2[y*W+c2]=0;return winAt(b2,0,y*W+c2);});
    });
    const pool=safe.length?safe:cols;
    return pool.sort((a,b)=>Math.abs(a-3)-Math.abs(b-3))[0];
  },
  status(s,me,mode){
    if(s.over)return s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち');
    return (s.turn===me?'あなたの番':'相手の番')+'（あなたは'+(me===0?'黄色':'赤')+'）';
  },
  render(el,s,me,mode,onCell){
    let h='<div class="cols">'+[0,1,2,3,4,5,6].map(c=>
      '<button data-c="'+c+'" '+(s.over||dropRow(s.b,c)<0?'disabled':'')+'>▼</button>').join('')+'</div>';
    h+='<div class="grid" style="grid-template-columns:repeat(7,1fr)">'+
      s.b.map((v,i)=>'<button class="cell '+(s.line&&s.line.includes(i)?'win':'')+'" data-c="'+(i%W)+'" '+(s.over?'disabled':'')+'>'+
        (v==null?'':'<span class="disc p'+v+'"></span>')+'</button>').join('')+'</div>';
    el.innerHTML=h;
    el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>onCell(+b.dataset.c));
  }
});
""")

# ---------- ヘックス ----------
page("hex", "ヘックス", """
#board{width:min(480px,100%)}
.hexgrid{display:grid;gap:4px}
.cell{border-radius:8px;font-size:20px;transform:skewX(-12deg)}
.cell.p0{background:#f5b301;color:#222}
.cell.p1{background:#e63950;color:#fff}
.side0{color:#f5b301}.side1{color:#ff8fa3}
""", "黄色は左右、赤は上下をつなげたら勝ち。マスを1つずつ取り合う陣取りゲーム。", r"""
const N=7;
const NB=[[-1,0],[1,0],[0,-1],[0,1],[-1,1],[1,-1]];
function connected(b,p){
  const seen=new Set(),stack=[];
  for(let i=0;i<N;i++){
    const idx=p===0?i*N:i; // p0: left column x=0 ; p1: top row y=0
    if(b[idx]===p){stack.push(idx);seen.add(idx);}
  }
  while(stack.length){
    const i=stack.pop(),x=i%N,y=i/N|0;
    if(p===0&&x===N-1)return true;
    if(p===1&&y===N-1)return true;
    for(const[dx,dy]of NB){
      const cx=x+dx,cy=y+dy;
      if(cx<0||cx>=N||cy<0||cy>=N)continue;
      const j=cy*N+cx;
      if(b[j]===p&&!seen.has(j)){seen.add(j);stack.push(j);}
    }
  }
  return false;
}
function dist(b,p){
  // 自分の辺から反対側までの最短コスト（自分の石0、空き1、相手∞）
  const INF=1e9,d=Array(N*N).fill(INF),q=[];
  for(let i=0;i<N;i++){
    const idx=p===0?i*N:i;
    if(b[idx]!==1-p){d[idx]=b[idx]===p?0:1;q.push(idx);}
  }
  while(q.length){
    q.sort((a,b2)=>d[a]-d[b2]);
    const i=q.shift(),x=i%N,y=i/N|0;
    for(const[dx,dy]of NB){
      const cx=x+dx,cy=y+dy;
      if(cx<0||cx>=N||cy<0||cy>=N)continue;
      const j=cy*N+cx;
      if(b[j]===1-p)continue;
      const nd=d[i]+(b[j]===p?0:1);
      if(nd<d[j]){d[j]=nd;q.push(j);}
    }
  }
  let best=INF;
  for(let i=0;i<N;i++){const idx=p===0?i*N+N-1:(N-1)*N+i;best=Math.min(best,d[idx]);}
  return best;
}
GameApp({
  id:'hex',
  newState:()=>({b:Array(N*N).fill(null),turn:0,over:false,win:null}),
  apply(s,p,m){
    if(s.b[m]!=null)return false;
    s.b[m]=p;
    if(connected(s.b,p)){s.over=true;s.win=p;}
    else s.turn=1-p;
    return true;
  },
  cpuMove(s,level){
    const free=s.b.map((v,i)=>v==null?i:-1).filter(i=>i>=0);
    if(level===0&&Math.random()<0.6)return free[Math.random()*free.length|0];
    return free.map(i=>{
      const b=[...s.b];b[i]=1;
      const v=dist(b,0)-dist(b,1)+(level===1?Math.random()*1.5:0);
      return{i,v};
    }).sort((a,b)=>b.v-a.v)[0].i;
  },
  status(s,me,mode){
    if(s.over)return s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち');
    return (s.turn===me?'あなたの番':'相手の番')+'（あなたは'+(me===0?'黄色・左右':'赤・上下')+'）';
  },
  render(el,s,me,mode,onCell){
    let h='';
    for(let y=0;y<N;y++){
      h+='<div class="hexgrid" style="grid-template-columns:repeat(7,1fr);margin-left:'+(y*7)+'%">'+
        s.b.slice(y*N,y*N+N).map((v,x)=>{
          const i=y*N+x;
          return '<button class="cell '+(v!=null?'p'+v:'')+'" data-i="'+i+'" '+(v!=null||s.over?'disabled':'')+'>'+(v==null?'':'●')+'</button>';
        }).join('')+'</div>';
    }
    el.innerHTML=h;
    el.querySelectorAll('.cell').forEach(c=>c.onclick=()=>onCell(+c.dataset.i));
  }
});
""")

# ---------- ウサギと猟犬 ----------
page("rabbit-hounds", "ウサギと猟犬", """
#board{width:min(420px,100%)}
.cell{font-size:34px;border-radius:50%;background:#ffffff0d}
.cell.sel{box-shadow:inset 0 0 0 3px #ffd23f}
.cell.hint{background:#3ddc8433}
""", "ウサギは逃げ切れば勝ち、猟犬3匹はウサギを動けなくしたら勝ち。動かしたいコマ→移動先の順にタップ。", r"""
// 盤面: 11地点。座標と接続
const PTS=[[0,2],[1,1],[1,2],[1,3],[2,0],[2,1],[2,2],[2,3],[2,4],[3,1],[3,2],[3,3],[4,2]];
const EDGES=[[0,1],[0,2],[0,3],[1,2],[2,3],[1,5],[2,6],[3,7],[1,4],[1,6],[3,6],[3,8],[4,5],[5,6],[6,7],[7,8],[4,9],[5,9],[5,10],[6,10],[7,10],[7,11],[8,11],[9,10],[10,11],[9,12],[10,12],[11,12]];
const ADJ=PTS.map(()=>[]);
EDGES.forEach(([a,b])=>{ADJ[a].push(b);ADJ[b].push(a);});
let selected=null;
GameApp({
  id:'rab',
  // player0=ウサギ(右端), player1=猟犬3匹(左側)
  newState:()=>({rabbit:12,hounds:[0,1,3],turn:1,over:false,win:null}),
  apply(s,p,m){
    const[from,to]=m;
    if(p===0){
      if(from!==s.rabbit||!ADJ[from].includes(to)||s.hounds.includes(to))return false;
      s.rabbit=to;
      if(PTS[to][0]===0){s.over=true;s.win=0;return true;}
    }else{
      const hi=s.hounds.indexOf(from);
      if(hi<0||!ADJ[from].includes(to)||to===s.rabbit||s.hounds.includes(to))return false;
      if(PTS[to][0]<PTS[from][0])return false; // 猟犬は後退できない
      s.hounds[hi]=to;
    }
    s.turn=1-p;
    // ウサギが動けるか
    const canMove=ADJ[s.rabbit].some(j=>!s.hounds.includes(j));
    if(!canMove){s.over=true;s.win=1;}
    return true;
  },
  cpuMove(s,level){
    // CPUは猟犬側（player1）。人がウサギ。
    const ms=[];
    for(const h of s.hounds)for(const to of ADJ[h])
      if(to!==s.rabbit&&!s.hounds.includes(to)&&PTS[to][0]>=PTS[h][0])ms.push([h,to]);
    if(!ms.length)return null;
    if(level===0&&Math.random()<0.6)return ms[Math.random()*ms.length|0];
    const score=([h,to])=>{
      const hs=s.hounds.map(x=>x===h?to:x);
      const escapes=ADJ[s.rabbit].filter(j=>!hs.includes(j)).length;
      const dist=Math.abs(PTS[to][0]-PTS[s.rabbit][0])+Math.abs(PTS[to][1]-PTS[s.rabbit][1]);
      return -escapes*10-dist+PTS[to][0]*0.5+(level===1?Math.random()*3:0);
    };
    return ms.map(m=>({m,v:score(m)})).sort((a,b)=>b.v-a.v)[0].m;
  },
  status(s,me,mode){
    if(s.over)return s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち');
    const role=me===0?'ウサギ🐰（左端まで逃げ切れ）':'猟犬🐶（ウサギを囲め）';
    return (s.turn===me?'あなたの番':'相手の番')+'　あなたは'+role;
  },
  render(el,s,me,mode,onCell){
    const myPieces=me===0?[s.rabbit]:s.hounds;
    const hints=selected!=null?ADJ[selected].filter(j=>j!==s.rabbit&&!s.hounds.includes(j)&&
      (me===0||PTS[j][0]>=PTS[selected][0])):[];
    let h='<div class="grid" style="grid-template-columns:repeat(5,1fr)">';
    for(let y=0;y<5;y++)for(let x=0;x<5;x++){
      const i=PTS.findIndex(p=>p[0]===x&&p[1]===y);
      if(i<0){h+='<div></div>';continue;}
      const icon=i===s.rabbit?'🐰':s.hounds.includes(i)?'🐶':'·';
      h+='<button class="cell '+(selected===i?'sel':'')+(hints.includes(i)?'hint':'')+'" data-i="'+i+'">'+icon+'</button>';
    }
    el.innerHTML=h+'</div>';
    el.querySelectorAll('.cell').forEach(c=>c.onclick=()=>{
      const i=+c.dataset.i;
      if(s.turn!==me||s.over)return;
      if(myPieces.includes(i)){selected=i;render(el,s,me,mode,onCell);return;}
      if(selected!=null&&hints.includes(i)){const from=selected;selected=null;onCell([from,i]);}
    });
  }
});
""")

# ---------- ヨット ----------
page("yacht", "ヨット", """
#board{width:min(520px,100%)}
.dice{display:flex;gap:10px;justify-content:center;margin:8px 0 16px}
.die{width:58px;height:58px;font-size:40px;border-radius:14px;background:#fff;color:#222;border:3px solid transparent;display:grid;place-items:center}
.die.keep{border-color:#ffd23f;background:#fff3c4}
table{width:100%;border-collapse:collapse;font-size:15px}
td,th{padding:7px 10px;border-bottom:1px solid #ffffff1a;text-align:left}
td.n,th.n{text-align:right;width:70px}
tr.pick{cursor:pointer}tr.pick:hover{background:#ffffff14}
tr.pick td.n{color:#ffd23f;font-weight:800}
""", "サイコロを3回まで振って役を選ぶ。12ラウンドの合計点勝負。残したいサイコロをタップして固定。", r"""
const FACES=['⚀','⚁','⚂','⚃','⚄','⚅'];
const CATS=['1の目','2の目','3の目','4の目','5の目','6の目','チョイス','フォーダイス','フルハウス','スモールストレート','ラージストレート','ヨット'];
function catScore(dice,cat){
  const cnt=[0,0,0,0,0,0,0];dice.forEach(d=>cnt[d]++);
  const sum=dice.reduce((a,b)=>a+b,0);
  if(cat<6)return cnt[cat+1]*(cat+1);
  if(cat===6)return sum;
  if(cat===7)return cnt.some(c=>c>=4)?sum:0;
  if(cat===8)return (cnt.includes(3)&&cnt.includes(2))||cnt.includes(5)?sum:0;
  if(cat===9){const s=new Set(dice);
    return ([1,2,3,4].every(x=>s.has(x))||[2,3,4,5].every(x=>s.has(x))||[3,4,5,6].every(x=>s.has(x)))?15:0;}
  if(cat===10){const s=[...new Set(dice)].sort().join('');
    return (s==='12345'||s==='23456')?30:0;}
  if(cat===11)return cnt.includes(5)?50:0;
  return 0;
}
const CFG={
  id:'yac',
  newState:()=>({dice:[1,1,1,1,1],keep:[false,false,false,false,false],rolls:0,
    scores:[Array(12).fill(null),Array(12).fill(null)],turn:0,over:false,win:null}),
  apply(s,p,m){
    if(m.a==='roll'){
      if(s.rolls>=3)return false;
      s.dice=s.dice.map((d,i)=>s.keep[i]?d:1+(Math.random()*6|0));
      s.rolls++;return true;
    }
    if(m.a==='toggle'){
      if(s.rolls===0)return false;
      s.keep[m.i]=!s.keep[m.i];return true;
    }
    if(m.a==='score'){
      if(s.rolls===0||s.scores[p][m.cat]!=null)return false;
      s.scores[p][m.cat]=catScore(s.dice,m.cat);
      s.rolls=0;s.keep=[false,false,false,false,false];
      if(s.scores[0].every(v=>v!=null)&&s.scores[1].every(v=>v!=null)){
        s.over=true;
        const t=[0,1].map(q=>s.scores[q].reduce((a,b)=>a+b,0));
        s.win=t[0]===t[1]?-1:(t[0]>t[1]?0:1);
      }else s.turn=1-p;
      return true;
    }
    return false;
  },
  cpuMove(s,level){
    if(s.rolls===0)return{a:'roll'};
    const open=CATS.map((_,i)=>i).filter(i=>s.scores[1][i]==null);
    const best=open.map(cat=>({cat,v:catScore(s.dice,cat)})).sort((a,b)=>b.v-a.v)[0];
    if(s.rolls>=3||best.v>=25||(level===0&&Math.random()<0.4))return{a:'score',cat:best.cat};
    // 残す目を決める: 最も多い目を固定
    const cnt={};s.dice.forEach(d=>cnt[d]=(cnt[d]||0)+1);
    const top=+Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0][0];
    for(let i=0;i<5;i++){
      const want=s.dice[i]===top;
      if(s.keep[i]!==want)return{a:'toggle',i};
    }
    return{a:'roll'};
  },
  status(s,me,mode){
    const t=[0,1].map(q=>s.scores[q].reduce((a,b)=>a+(b||0),0));
    if(s.over)return (s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち'))+'（'+t[me]+' - '+t[1-me]+'）';
    if(s.turn!==me)return '相手の番　合計 あなた '+t[me]+' - 相手 '+t[1-me];
    return s.rolls===0?'あなたの番：サイコロを振ろう':'あと'+(3-s.rolls)+'回振れる／役を選んで確定';
  },
  render(el,s,me,mode,onCell){
    const myTurn=s.turn===me&&!s.over;
    let h='<div class="dice">'+s.dice.map((d,i)=>
      '<button class="die '+(s.keep[i]?'keep':'')+'" data-die="'+i+'" '+(myTurn&&s.rolls>0?'':'disabled')+'>'+FACES[d-1]+'</button>').join('')+'</div>';
    if(myTurn)h+='<div style="text-align:center;margin-bottom:14px"><button class="primary" id="rollBtn" '+(s.rolls>=3?'disabled':'')+'>🎲 振る（残り'+(3-s.rolls)+'回）</button></div>';
    h+='<table><tr><th>役</th><th class="n">あなた</th><th class="n">'+(mode==='cpu'?'CPU':'相手')+'</th></tr>';
    CATS.forEach((name,cat)=>{
      const mine=s.scores[me][cat],opp=s.scores[1-me][cat];
      const pick=myTurn&&s.rolls>0&&mine==null;
      h+='<tr class="'+(pick?'pick':'')+'" data-cat="'+cat+'"><td>'+name+'</td><td class="n">'+
        (mine!=null?mine:pick?catScore(s.dice,cat):'-')+'</td><td class="n">'+(opp!=null?opp:'-')+'</td></tr>';
    });
    const t=[0,1].map(q=>s.scores[q].reduce((a,b)=>a+(b||0),0));
    h+='<tr><td><b>合計</b></td><td class="n"><b>'+t[me]+'</b></td><td class="n"><b>'+t[1-me]+'</b></td></tr></table>';
    el.innerHTML=h;
    el.querySelectorAll('[data-die]').forEach(b=>b.onclick=()=>onCell({a:'toggle',i:+b.dataset.die}));
    const rb=el.querySelector('#rollBtn');if(rb)rb.onclick=()=>onCell({a:'roll'});
    el.querySelectorAll('tr.pick').forEach(r=>r.onclick=()=>onCell({a:'score',cat:+r.dataset.cat}));
  }
};
GameApp(CFG);
""")

# ---------- ヒット＆ブロー ----------
page("hit-blow", "ヒット＆ブロー", """
#board{width:min(460px,100%)}
.pad{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 0}
.pad button{font-size:22px;padding:14px 0}
.guess{font-size:34px;letter-spacing:.35em;text-align:center;min-height:48px;font-weight:900}
.log{font-size:15px;line-height:1.9}
.log b{color:#ffd23f}
""", "重複なしの4桁の数字を当てる。数字と位置が合えばヒット、数字だけ合えばブロー。先に当てた方の勝ち。", r"""
function judge(secret,guess){
  let hit=0,blow=0;
  guess.forEach((d,i)=>{if(secret[i]===d)hit++;else if(secret.includes(d))blow++;});
  return{hit,blow};
}
function randomSecret(){
  const ds=[0,1,2,3,4,5,6,7,8,9];
  for(let i=ds.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[ds[i],ds[j]]=[ds[j],ds[i]];}
  return ds.slice(0,4);
}
let input=[];
const CFG={
  id:'hb',
  newState:()=>({secret:randomSecret(),log:[[],[]],turn:0,over:false,win:null}),
  apply(s,p,m){
    if(!Array.isArray(m)||m.length!==4||new Set(m).size!==4)return false;
    const r=judge(s.secret,m);
    s.log[p].push({g:m,...r});
    if(r.hit===4){s.over=true;s.win=p;}
    else s.turn=1-p;
    return true;
  },
  cpuMove(s,level){
    // 候補を絞り込む
    let cand=[];
    for(let n=0;n<10000;n++){
      const g=String(n).padStart(4,'0').split('').map(Number);
      if(new Set(g).size!==4)continue;
      if(s.log[1].every(e=>{const r=judge(g,e.g);return r.hit===e.hit&&r.blow===e.blow;}))cand.push(g);
    }
    if(!cand.length)return[0,1,2,3];
    if(level===0&&Math.random()<0.5)return cand[Math.random()*cand.length|0];
    return cand[0];
  },
  status(s,me,mode){
    if(s.over)return (s.win===me?'あなたの勝ち！正解は ':'相手の勝ち。正解は ')+s.secret.join('');
    return s.turn===me?'あなたの番：4桁を入力して決定':'相手の番';
  },
  render(el,s,me,mode,onCell){
    const myTurn=s.turn===me&&!s.over;
    let h='<div class="guess">'+(input.join(' ')||'____')+'</div>';
    if(myTurn){
      h+='<div class="pad">'+[1,2,3,4,5,6,7,8,9,0].map(d=>
        '<button data-d="'+d+'" '+(input.includes(d)?'disabled':'')+'>'+d+'</button>').join('')+'</div>';
      h+='<div style="display:flex;gap:10px;justify-content:center">'+
        '<button id="clearBtn">消す</button>'+
        '<button class="primary" id="goBtn" '+(input.length===4?'':'disabled')+'>決定</button></div>';
    }
    const fmt=log=>log.map(e=>e.g.join('')+' → <b>'+e.hit+'ヒット '+e.blow+'ブロー</b>').join('<br>')||'まだなし';
    h+='<div class="log"><p>あなたの予想<br>'+fmt(s.log[me])+'</p><p>相手の予想<br>'+fmt(s.log[1-me])+'</p></div>';
    el.innerHTML=h;
    el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{
      if(input.length<4)input.push(+b.dataset.d);
      render(el,s,me,mode,onCell);
    });
    const cb=el.querySelector('#clearBtn');if(cb)cb.onclick=()=>{input=[];render(el,s,me,mode,onCell);};
    const gb=el.querySelector('#goBtn');if(gb)gb.onclick=()=>{const g=[...input];input=[];onCell(g);};
  }
};
GameApp(CFG);
""")

# ---------- 戦争 ----------
page("war", "戦争", """
#board{width:min(460px,100%)}
.versus{display:flex;gap:16px;justify-content:center;align-items:center;margin:16px 0}
.card{width:104px;height:146px;border-radius:14px;background:#fff;color:#222;display:grid;place-items:center;font-size:34px;font-weight:900;box-shadow:0 6px 18px #0008}
.card.back{background:linear-gradient(135deg,#2f8cff,#7b5cff);color:#fff}
.card.red{color:#d33}
.pile{text-align:center;color:#c9d2ea;font-size:14px}
""", "山札をめくって数字が大きい方が両方もらう。同点なら戦争！山札を全部取ったら勝ち。", r"""
const SUITS=['♠','♥','♦','♣'],RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
function deck(){
  const d=[];
  for(let s=0;s<4;s++)for(let r=0;r<13;r++)d.push({s,r});
  for(let i=d.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[d[i],d[j]]=[d[j],d[i]];}
  return d;
}
GameApp({
  id:'war',
  newState(){const d=deck();return{decks:[d.slice(0,26),d.slice(26)],table:[],last:[null,null],
    turn:0,over:false,win:null,msg:''};},
  apply(s,p,m){
    if(!s.decks[0].length||!s.decks[1].length)return false;
    const a=s.decks[0].shift(),b=s.decks[1].shift();
    s.last=[a,b];s.table.push(a,b);
    if(a.r===b.r){s.msg='同点！戦争だ！';return true;}
    const w=a.r>b.r?0:1;
    s.decks[w].push(...s.table);s.table=[];
    s.msg=w===0?'左の勝ち':'右の勝ち';
    if(!s.decks[0].length||!s.decks[1].length){
      s.over=true;s.win=s.decks[0].length?0:1;
    }
    return true;
  },
  cpuMove(){return 0;},
  status(s,me,mode){
    if(s.over)return s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち');
    return '山札 あなた '+s.decks[me].length+'枚 - 相手 '+s.decks[1-me].length+'枚'+(s.table.length?'　場に'+s.table.length+'枚':'');
  },
  render(el,s,me,mode,onCell){
    const card=c=>c?'<div class="card '+(c.s===1||c.s===2?'red':'')+'">'+RANKS[c.r]+SUITS[c.s]+'</div>'
      :'<div class="card back">？</div>';
    el.innerHTML='<div class="versus"><div class="pile">あなた<br>'+card(s.last[me])+'</div>'+
      '<div style="font-size:24px;font-weight:900">VS</div>'+
      '<div class="pile">'+(mode==='cpu'?'CPU':'相手')+'<br>'+card(s.last[1-me])+'</div></div>'+
      (s.over?'':'<div style="text-align:center"><button class="primary" id="flipBtn">めくる</button></div>');
    const fb=el.querySelector('#flipBtn');
    if(fb)fb.onclick=()=>onCell(0);
  }
});
""")

# ---------- ぶたのしっぽ ----------
page("pig-tail", "ぶたのしっぽ", """
#board{width:min(460px,100%)}
.center{text-align:center;margin:16px 0}
.card{width:104px;height:146px;border-radius:14px;background:#fff;color:#222;display:inline-grid;place-items:center;font-size:34px;font-weight:900;box-shadow:0 6px 18px #0008}
.card.back{background:linear-gradient(135deg,#ff8fab,#ff6ec7);color:#fff}
.card.red{color:#d33}
""", "山札から1枚めくって場に置く。前のカードと同じマークが出たら場のカード全部もらう。最後に手持ちが少ない方の勝ち。", r"""
const SUITS=['♠','♥','♦','♣'],RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
GameApp({
  id:'pig',
  newState(){
    const d=[];
    for(let s=0;s<4;s++)for(let r=0;r<13;r++)d.push({s,r});
    for(let i=d.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[d[i],d[j]]=[d[j],d[i]];}
    return{deck:d,pile:[],hands:[0,0],turn:0,over:false,win:null,last:null};
  },
  apply(s,p,m){
    if(!s.deck.length)return false;
    const c=s.deck.pop();s.last=c;
    const prev=s.pile[s.pile.length-1];
    s.pile.push(c);
    if(prev&&prev.s===c.s){s.hands[p]+=s.pile.length;s.pile=[];}
    if(!s.deck.length){
      s.over=true;
      s.win=s.hands[0]===s.hands[1]?-1:(s.hands[0]<s.hands[1]?0:1);
    }else s.turn=1-p;
    return true;
  },
  cpuMove(){return 0;},
  status(s,me,mode){
    if(s.over)return (s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち'))+'（手持ち あなた '+s.hands[me]+' - 相手 '+s.hands[1-me]+'）';
    return (s.turn===me?'あなたの番':'相手の番')+'　山札'+s.deck.length+'枚 場'+s.pile.length+'枚 手持ち あなた '+s.hands[me]+' - 相手 '+s.hands[1-me];
  },
  render(el,s,me,mode,onCell){
    const c=s.last;
    el.innerHTML='<div class="center">'+
      (c?'<div class="card '+(c.s===1||c.s===2?'red':'')+'">'+RANKS[c.r]+SUITS[c.s]+'</div>'
        :'<div class="card back">🐷</div>')+'</div>'+
      (!s.over&&s.turn===me?'<div style="text-align:center"><button class="primary" id="flipBtn">めくる</button></div>':'');
    const fb=el.querySelector('#flipBtn');
    if(fb)fb.onclick=()=>onCell(0);
  }
});
""")

# ---------- たこやき ----------
page("takoyaki", "たこやき", """
#board{width:min(520px,100%)}
.slots{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:8px 0 16px}
.slot{aspect-ratio:3/4;border-radius:12px;background:linear-gradient(135deg,#ff9f43,#e63950);color:#fff;font-size:22px;font-weight:900;border:none}
.slot.open{background:#fff;color:#222}
.slot.drawn{box-shadow:0 0 0 3px #ffd23f}
h3{margin:14px 0 4px;font-size:15px;color:#c9d2ea}
""", "山札から引いた数字の場所をめくる。1〜10を全部そろえたら勝ち。引いたカードが置けないときは相手の番。", r"""
GameApp({
  id:'tak',
  newState(){
    const mk=()=>{const a=[1,2,3,4,5,6,7,8,9,10];
      for(let i=9;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
    const deck=[];
    for(let n=1;n<=10;n++)for(let k=0;k<4;k++)deck.push(n);
    for(let i=deck.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[deck[i],deck[j]]=[deck[j],deck[i]];}
    return{boards:[mk(),mk()],open:[Array(10).fill(false),Array(10).fill(false)],
      deck,drawn:null,turn:0,over:false,win:null};
  },
  apply(s,p,m){
    if(m.a==='draw'){
      if(s.drawn!=null||!s.deck.length)return false;
      s.drawn=s.deck.pop();
      // 置けるか判定
      const idx=s.boards[p].indexOf(s.drawn);
      if(s.open[p][idx]){s.drawn=null;s.turn=1-p;
        if(!s.deck.length){s.over=true;
          const c=[0,1].map(q=>s.open[q].filter(Boolean).length);
          s.win=c[0]===c[1]?-1:(c[0]>c[1]?0:1);}}
      return true;
    }
    if(m.a==='place'){
      if(s.drawn==null)return false;
      const idx=s.boards[p].indexOf(s.drawn);
      if(m.i!==idx)return false;
      s.open[p][idx]=true;s.drawn=null;
      if(s.open[p].every(Boolean)){s.over=true;s.win=p;}
      return true;
    }
    return false;
  },
  cpuMove(s){
    if(s.drawn==null)return{a:'draw'};
    return{a:'place',i:s.boards[1].indexOf(s.drawn)};
  },
  status(s,me,mode){
    if(s.over)return s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち');
    if(s.turn!==me)return '相手の番';
    return s.drawn==null?'あなたの番：山札から引こう':'引いたのは '+s.drawn+'！同じ数字の場所をタップ';
  },
  render(el,s,me,mode,onCell){
    const board=(q,label)=>{
      let h='<h3>'+label+'</h3><div class="slots">';
      s.boards[q].forEach((n,i)=>{
        const open=s.open[q][i];
        const can=q===me&&s.turn===me&&s.drawn===n&&!open;
        h+='<button class="slot '+(open?'open':'')+(can?' drawn':'')+'" data-i="'+i+'" '+(can?'':'disabled')+'>'+(open?n:'🐙')+'</button>';
      });
      return h+'</div>';
    };
    el.innerHTML=board(1-me,mode==='cpu'?'CPU':'相手')+board(me,'あなた')+
      (s.turn===me&&s.drawn==null&&!s.over
        ?'<div style="text-align:center"><button class="primary" id="drawBtn">山札から引く（残り'+s.deck.length+'枚）</button></div>':'');
    el.querySelectorAll('.slot').forEach(b=>b.onclick=()=>onCell({a:'place',i:+b.dataset.i}));
    const db=el.querySelector('#drawBtn');if(db)db.onclick=()=>onCell({a:'draw'});
  }
});
""")

# ---------- スライドパズル（1人用） ----------
page("slide-puzzle", "スライドパズル", """
#board{width:min(380px,100%)}
.cell{font-size:34px;font-weight:900;background:linear-gradient(135deg,#2f8cff,#7b5cff);border:none}
.cell.empty{background:#ffffff08}
""", "タイルをスライドして1〜8の順に並べよう。少ない手数でクリアを目指してね。", r"""
GameApp({
  id:'sli',solo:true,
  newState(){
    let b;
    do{
      b=[1,2,3,4,5,6,7,8,0];
      for(let i=8;i>0;i--){const j=Math.random()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]];}
      // 転倒数の偶奇で解けるか判定
      const arr=b.filter(v=>v!==0);let inv=0;
      for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)if(arr[i]>arr[j])inv++;
      if(inv%2===1)b=null;
    }while(!b||b.every((v,i)=>v===(i+1)%9));
    return{b,turn:0,over:false,win:null,moves:0};
  },
  apply(s,p,m){
    const z=s.b.indexOf(0),x=m%3,y=m/3|0,zx=z%3,zy=z/3|0;
    if(Math.abs(x-zx)+Math.abs(y-zy)!==1)return false;
    [s.b[m],s.b[z]]=[s.b[z],s.b[m]];s.moves++;
    if(s.b.every((v,i)=>v===(i+1)%9)){s.over=true;s.win=0;}
    return true;
  },
  cpuMove(){return null;},
  status(s){return s.over?s.moves+'手でクリア！':s.moves+'手目';},
  render(el,s,me,mode,onCell){
    el.innerHTML='<div class="grid" style="grid-template-columns:repeat(3,1fr)">'+
      s.b.map((v,i)=>'<button class="cell '+(v===0?'empty':'')+'" data-i="'+i+'">'+(v===0?'':v)+'</button>').join('')+'</div>';
    el.querySelectorAll('.cell').forEach(c=>c.onclick=()=>onCell(+c.dataset.i));
  }
});
""")

# ---------- 6ボールパズル（1人用） ----------
page("six-ball", "6ボールパズル", """
#board{width:min(420px,100%)}
.ring{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;justify-items:center;margin:20px 0}
.ball{width:74px;height:74px;border-radius:50%;display:grid;place-items:center;font-size:30px;box-shadow:inset -8px -10px 18px #0006,0 6px 14px #0008}
.ctrl{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
""", "左右の回転ボタンでボールを回して、同じ色を3つずつ左右にそろえよう。", r"""
const COLORS=['#e63950','#2f8cff'];
GameApp({
  id:'six',solo:true,
  newState(){
    let b;
    do{
      b=[0,0,0,1,1,1];
      for(let i=5;i>0;i--){const j=Math.random()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]];}
    }while(b.slice(0,3).every(v=>v===b[0])&&b.slice(3).every(v=>v===b[3]));
    return{b,turn:0,over:false,win:null,moves:0};
  },
  apply(s,p,m){
    // m: 0=左3つを回転 1=右3つを回転 2=全体を回転
    if(m===0)s.b=[s.b[2],s.b[0],s.b[1],s.b[3],s.b[4],s.b[5]];
    else if(m===1)s.b=[s.b[0],s.b[1],s.b[2],s.b[5],s.b[3],s.b[4]];
    else if(m===2)s.b=[s.b[3],s.b[4],s.b[5],s.b[0],s.b[1],s.b[2]];
    else return false;
    s.moves++;
    if(s.b.slice(0,3).every(v=>v===s.b[0])&&s.b.slice(3).every(v=>v===s.b[3])&&s.b[0]!==s.b[3]){
      s.over=true;s.win=0;
    }
    return true;
  },
  cpuMove(){return null;},
  status(s){return s.over?s.moves+'手でクリア！':s.moves+'手目　左右に色をそろえよう';},
  render(el,s,me,mode,onCell){
    el.innerHTML='<div class="ring">'+s.b.map(v=>
      '<div class="ball" style="background:'+COLORS[v]+'"></div>').join('')+'</div>'+
      '<div class="ctrl"><button data-m="0">↻ 左3つ</button><button data-m="2">⇄ 入れ替え</button><button data-m="1">↻ 右3つ</button></div>';
    el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>onCell(+b.dataset.m));
  }
});
""")

# ---------- 的あて ----------
page("target", "的あて", """
#board{width:min(520px,100%)}
.range{position:relative;height:300px;border-radius:18px;background:linear-gradient(#87ceeb,#cfeeff 60%,#7ec850 60%);overflow:hidden}
.target{position:absolute;width:84px;height:84px;border-radius:50%;cursor:pointer;
background:radial-gradient(circle,#e63950 0 18%,#fff 18% 38%,#e63950 38% 58%,#fff 58% 78%,#e63950 78%);
box-shadow:0 8px 20px #0005;transition:left .9s ease,top .9s ease}
""", "動く的をタップ！中心に近いほど高得点。1人10投の合計勝負。", r"""
let timer=null;
const CFG={
  id:'tgt',
  newState:()=>({shots:[0,0],score:[0,0],turn:0,over:false,win:null,pos:[40,35],last:null}),
  apply(s,p,m){
    if(typeof m!=='number'||m<0||m>100)return false;
    s.score[p]+=m;s.shots[p]++;s.last=m;
    s.pos=[Math.random()*78,Math.random()*62];
    if(s.shots[0]>=10&&s.shots[1]>=10){
      s.over=true;
      s.win=s.score[0]===s.score[1]?-1:(s.score[0]>s.score[1]?0:1);
    }else s.turn=1-p;
    return true;
  },
  cpuMove(s,level){
    const skill=[35,55,75][level];
    return Math.max(0,Math.min(100,Math.round(skill+(Math.random()-0.5)*50)));
  },
  status(s,me,mode){
    const sc='あなた '+s.score[me]+'点（'+s.shots[me]+'/10投） - 相手 '+s.score[1-me]+'点';
    if(s.over)return (s.win===-1?'引き分け':s.win===me?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち'))+'（'+sc+'）';
    return (s.turn===me?'あなたの番：的をタップ！':'相手の番')+'　'+sc+(s.last!=null?'　直前 '+s.last+'点':'');
  },
  render(el,s,me,mode,onCell){
    el.innerHTML='<div class="range"><div class="target" id="tgt" style="left:'+s.pos[0]+'%;top:'+s.pos[1]+'%"></div></div>';
    const t=el.querySelector('#tgt');
    clearInterval(timer);
    if(s.turn===me&&!s.over){
      timer=setInterval(()=>{
        t.style.left=(Math.random()*78)+'%';
        t.style.top=(Math.random()*62)+'%';
      },950);
      t.onclick=e=>{
        const r=t.getBoundingClientRect();
        const dx=(e.clientX-r.left)/r.width-0.5,dy=(e.clientY-r.top)/r.height-0.5;
        const dist=Math.sqrt(dx*dx+dy*dy)*2;
        const pts=Math.max(0,Math.round(100-dist*100));
        clearInterval(timer);onCell(pts);
      };
    }
  }
};
GameApp(CFG);
""")

# ---------- ピアノ（1人用） ----------
page("piano", "ピアノ", """
#board{width:min(560px,100%)}
.keys{display:flex;height:240px;border-radius:14px;overflow:hidden;border:2px solid #222}
.key{flex:1;background:linear-gradient(#fff,#e8e8e8);border-right:1px solid #bbb;color:#888;
display:flex;align-items:flex-end;justify-content:center;padding-bottom:12px;font-weight:700;cursor:pointer;user-select:none}
.key:active,.key.on{background:#ffd23f}
""", "タップで音が鳴るピアノ。自由に弾いてね。", r"""
const NOTES=[['ド',261.63],['レ',293.66],['ミ',329.63],['ファ',349.23],['ソ',392],['ラ',440],['シ',493.88],['ド',523.25]];
let AC=null;
function play(freq){
  try{
    AC=AC||new(window.AudioContext||window.webkitAudioContext)();
    const t=AC.currentTime;
    [[freq,0.22],[freq*2,0.08],[freq*3,0.03]].forEach(([f,v])=>{
      const o=AC.createOscillator(),g=AC.createGain();
      o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.001,t+1.4);
      o.connect(g).connect(AC.destination);o.start(t);o.stop(t+1.4);
    });
  }catch(e){}
}
GameApp({
  id:'pia',solo:true,
  newState:()=>({turn:0,over:false,win:null}),
  apply(){return false;},
  cpuMove(){return null;},
  status(){return '自由に弾いてね 🎹';},
  render(el){
    el.innerHTML='<div class="keys">'+NOTES.map(([n,f],i)=>
      '<div class="key" data-f="'+f+'">'+n+'</div>').join('')+'</div>';
    el.querySelectorAll('.key').forEach(k=>{
      const hit=e=>{e.preventDefault();play(+k.dataset.f);
        k.classList.add('on');setTimeout(()=>k.classList.remove('on'),180);};
      k.addEventListener('pointerdown',hit);
    });
  }
});
""")
print("all done")
