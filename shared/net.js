/* 共通エンジン: CPU対戦（強さ3段階）/ オンライン対戦（PeerJS・4桁コード）
   ホストが状態を持ち、ゲストは手だけ送る。効果音・勝敗演出・通算成績つき。 */
(function(){
const WORKER='https://nokkete-tower-players.katou-souma-0828.workers.dev';
let TURN=[];
async function loadTurn(){
  try{
    const ac=new AbortController();setTimeout(()=>ac.abort(),3000);
    const r=await fetch(WORKER+'/turn',{signal:ac.signal});
    if(r.ok){const j=await r.json(),l=j&&j.iceServers,a=Array.isArray(l)?l:l?[l]:[];
      TURN=a.filter(x=>x&&x.urls);}
  }catch(e){}
}
const ICE=()=>({config:{iceServers:[...TURN,
  {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'},
  {urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]}});
const newCode=()=>String(Math.random()*10000|0).padStart(4,'0');

/* 効果音（WebAudio・ファイル不要） */
let AC=null,soundOn=localStorage.getItem('game-sound')!=='off';
function beep(freq,dur,type,vol,delay){
  if(!soundOn)return;
  try{
    AC=AC||new(window.AudioContext||window.webkitAudioContext)();
    const t=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();
    o.type=type||'sine';o.frequency.value=freq;
    g.gain.setValueAtTime(vol||0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(AC.destination);o.start(t);o.stop(t+dur);
  }catch(e){}
}
const SFX={
  place:()=>beep(520,0.09,'triangle',0.14),
  flip:()=>beep(760,0.08,'triangle',0.1),
  bad:()=>beep(180,0.15,'square',0.06),
  win:()=>[523,659,784,1047].forEach((f,i)=>beep(f,0.22,'triangle',0.14,i*0.11)),
  lose:()=>[392,330,262].forEach((f,i)=>beep(f,0.25,'triangle',0.1,i*0.14)),
  draw:()=>beep(440,0.3,'sine',0.1),
  join:()=>{beep(659,0.12,'triangle',0.12);beep(880,0.16,'triangle',0.12,0.1);}
};

window.GameApp=function(cfg){
  const $=id=>document.getElementById(id);
  let mode='menu',me=0,state=null,peer=null,conn=null,code='';
  let cpuTimer=null,tickTimer=null,level=+(localStorage.getItem('game-level')||1);
  let wins=[0,0],draws=0,counted=false,prevOver=false;
  const statusEl=$('status'),boardEl=$('board'),panelEl=$('panel');
  let scoreEl=document.createElement('div');scoreEl.className='scorebar';
  panelEl.after(scoreEl);

  function setStatus(t,cls){
    statusEl.innerHTML='<span class="dot"></span><span>'+t+'</span>';
    statusEl.className=cls||'';
  }
  function renderScore(){
    if(mode==='menu'||cfg.solo||!state){scoreEl.innerHTML='';return;}
    const opp=mode==='cpu'?'CPU':'相手';
    scoreEl.innerHTML='<div>あなた<b>'+wins[me]+'</b></div><div>引き分け<b>'+draws+'</b></div><div>'+opp+'<b>'+wins[1-me]+'</b></div>';
  }
  function confetti(){
    const colors=['#ffd23f','#ff6ec7','#3ddc84','#6ee7ff','#ff9f43'];
    for(let i=0;i<36;i++){
      const d=document.createElement('div');d.className='confetti';
      d.style.left=Math.random()*100+'%';
      d.style.background=colors[i%colors.length];
      d.style.animationDuration=(1.4+Math.random()*1.4)+'s';
      d.style.animationDelay=(Math.random()*0.5)+'s';
      boardEl.appendChild(d);setTimeout(()=>d.remove(),3400);
    }
  }
  function render(){
    if(!state){if(mode==='host'||mode==='guest')lobby();else boardEl.innerHTML='';renderScore();return;}
    cfg.render(boardEl,state,me,mode,onCell);
    const myTurn=!state.over&&state.turn===me&&mode!=='menu';
    setStatus(cfg.status(state,me,mode),state.over?'over':myTurn?'myturn':'');
    if(state.over&&!prevOver){
      const label=state.win===-1?'引き分け':state.win===me?'勝ち！':(mode==='cpu'?'CPUの勝ち':'負け…');
      const b=document.createElement('div');b.className='banner';
      b.innerHTML='<div>'+label+'</div>';boardEl.appendChild(b);
      if(state.win===me){SFX.win();confetti();}
      else if(state.win===-1)SFX.draw();else SFX.lose();
      if(!counted){counted=true;
        if(state.win===-1)draws++;else wins[state.win]++;}
    }
    prevOver=!!state.over;
    renderScore();
  }
  function panel(html){panelEl.innerHTML=html;
    panelEl.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act));}
  function soundBtn(){return '<button data-act="sound">'+(soundOn?'🔊 音あり':'🔇 音なし')+'</button>';}
  function menuPanel(){
    if(cfg.solo){panel('<button class="primary" data-act="cpu">はじめる</button>'+soundBtn());return;}
    panel('<button class="primary" data-act="cpu">CPUと対戦</button>'+
      '<span class="seg">'+['やさしい','ふつう','つよい'].map((t,i)=>
        '<button data-act="level'+i+'" class="'+(level===i?'on':'')+'">'+t+'</button>').join('')+'</span>'+
      '<button data-act="host">オンラインで部屋を作る</button>'+
      '<input id="joinCode" inputmode="numeric" maxlength="4" placeholder="コード">'+
      '<button data-act="join">参加する</button>'+soundBtn());
  }
  function gamePanel(extra){
    panel((extra||'')+'<button class="primary" data-act="rematch">もう一回</button>'+
      '<button data-act="leave">やめる</button>'+soundBtn());
  }
  let guestLost=false;
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  function lobby(){
    const host=mode==='host',ok=!!(conn&&conn.open)&&!guestLost,link=location.origin+location.pathname+'#'+code;
    const pl=(name,sub,on)=>'<div class="lb-p'+(on?' on':'')+'"><span class="lb-av">'+(on?'●':'…')+'</span><b>'+name+'</b><small>'+sub+'</small></div>';
    boardEl.innerHTML='<div class="lobby"><div class="lb-h">ルームコード</div><div class="lb-code">'+esc(code)+'</div>'+
      (host?'<div class="lb-inv"><input readonly value="'+esc(link)+'"><button data-act="copy">コピー</button></div>'+
        '<p class="lb-note">招待リンクを友だちに送るか、コードを伝えてね。友だちは同じゲームを開いて「参加する」を押すだけ。</p>':'')+
      '<div class="lb-pl">'+(host?pl('あなた','ホスト',true)+pl(ok?'相手':'まだいません',ok?'参加しました':'参加を待っています…',ok)
        :pl('ホスト',ok?'参加中':'接続が切れました',ok)+pl('あなた','参加しました',ok))+'</div>'+
      (host?'<button class="primary lb-go" data-act="start"'+(ok?'':' disabled')+'>ゲーム開始</button>'
        :'<p class="lb-note">'+(ok?'ホストが開始するのを待っています…':guestLost?'ホストが退出しました。「やめる」でメニューに戻れます。':'接続しています…')+'</p>')+'</div>';
    boardEl.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act));
    if(host)setStatus(ok?'相手が参加しました！「ゲーム開始」を押してね':'相手の参加を待っています… コード '+code,ok?'myturn':'');
    else setStatus(ok?'ホストが開始するのを待っています…':guestLost?'ホストが退出しました':'接続中…');
  }
  function toLobby(){
    clearTimeout(cpuTimer);clearTimeout(tickTimer);state=null;counted=false;prevOver=false;
    cfg.onLobby&&cfg.onLobby();panel('<button data-act="leave">やめる</button>'+soundBtn());render();
  }
  function broadcast(){if(conn&&conn.open)conn.send({t:'state',s:state});}
  function scheduleCpu(){
    clearTimeout(cpuTimer);
    if(mode!=='cpu'||!state||state.over||state.turn!==1||state.lock)return;
    cpuTimer=setTimeout(()=>{
      const m=cfg.cpuMove(state,level);
      if(m!=null&&cfg.apply(state,1,m)){SFX.place();afterMove();}
    },600+Math.random()*350);
  }
  function scheduleTick(){
    clearTimeout(tickTimer);
    if(mode==='guest'||!state||!state.lock)return;
    tickTimer=setTimeout(()=>{if(cfg.tick&&cfg.tick(state))afterMove();},1000);
  }
  function afterMove(){render();broadcast();scheduleCpu();scheduleTick();}
  function fresh(){state=cfg.newState();counted=false;prevOver=false;}
  function startCpu(){mode='cpu';me=0;fresh();gamePanel();render();scheduleCpu();
    if(cfg.solo&&cfg.onStart)cfg.onStart(state,render);}
  function waiting(){return mode==='host'&&!(conn&&conn.open);}
  function syncWait(){document.body.classList.toggle('net-wait',waiting());}
  function onCell(m){
    if(!state||state.over||state.lock||mode==='menu')return;
    if(waiting()){SFX.bad();setStatus(conn?'相手が退出したよ':'相手の参加を待ってる… コードは '+code);return;}
    if(state.turn!==me){SFX.bad();return;}
    if(mode==='guest'){if(conn&&conn.open)conn.send({t:'move',m});SFX.place();return;}
    if(cfg.apply(state,me,m)){SFX.place();afterMove();}
    else SFX.bad();
  }
  async function act(a){
    if(a==='cpu')startCpu();
    else if(a.startsWith('level')){level=+a.slice(5);localStorage.setItem('game-level',level);menuPanel();}
    else if(a==='sound'){soundOn=!soundOn;localStorage.setItem('game-sound',soundOn?'on':'off');
      mode==='menu'?menuPanel():gamePanel(lastExtra);}
    else if(a==='host')startHost();
    else if(a==='start'){
      if(mode!=='host'||!conn||!conn.open||state)return;
      fresh();gamePanel(lastExtra);syncWait();render();broadcast();scheduleTick();
    }
    else if(a==='join'){
      const c=($('joinCode').value||'').trim();
      if(!/^\d{4}$/.test(c)){setStatus('4桁のコードを入れてね');SFX.bad();return;}
      startGuest(c);
    }
    else if(a==='copy'){
      const link=location.origin+location.pathname+'#'+code;
      try{await navigator.clipboard.writeText(link);setStatus('招待リンクをコピーしたよ');}
      catch(e){const i=boardEl.querySelector('.lb-inv input');if(i){i.select();}setStatus('リンクを長押ししてコピーしてね');}
    }
    else if(a==='rematch'){
      if(waiting())return;
      if(!state)return;
      if(mode==='guest'){if(conn&&conn.open)conn.send({t:'rematch'});setStatus('相手に再戦をお願いしたよ');return;}
      fresh();render();broadcast();scheduleCpu();
    }
    else if(a==='leave')leave();
  }
  let lastExtra='';
  function leave(){
    clearTimeout(cpuTimer);clearTimeout(tickTimer);
    try{conn&&conn.close()}catch(e){}
    try{peer&&peer.destroy()}catch(e){}
    peer=null;conn=null;mode='menu';state=null;boardEl.innerHTML='';lastExtra='';guestLost=false;syncWait();
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    setStatus('モードを選んでね');menuPanel();renderScore();
  }
  async function startHost(retry){
    await loadTurn();
    code=newCode();mode='host';me=0;guestLost=false;
    lastExtra='<span class="note">ルーム</span><span class="code">'+code+'</span>';
    syncWait();toLobby();
    peer=new Peer(cfg.id+'-sou0828-'+code,ICE());
    peer.on('connection',c=>{
      if(conn&&conn.open){c.on('open',()=>c.send({t:'full'}));return;}
      conn=c;
      c.on('open',()=>{SFX.join();syncWait();toLobby();c.send({t:'lobby'});});
      c.on('data',m=>{
        if(!m)return;
        if(m.t==='move'&&state.turn===1&&!state.over&&!state.lock){
          if(cfg.apply(state,1,m.m)){SFX.place();afterMove();}
        }else if(m.t==='rematch'&&state){fresh();render();broadcast();}
      });
      c.on('close',()=>{if(conn!==c)return;conn=null;syncWait();if(mode!=='host')return;toLobby();setStatus('相手が退出しました。新しい相手を待っています… コード '+code);});
    });
    peer.on('error',e=>{
      if(e.type==='unavailable-id'&&!retry){try{peer.destroy()}catch(_){}startHost(true);}
      else if(mode==='host'&&!conn)setStatus('接続できなかった。もう一度ためしてね');
    });
  }
  async function startGuest(c){
    await loadTurn();
    mode='guest';me=1;code=c;state=null;guestLost=false;
    lastExtra='<span class="note">ルーム</span><span class="code">'+c+'</span>';
    toLobby();
    peer=new Peer(ICE());
    peer.on('open',()=>{
      conn=peer.connect(cfg.id+'-sou0828-'+c,{reliable:true});
      let opened=false;
      conn.on('open',()=>{opened=true;SFX.join();render();});
      conn.on('data',m=>{
        if(!m)return;
        if(m.t==='state'){
          const wasOver=state&&state.over,first=!state;
          state=m.s;if(first)gamePanel(lastExtra);
          if(!wasOver&&!state.over)counted=false;
          render();
        }
        else if(m.t==='lobby'){if(state)toLobby();else render();}
        else if(m.t==='full'){opened=true;try{conn.close()}catch(e){}conn=null;boardEl.innerHTML='';setStatus('その部屋はもう対戦中だよ');}
      });
      conn.on('close',()=>{if(mode!=='guest'||!conn)return;guestLost=true;toLobby();});
      setTimeout(()=>{if(!opened&&mode==='guest')setStatus('部屋が見つからない。コードを確かめてね');},9000);
    });
    peer.on('error',e=>{
      if(e.type==='peer-unavailable')setStatus('部屋が見つからない。コードを確かめてね');
      else if(mode==='guest'&&!state)setStatus('接続できなかった。もう一度ためしてね');
    });
  }
  setStatus('モードを選んでね');
  menuPanel();
  function fromHash(){const h=location.hash.slice(1);
    if(mode==='menu'&&!cfg.solo&&/^\d{4}$/.test(h)&&$('joinCode')){$('joinCode').value=h;
      setStatus('招待されたルーム '+h+'：「参加する」を押してね','myturn');}}
  fromHash();window.addEventListener('hashchange',fromHash);
};
})();
