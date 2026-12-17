/* 共通エンジン: CPU対戦 / オンライン対戦（PeerJS・4桁コード）
   ホストが状態を持ち、ゲストは手だけ送る。 */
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

window.GameApp=function(cfg){
  const $=id=>document.getElementById(id);
  let mode='menu';           // menu | cpu | host | guest
  let me=0, state=null, peer=null, conn=null, code='', cpuTimer=null, tickTimer=null;
  const statusEl=$('status'), boardEl=$('board'), panelEl=$('panel');

  function setStatus(t){statusEl.textContent=t;}
  function render(){
    if(!state){boardEl.innerHTML='';return;}
    cfg.render(boardEl,state,me,mode,onCell);
    setStatus(cfg.status(state,me,mode));
  }
  function panel(html){panelEl.innerHTML=html;
    panelEl.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act));}
  function menuPanel(){
    panel('<button data-act="cpu">CPUと対戦</button>'+
      '<button data-act="host">オンラインで部屋を作る</button>'+
      '<input id="joinCode" inputmode="numeric" maxlength="4" placeholder="コード">'+
      '<button data-act="join">参加する</button>');
  }
  function gamePanel(extra){
    panel((extra||'')+'<button data-act="rematch">もう一回</button><button data-act="leave">やめる</button>');
  }
  function broadcast(){if(conn&&conn.open)conn.send({t:'state',s:state});}
  function scheduleCpu(){
    clearTimeout(cpuTimer);
    if(mode!=='cpu'||!state||state.over||state.turn!==1||state.lock)return;
    cpuTimer=setTimeout(()=>{
      const m=cfg.cpuMove(state);
      if(m!=null&&cfg.apply(state,1,m)){afterMove();}
    },650);
  }
  function scheduleTick(){
    clearTimeout(tickTimer);
    if(mode==='guest'||!state||!state.lock)return;
    tickTimer=setTimeout(()=>{if(cfg.tick&&cfg.tick(state)){afterMove();}},950);
  }
  function afterMove(){render();broadcast();scheduleCpu();scheduleTick();}
  function startCpu(){mode='cpu';me=0;state=cfg.newState();gamePanel();render();}
  function onCell(m){
    if(!state||state.over||state.lock)return;
    if(mode==='cpu'||mode==='host'){
      if(state.turn!==me)return;
      if(cfg.apply(state,me,m))afterMove();
    }else if(mode==='guest'){
      if(state.turn!==me)return;
      if(conn&&conn.open)conn.send({t:'move',m});
    }
  }
  async function act(a){
    if(a==='cpu')startCpu();
    else if(a==='host')startHost();
    else if(a==='join'){
      const c=($('joinCode').value||'').trim();
      if(!/^\d{4}$/.test(c)){setStatus('4桁のコードを入れてね');return;}
      startGuest(c);
    }
    else if(a==='rematch'){
      if(mode==='guest'){if(conn&&conn.open)conn.send({t:'rematch'});setStatus('相手に再戦をお願いしたよ');return;}
      state=cfg.newState();render();broadcast();scheduleCpu();
    }
    else if(a==='leave')leave();
  }
  function leave(){
    clearTimeout(cpuTimer);clearTimeout(tickTimer);
    try{conn&&conn.close()}catch(e){}
    try{peer&&peer.destroy()}catch(e){}
    peer=null;conn=null;mode='menu';state=null;boardEl.innerHTML='';
    setStatus('');menuPanel();
  }
  async function startHost(retry){
    await loadTurn();
    code=newCode();mode='host';me=0;state=cfg.newState();
    gamePanel('<span class="note">コード</span><span class="code">'+code+'</span>');
    render();setStatus('相手の参加を待ってる… コードは '+code);
    peer=new Peer(cfg.id+'-sou0828-'+code,ICE());
    peer.on('connection',c=>{
      if(conn&&conn.open){c.on('open',()=>c.send({t:'full'}));return;}
      conn=c;
      c.on('open',()=>{broadcast();render();});
      c.on('data',m=>{
        if(!m)return;
        if(m.t==='move'&&state.turn===1&&!state.over&&!state.lock){
          if(cfg.apply(state,1,m.m))afterMove();
        }else if(m.t==='rematch'){state=cfg.newState();render();broadcast();}
      });
      c.on('close',()=>{conn=null;setStatus('相手が退出したよ');});
    });
    peer.on('error',e=>{
      if(e.type==='unavailable-id'&&!retry){try{peer.destroy()}catch(_){}startHost(true);}
      else if(mode==='host'&&!conn)setStatus('接続できなかった。もう一度ためしてね');
    });
  }
  async function startGuest(c){
    await loadTurn();
    mode='guest';me=1;code=c;state=null;boardEl.innerHTML='';
    gamePanel('<span class="note">コード '+c+'</span>');
    setStatus('接続中…');
    peer=new Peer(ICE());
    peer.on('open',()=>{
      conn=peer.connect(cfg.id+'-sou0828-'+c,{reliable:true});
      let opened=false;
      conn.on('open',()=>{opened=true;setStatus('接続できた。相手の開始を待ってる…');});
      conn.on('data',m=>{
        if(!m)return;
        if(m.t==='state'){state=m.s;render();}
        else if(m.t==='full')setStatus('その部屋はもう対戦中だよ');
      });
      conn.on('close',()=>setStatus('接続が切れたよ'));
      setTimeout(()=>{if(!opened&&mode==='guest')setStatus('部屋が見つからない。コードを確かめてね');},9000);
    });
    peer.on('error',e=>{
      if(e.type==='peer-unavailable')setStatus('部屋が見つからない。コードを確かめてね');
      else if(mode==='guest'&&!state)setStatus('接続できなかった。もう一度ためしてね');
    });
  }
  menuPanel();
};
})();
