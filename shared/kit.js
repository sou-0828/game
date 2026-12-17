/* 18ゲーム用の共通UIキット。net.js の GameApp をそのまま使い、表示まわりだけ足す。
   使い方: net.js の後に読み込む。 <body data-...> にクラス solo / nolevel / nonet を付けられる。 */
(function(){
const $=s=>document.querySelector(s);
const K=window.Kit={round:0,s:null,me:0,mode:'menu',onCell:null,busy:false};
K.gid=(location.pathname.replace(/index\.html$/,'').split('/').filter(Boolean).pop())||'g';
let snap=null;

/* ---------- 効果音 ---------- */
let AC=null;
K.soundOn=()=>localStorage.getItem('game-sound')!=='off';
K.ac=()=>{try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();}catch(e){}return AC;};
function tone(f,d,o){
  if(!K.soundOn())return;const ac=K.ac();if(!ac)return;o=o||{};
  const t=ac.currentTime+(o.delay||0),osc=ac.createOscillator(),g=ac.createGain();
  osc.type=o.type||'sine';osc.frequency.setValueAtTime(f,t);
  if(o.to)osc.frequency.exponentialRampToValueAtTime(o.to,t+d);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(o.vol||0.12,t+0.008);
  g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  osc.connect(g).connect(ac.destination);osc.start(t);osc.stop(t+d+0.02);
}
function noise(d,o){
  if(!K.soundOn())return;const ac=K.ac();if(!ac)return;o=o||{};
  const t=ac.currentTime+(o.delay||0),len=Math.max(1,ac.sampleRate*d|0),buf=ac.createBuffer(1,len,ac.sampleRate),ch=buf.getChannelData(0);
  for(let i=0;i<len;i++)ch[i]=(Math.random()*2-1)*Math.pow(1-i/len,o.decay||2);
  const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  src.buffer=buf;f.type=o.ft||'bandpass';f.frequency.value=o.freq||2000;f.Q.value=o.q||1;g.gain.value=o.vol||0.2;
  src.connect(f).connect(g).connect(ac.destination);src.start(t);
}
K.tone=tone;K.noise=noise;
K.sfx={
  tap:()=>tone(880,0.05,{type:'triangle',vol:0.07}),
  pop:()=>{tone(420,0.09,{type:'sine',to:760,vol:0.14});},
  place:()=>{noise(0.06,{freq:1800,q:0.8,vol:0.25});tone(300,0.08,{type:'triangle',vol:0.1});},
  stone:()=>{noise(0.05,{freq:3200,q:2,vol:0.35});tone(1400,0.04,{vol:0.05});},
  flip:()=>noise(0.07,{freq:2600,q:0.6,vol:0.22,decay:3}),
  card:()=>noise(0.12,{freq:1500,q:0.5,vol:0.18,decay:1.5}),
  dice:()=>{for(let i=0;i<5;i++)noise(0.04,{freq:2200+Math.random()*1500,q:3,vol:0.25,delay:i*0.05+Math.random()*0.03});},
  coin:()=>{tone(988,0.08,{type:'square',vol:0.05});tone(1319,0.25,{type:'square',vol:0.05,delay:0.07});},
  good:()=>{tone(660,0.1,{type:'triangle',vol:0.12});tone(990,0.18,{type:'triangle',vol:0.12,delay:0.08});},
  bad:()=>tone(160,0.16,{type:'square',vol:0.05}),
  whoosh:()=>noise(0.25,{freq:900,q:0.7,vol:0.18,decay:1.2,ft:'bandpass'}),
  thud:()=>{tone(120,0.15,{to:60,vol:0.25});noise(0.08,{freq:400,vol:0.2});},
  tick:()=>tone(1200,0.03,{type:'square',vol:0.03}),
  fanfare:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,0.3,{type:'triangle',vol:0.11,delay:i*0.09})),
  sad:()=>[392,349,311,262].forEach((f,i)=>tone(f,0.32,{type:'triangle',vol:0.09,delay:i*0.16}))
};
K.buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms||12)}catch(e){}};

/* ---------- 小物 ---------- */
K.shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
K.wait=ms=>new Promise(r=>setTimeout(r,ms));
K.who=(p,me,mode)=>p===me?'あなた':(mode==='cpu'?'CPU':'相手');
K.esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
K.toast=(t,ms)=>{const d=document.createElement('div');d.className='toast';d.textContent=t;
  if(ms)d.style.animationDuration=ms+'ms';document.body.appendChild(d);setTimeout(()=>d.remove(),ms||1600);};
K.confetti=(n)=>{
  const w=document.createElement('div');w.className='cfwrap';document.body.appendChild(w);
  const cs=['#ffd23f','#ff6ec7','#3ddc97','#5ecbff','#ff8a3d','#b18cff'];
  for(let i=0;i<(n||70);i++){const d=document.createElement('div');d.className='cf';d.style.left=Math.random()*100+'%';
    d.style.background=cs[i%cs.length];d.style.animationDuration=(1.6+Math.random()*1.6)+'s';d.style.animationDelay=Math.random()*0.6+'s';
    d.style.transform='rotate('+(Math.random()*360)+'deg)';w.appendChild(d);}
  setTimeout(()=>w.remove(),4200);
};
/* 対戦者バー: [{name,sub,score,av,color,on}] */
K.players=list=>'<div class="players">'+list.map((p,i)=>
  '<div class="pl'+(i?' r':'')+(p.on?' on':'')+'" style="--pc:'+(p.color||'var(--accent)')+'">'+
  '<span class="av" style="'+(p.avStyle||'')+'">'+(p.av||'')+'</span>'+
  '<span class="nm">'+p.name+(p.sub!=null?'<small>'+p.sub+'</small>':'')+'</span>'+
  (p.score!=null?'<span class="sc">'+p.score+'</span>':'')+'</div>').join('')+'</div>';
/* トランプ {s:0-3 ♠♥♦♣, r:0-12 A..K} */
const SU=['♠','♥','♦','♣'],RK=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],FN={10:'♞',11:'♛',12:'♚'};
K.SUITS=SU;K.RANKS=RK;
K.card=(c,o)=>{o=o||{};const w=o.w?'--cw:'+o.w+'px;':'';const st=w+(o.style||'');
  if(!c||o.back)return '<div class="pc back '+(o.cls||'')+'" style="'+st+'"></div>';
  const red=c.s===1||c.s===2,rk=RK[c.r],su=SU[c.s];
  const mid=c.r>=10?'<div class="mid face"><span>'+FN[c.r]+'<small>'+rk+'</small></span></div>':'<div class="mid">'+su+'</div>';
  return '<div class="pc '+(red?'red ':'')+(o.cls||'')+'" style="'+st+'" aria-label="'+su+rk+'">'+
    '<div class="ix">'+rk+'<i>'+su+'</i></div>'+mid+'<div class="ix b">'+rk+'<i>'+su+'</i></div></div>';
};
K.deck=()=>{const d=[];for(let s=0;s<4;s++)for(let r=0;r<13;r++)d.push({s,r});return K.shuffle(d);};

/* ---------- モーダル ---------- */
K.modal=(html,cls)=>{
  const m=document.createElement('div');m.className='modal '+(cls||'');
  m.innerHTML='<div class="box" role="dialog" aria-modal="true">'+html+'</div>';
  m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-close]'))m.remove();});
  document.body.appendChild(m);return m;
};
K.showRules=()=>{const t=$('#rules');if(!t)return;
  K.modal('<h3>遊び方</h3><div class="rules">'+t.innerHTML+'</div><div class="acts"><button class="btn primary" data-close>わかった</button></div>');};

/* ---------- タイトル画面のオプション ---------- */
K.option=(key,label,items,def)=>{
  const host=$('#opts');const lk='opt-'+K.gid+'-'+key;
  let v=localStorage.getItem(lk);if(!items.some(it=>String(it[0])===v))v=String(def);
  K.opts=K.opts||{};K.opts[key]=v;
  if(!host)return;
  const row=document.createElement('div');row.className='opt';
  row.innerHTML='<span>'+label+'</span><div class="pills">'+items.map(([val,t])=>'<button data-v="'+val+'" class="'+(String(val)===v?'on':'')+'">'+t+'</button>').join('')+'</div>';
  row.querySelectorAll('button').forEach(b=>b.onclick=()=>{K.opts[key]=b.dataset.v;localStorage.setItem(lk,b.dataset.v);
    row.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));K.sfx.tap();});
  host.appendChild(row);
};
K.opt=key=>K.opts&&K.opts[key];

/* ---------- 結果画面 ---------- */
let resTimer=null,resShown=false,resDismissed=false,resEl=null;
/* 通算成績（トップのメニューに表示）: localStorage 'stats-<フォルダ名>' = {p:プレイ回数,w:勝ち数} */
K.record=function(win){try{const k='stats-'+K.gid,o=JSON.parse(localStorage.getItem(k)||'{}');
  o.p=(o.p|0)+1;if(win)o.w=(o.w|0)+1;localStorage.setItem(k,JSON.stringify(o));}catch(e){}};
function hideResult(){clearTimeout(resTimer);resTimer=null;if(resEl){resEl.remove();resEl=null;}}
function showResult(cfg){
  const s=K.s,me=K.me,mode=K.mode;if(!s||!s.over)return;
  let r=cfg.result?cfg.result(s,me,mode):null;
  if(!r){const win=s.win===me,draw=s.win===-1;
    r={kind:draw?'draw':win?'win':'lose',title:draw?'引き分け':win?'あなたの勝ち！':(mode==='cpu'?'CPUの勝ち':'相手の勝ち')};}
  const em=r.em||({win:'🏆',lose:'😢',draw:'🤝',clear:'🎉'}[r.kind]||'🎉');
  K.record(r.kind==='win'||r.kind==='clear');
  hideResult();
  resEl=K.modal('<div class="r-em">'+em+'</div><div class="r-tt">'+r.title+'</div>'+(r.detail?'<div class="r-dt">'+r.detail+'</div>':'')+
    '<div class="acts"><button class="btn primary" data-r="again">もう一回</button><button class="btn" data-r="see">盤面を見る</button><button class="btn" data-r="menu">メニュー</button></div>','result '+r.kind);
  resEl.addEventListener('click',e=>{const b=e.target.closest('[data-r]');
    if(e.target===resEl||b){resDismissed=true;}
    if(!b)return;const a=b.dataset.r;resEl&&resEl.remove();resEl=null;
    if(a==='again'){const x=$('[data-act=rematch]');x&&x.click();}
    else if(a==='menu'){const x=$('[data-act=leave]');x&&x.click();}
  });
  if(r.kind==='win'||r.kind==='clear')K.confetti();
}

/* ---------- GameApp をくるむ ---------- */
const Base=window.GameApp;
window.GameApp=function(cfg){
  K.cfg=cfg;K.id=cfg.id;
  const nS=cfg.newState,rd=cfg.render;
  cfg.newState=function(){K.round++;return nS.apply(this,arguments);};
  cfg.render=function(el,s,me,mode,onCell){
    const prev=snap;snap=JSON.parse(JSON.stringify(s));K.s=s;K.me=me;K.mode=mode;K.onCell=onCell;
    document.body.classList.toggle('over',!!s.over);
    document.body.classList.toggle('online',mode==='host'||mode==='guest');
    rd.call(this,el,s,me,mode,onCell,prev);
    if(s.over){
      if(!resShown&&!resTimer&&!resDismissed){
        resTimer=setTimeout(()=>{resTimer=null;resShown=true;showResult(cfg);},cfg.resultDelay!=null?cfg.resultDelay:900);
      }
    }else{resShown=false;resDismissed=false;hideResult();}
  };
  cfg.onLobby=function(){clearTimeout(resTimer);resTimer=null;hideResult();resShown=false;resDismissed=false;K.s=null;snap=null;
    document.body.classList.remove('over');document.body.classList.add('online');cfg.onMenu&&cfg.onMenu();};
  Base(cfg);
  const panel=$('#panel');
  const sync=()=>{const menu=!!panel.querySelector('[data-act=cpu]');
    if(menu&&!document.body.classList.contains('menu')){hideResult();resShown=false;resDismissed=false;K.s=null;snap=null;K.mode='menu';
      document.body.classList.remove('over');cfg.onMenu&&cfg.onMenu();}
    document.body.classList.toggle('menu',menu);};
  new MutationObserver(sync).observe(panel,{childList:true});sync();
};
const rb=$('#rulesBtn');if(rb)rb.onclick=()=>K.showRules();
document.addEventListener('click',e=>{if(e.target.closest('[data-rules]'))K.showRules();});
})();
