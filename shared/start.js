/* スタート画面（本家風）の組み立て。既存のボタン・設定をそのまま使う。 */
(function(){
const NUM={tictactoe:3,reversi:4,gomoku:5,memory:6,mancala:7,'dots-boxes':8,'connect-four':9,hex:10,'rabbit-hounds':11,yacht:12,'hit-blow':13,war:14,'pig-tail':15,takoyaki:16,'slide-puzzle':17,'six-ball':18,target:19,piano:20};
const gid=(location.pathname.replace(/index\.html$/,'').split('/').filter(Boolean).pop())||'';
const solo=document.body.classList.contains('solo');
/* 番号バッジとプレイヤーアイコン */
const top=document.querySelector('header.top'),h1=top&&top.querySelector('h1');
if(top&&h1&&NUM[gid]){
  const n=document.createElement('span');n.className='start-num';n.textContent=NUM[gid];
  top.insertBefore(n,h1);
  const p=document.createElement('div');p.className='start-players';
  p.innerHTML=solo?'<span>👤</span>':'<span>👤</span><span class="cpu">🤖</span>';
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
})();
