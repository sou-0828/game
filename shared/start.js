/* スタート画面（本家風）の組み立て。既存のボタン・設定をそのまま使う。 */
(function(){
const NUM={tictactoe:3,reversi:4,gomoku:5,memory:6,mancala:7,'dots-boxes':8,'connect-four':9,hex:10,'rabbit-hounds':11,yacht:12,'hit-blow':13,war:14,'pig-tail':15,takoyaki:16,'slide-puzzle':17,'six-ball':18,target:19,piano:20,'nine-mens-morris':21,checkers:22,sevens:23,blackjack:24,'last-card':25,klondike:26,spider:27,speed:28,domino:29,ludo:30,'chinese-checkers':31,hanafuda:32,'mahjong-solitaire':33,darts:34,bowling:35,'air-hockey':36,backgammon:37,chess:38,shogi5:39,'texas-poker':40,billiards:41,golf:42,carrom:43,'toy-tennis':44,'toy-soccer':45,'toy-curling':46,'toy-boxing':47,'toy-baseball':48,'vs-tank':49,'coop-tank':50,'slot-car':51,fishing:52,shogi:53,mahjong:54};
/* 29〜54はページ側で番号バッジと人数表示（人数で変わるものもある）を作るので、ここでは写真アイコンだけ入れる */
const SELF=new Set(['domino','ludo','chinese-checkers','hanafuda','mahjong-solitaire','darts','bowling','air-hockey','backgammon','chess','shogi5','texas-poker','billiards','golf','carrom','toy-tennis','toy-soccer','toy-curling','toy-boxing','toy-baseball','vs-tank','coop-tank','slot-car','fishing','shogi','mahjong']);
/* 4人まで遊べるゲームのプレイヤー表示（ほかは1人用なら👤、対戦なら👤🤖） */
const PL={sevens:'<span>👤</span><span>👤</span><span>👤</span><span>👤</span>','last-card':'<span>👤</span><span>👤</span><span>👤</span><span>👤</span>',blackjack:'<span>👤</span><span>👤</span><span class="cpu">🤖</span><span class="cpu">🤖</span>'};
const gid=(location.pathname.replace(/index\.html$/,'').split('/').filter(Boolean).pop())||'';
const solo=document.body.classList.contains('solo');
/* 番号バッジとプレイヤーアイコン */
const top=document.querySelector('header.top'),h1=top&&top.querySelector('h1');
if(top&&h1&&NUM[gid]&&!SELF.has(gid)){
  const n=document.createElement('span');n.className='start-num';n.textContent=NUM[gid];
  top.insertBefore(n,h1);
  const p=document.createElement('div');p.className='start-players';
  p.innerHTML=PL[gid]||(solo?'<span>👤</span>':'<span>👤</span><span class="cpu">🤖</span>');
  top.appendChild(p);
}
/* 中央オブジェクト: 写真風アイコン */
const art=document.querySelector('.hero .art');
if(art&&NUM[gid]){art.innerHTML='<img src="../icons/'+gid+'.webp" alt="">';}
/* パネル整形: プレイする/遊び方/もどる/CPUのつよさ行 */
const panel=document.getElementById('panel'),opts=document.getElementById('opts');
function shape(){
  if(!panel||!document.body.classList.contains('menu'))return;
  const cpu=panel.querySelector('[data-act=cpu]');
  if(cpu)cpu.textContent='プレイする';
  const seg=panel.querySelector('.seg');
  if(seg&&opts&&!seg.closest('#opts')){
    opts.querySelectorAll('.seg-row').forEach(r=>r.remove());
    const row=document.createElement('div');row.className='seg-row';
    row.innerHTML='<span>CPUのつよさ</span>';row.appendChild(seg);
    opts.insertBefore(row,opts.firstChild);
  }
  if(!panel.querySelector('.start-rules')){
    const r=document.createElement('button');r.className='start-rules';r.textContent='遊び方';
    r.onclick=()=>{const b=document.getElementById('rulesBtn');b&&b.click();};
    panel.insertBefore(r,panel.firstChild);
    const back=document.createElement('a');back.className='start-back';back.href='../';back.textContent='もどる';
    panel.appendChild(back);
  }
}
if(panel){new MutationObserver(shape).observe(panel,{childList:true});shape();}
new MutationObserver(shape).observe(document.body,{attributes:true,attributeFilter:['class']});
/* 招待リンク (?code=1234) で来たらコード欄に入れておく */
const qCode=new URLSearchParams(location.search).get('code');
if(qCode&&/^\d{4}$/.test(qCode)){
  const fill=()=>{const i=document.getElementById('joinCode');if(i&&!i.value)i.value=qCode;};
  if(panel)new MutationObserver(fill).observe(panel,{childList:true});
  fill();
}
/* オンライン待機カード: 部屋を作っても画面遷移せず、左側の空きスペースに出す */
let waitCard=null,waitCode='';
function showWait(code){
  waitCode=code;
  if(!waitCard){
    waitCard=document.createElement('div');waitCard.className='hostwait-card';
    waitCard.innerHTML='<div class="hw-title">相手の参加を待っています<span class="hw-dots"><i></i><i></i><i></i></span></div>'+
      '<div class="hw-label">部屋コード</div><div class="hw-code"></div>'+
      '<div class="hw-note">友達にコードか招待リンクを送ってね</div>'+
      '<div class="hw-btns"><button class="hw-copy">招待リンクをコピー</button>'+
      '<button class="hw-cancel">キャンセル</button></div><div class="hw-msg"></div>';
    document.body.appendChild(waitCard);
    waitCard.querySelector('.hw-cancel').onclick=()=>{
      if(window.GameHostWaitCancel)GameHostWaitCancel();else hideWait();};
    waitCard.querySelector('.hw-copy').onclick=async()=>{
      const url=location.origin+location.pathname+'?code='+waitCode;
      const msg=waitCard.querySelector('.hw-msg');
      try{await navigator.clipboard.writeText(url);msg.textContent='招待リンクをコピーしたよ';}
      catch(e){msg.textContent=url;}
    };
  }
  waitCard.querySelector('.hw-code').textContent=code;
  waitCard.querySelector('.hw-title').firstChild.textContent='相手の参加を待っています';
  waitCard.querySelector('.hw-msg').textContent='';
  document.body.classList.add('hostwait');
}
function hideWait(){
  document.body.classList.remove('hostwait');
  if(waitCard)waitCard.remove(),waitCard=null;
}
document.addEventListener('hostwait',e=>showWait(e.detail.code));
document.addEventListener('hostwait-end',hideWait);
document.addEventListener('hostwait-error',e=>{
  if(waitCard){
    waitCard.querySelector('.hw-title').firstChild.textContent=e.detail.message;
    waitCard.querySelector('.hw-msg').textContent='キャンセルして、もう一度部屋を作ってね';
  }
});
})();
