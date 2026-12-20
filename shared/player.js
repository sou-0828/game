/* プレイヤーアイコン＆名前の設定。メニュー右上のアイコンから設定でき、
   各ゲームの自分のアバター表示に反映される。画像は128pxに縮小して
   localStorage に保存するので、端末ごとに保持される。 */
(function(){
'use strict';
const ICON_KEY='game-player-icon',NAME_KEY='game-player-name';
const get=()=>{try{return localStorage.getItem(ICON_KEY)||''}catch(e){return ''}};
const getName=()=>{try{return localStorage.getItem(NAME_KEY)||''}catch(e){return ''}};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const imgHTML=(cls)=>{const v=get();return v?'<img class="player-icon-img '+(cls||'')+'" src="'+v+'" alt="">':'';};
/* ---------- オンライン相手のアイコン・名前 ---------- */
const peers={};let mySeat=null;const helloConns=new Map(); /* conn -> seat or fn */
const validIcon=v=>typeof v==='string'&&v.length<=60000&&
  /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v);
const cleanName=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>&\"']/g,'').trim().slice(0,12):'';
const peerOf=seat=>peers[seat]||null;
const peerImgHTML=seat=>{const q=peers[seat];return q&&q.icon?'<img class="player-icon-img" src="'+q.icon+'" alt="">':'';};
function payload(seat){return{t:'player',seat:seat,icon:get(),name:getName()};}
function sendProfile(conn,seat,prof){
  if(!conn)return;
  const msg={t:'player',seat:seat,icon:prof?prof.icon:get(),name:prof?prof.name:getName()};
  const go=()=>{try{conn.send(msg)}catch(e){}};
  if(conn.open)go();else if(conn.on)conn.on('open',go);
}
/* 接続時に自分のプロフィールを送る（seat は数値か取得関数）。設定変更時にも再送される */
function hello(conn,seat){
  if(!conn)return;
  helloConns.set(conn,seat);
  sendProfile(conn,typeof seat==='function'?seat():seat);
  if(conn.on)conn.on('close',()=>helloConns.delete(conn));
}
/* 既に知っている相手全員のプロフィールを新しい接続先へ送る（ホスト用） */
function sendPeers(conn){for(const seat in peers)sendProfile(conn,+seat,peers[seat]);}
/* 受信したプロフィールを検証して保存。forcedSeat があればそちらを正とする */
function accept(m,forcedSeat){
  if(!m||m.t!=='player')return false;
  const seat=forcedSeat!=null?forcedSeat:m.seat;
  if(!Number.isInteger(seat)||seat<0||seat>7)return false;
  const icon=validIcon(m.icon)?m.icon:'',name=cleanName(m.name);
  if(!icon&&!name){delete peers[seat];}
  else peers[seat]={icon:icon,name:name};
  paintStartPlayers(document);
  document.dispatchEvent(new CustomEvent('player-peer',{detail:{seat:seat}}));
  return true;
}
/* ホストがゲストのプロフィールを他のゲストへ配る（conns は object / Map 両対応） */
function relay(conns,exceptSeat){
  const prof=peers[exceptSeat];if(!prof)return;
  const each=conns instanceof Map?[...conns.entries()]:Object.entries(conns);
  for(const[seat,c]of each)if(+seat!==exceptSeat&&c&&c.open)sendProfile(c,exceptSeat,prof);
}
function forget(seat){
  if(peers[seat]){delete peers[seat];paintStartPlayers(document);
    document.dispatchEvent(new CustomEvent('player-peer',{detail:{seat:seat}}));}
}
function resetPeers(){for(const k in peers)delete peers[k];helloConns.clear();mySeat=null;paintStartPlayers(document);}


/* ---------- 共通CSS ---------- */
const css=document.createElement('style');
css.textContent=
'.player-icon-img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}'+
'.pl .av{overflow:hidden}'+
'.start-players>span{overflow:hidden}'+
'.player-btn{position:fixed;top:14px;right:16px;z-index:60;display:flex;align-items:center;gap:9px;'+
'border:1.5px solid #d8d0c3;background:#fbfaf7;border-radius:99px;padding:5px 14px 5px 5px;cursor:pointer;'+
'font:inherit;font-weight:800;font-size:14px;color:#3b3b3b;box-shadow:0 6px 16px #6b5a3f22}'+
'.player-btn:active{transform:translateY(1px)}'+
'.player-btn .pb-av{width:38px;height:38px;border-radius:50%;background:#e8e2d4;display:grid;place-items:center;'+
'font-size:20px;overflow:hidden;flex:none}'+
'.player-btn .pb-nm{max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'@media (max-width:767px){.player-btn{top:10px;right:10px;padding:4px 10px 4px 4px;font-size:13px}'+
'.player-btn .pb-av{width:32px;height:32px;font-size:17px}}'+
'.player-modal{position:fixed;inset:0;z-index:2147483000;background:#0007;display:flex;align-items:center;'+
'justify-content:center;padding:18px;box-sizing:border-box}'+
'.player-box{background:#fbfaf7;color:#3b3b3b;border-radius:20px;padding:22px;width:min(380px,100%);'+
'box-shadow:0 24px 60px #0005;font-family:"M PLUS Rounded 1c",system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif}'+
'.player-box h3{margin:0 0 14px;font-size:19px;font-weight:800}'+
'.player-drop{border:2.5px dashed #cfc6b4;border-radius:16px;padding:16px;text-align:center;color:#77726a;'+
'font-weight:700;font-size:14px;line-height:1.7;cursor:pointer;transition:border-color .15s,background .15s}'+
'.player-drop.over{border-color:#e2342b;background:#fff3f0}'+
'.player-crop-wrap{display:none;margin-top:14px;text-align:center}'+
'.player-crop{position:relative;width:220px;height:220px;margin:0 auto;border-radius:50%;overflow:hidden;'+
'background:#e8e2d4;touch-action:none;cursor:grab}'+
'.player-crop:active{cursor:grabbing}'+
'.player-crop canvas{position:absolute;left:0;top:0}'+
'.player-zoom{width:220px;margin:12px auto 0;display:block;accent-color:#e2342b}'+
'.player-name{width:100%;box-sizing:border-box;margin-top:14px;padding:11px 14px;border:1.5px solid #d8d0c3;'+
'border-radius:12px;font:inherit;font-weight:700;font-size:15px;background:#fff;color:#3b3b3b}'+
'.player-acts{display:flex;gap:10px;margin-top:16px}'+
'.player-acts button{flex:1;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:800;font-size:15px;cursor:pointer}'+
'.player-save{background:#e2342b;color:#fff;box-shadow:0 4px 0 #a51f18}'+
'.player-save:active{transform:translateY(3px);box-shadow:0 1px 0 #a51f18}'+
'.player-del{background:#eee7da;color:#77726a;flex:0 0 auto!important;padding:12px 16px!important}'+
'.player-cancel{background:#eee7da;color:#3b3b3b}'+
'.hw-seats img,.lobby .seat img{width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:-6px;margin-right:5px}'+'.player-note{margin-top:10px;font-size:12px;color:#99938a;font-weight:700;text-align:center}';
(document.head||document.documentElement).appendChild(css);

/* ---------- 設定モーダル ---------- */
let modal=null,srcImg=null,scale=1,offX=0,offY=0,baseScale=1;
const VIEW=220;
function drawCrop(){
  if(!modal||!srcImg)return;
  const cv=modal.querySelector('.player-crop canvas'),ctx=cv.getContext('2d');
  ctx.clearRect(0,0,VIEW,VIEW);
  const w=srcImg.naturalWidth*baseScale*scale,h=srcImg.naturalHeight*baseScale*scale;
  ctx.drawImage(srcImg,(VIEW-w)/2+offX,(VIEW-h)/2+offY,w,h);
}
function clampOff(){
  if(!srcImg)return;
  const w=srcImg.naturalWidth*baseScale*scale,h=srcImg.naturalHeight*baseScale*scale;
  const mx=Math.max(0,(w-VIEW)/2),my=Math.max(0,(h-VIEW)/2);
  offX=Math.max(-mx,Math.min(mx,offX));offY=Math.max(-my,Math.min(my,offY));
}
function loadFile(file){
  if(!file||!/^image\//.test(file.type))return;
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{
    srcImg=im;scale=1;offX=0;offY=0;
    baseScale=Math.max(VIEW/im.naturalWidth,VIEW/im.naturalHeight);
    modal.querySelector('.player-crop-wrap').style.display='block';
    modal.querySelector('.player-zoom').value=1;
    drawCrop();
  };
  im.src=url;
}
function renderDataURL(){
  const S=128,cv=document.createElement('canvas');cv.width=S;cv.height=S;
  const ctx=cv.getContext('2d'),k=S/VIEW;
  const w=srcImg.naturalWidth*baseScale*scale*k,h=srcImg.naturalHeight*baseScale*scale*k;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,S,S);
  ctx.drawImage(srcImg,(S-w)/2+offX*k,(S-h)/2+offY*k,w,h);
  return cv.toDataURL('image/jpeg',0.85);
}
function closeModal(){if(modal){modal.remove();modal=null;srcImg=null;}}
function openSettings(){
  closeModal();
  modal=document.createElement('div');modal.className='player-modal';
  modal.innerHTML='<div class="player-box" role="dialog" aria-modal="true" aria-label="アイコン設定">'+
    '<h3>アイコン設定</h3>'+
    '<div class="player-drop" tabindex="0">写真をここにドロップ<br>またはクリックして選ぶ<br><small>Ctrl+V で貼り付けもできるよ</small></div>'+
    '<input type="file" accept="image/*" hidden>'+
    '<div class="player-crop-wrap"><div class="player-crop"><canvas width="'+VIEW+'" height="'+VIEW+'"></canvas></div>'+
    '<input class="player-zoom" type="range" min="1" max="3" step="0.01" value="1" aria-label="拡大"></div>'+
    '<input class="player-name" type="text" maxlength="12" placeholder="名前（任意）" value="'+esc(getName())+'">'+
    '<div class="player-acts"><button class="player-cancel">やめる</button>'+
    (get()?'<button class="player-del">アイコン削除</button>':'')+
    '<button class="player-save">保存</button></div>'+
    '<div class="player-note">この端末にだけ保存されるよ</div></div>';
  document.body.appendChild(modal);
  const drop=modal.querySelector('.player-drop'),fileIn=modal.querySelector('input[type=file]');
  drop.onclick=()=>fileIn.click();
  fileIn.onchange=()=>loadFile(fileIn.files[0]);
  ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));
  drop.addEventListener('drop',e=>loadFile(e.dataTransfer.files&&e.dataTransfer.files[0]));
  modal.querySelector('.player-zoom').addEventListener('input',e=>{scale=+e.target.value;clampOff();drawCrop();});
  const crop=modal.querySelector('.player-crop');let drag=null;
  crop.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,ox:offX,oy:offY};crop.setPointerCapture(e.pointerId);});
  crop.addEventListener('pointermove',e=>{if(!drag)return;offX=drag.ox+(e.clientX-drag.x);offY=drag.oy+(e.clientY-drag.y);clampOff();drawCrop();});
  crop.addEventListener('pointerup',()=>drag=null);
  modal.querySelector('.player-cancel').onclick=closeModal;
  modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
  const del=modal.querySelector('.player-del');
  if(del)del.onclick=()=>{try{localStorage.removeItem(ICON_KEY)}catch(e){}closeModal();refresh();};
  modal.querySelector('.player-save').onclick=()=>{
    try{
      if(srcImg)localStorage.setItem(ICON_KEY,renderDataURL());
      const nm=modal.querySelector('.player-name').value.trim();
      if(nm)localStorage.setItem(NAME_KEY,nm);else localStorage.removeItem(NAME_KEY);
    }catch(e){}
    closeModal();refresh();
  };
}
/* Ctrl+V 貼り付け（モーダル表示中のみ） */
document.addEventListener('paste',e=>{
  if(!modal)return;
  const items=(e.clipboardData||{}).items||[];
  for(const it of items){if(it.type&&it.type.indexOf('image/')===0){loadFile(it.getAsFile());e.preventDefault();break;}}
});
/* モーダル表示中はゲーム側のキー操作を止める */
document.addEventListener('keydown',e=>{
  if(!modal)return;
  if(e.key==='Escape')closeModal();
  if(e.target&&e.target.classList&&e.target.classList.contains('player-name')){e.stopPropagation();return;}
  e.stopPropagation();
  if(e.key==='Enter'||e.key.startsWith('Arrow'))e.preventDefault();
},true);

/* ---------- ゲーム側への反映 ---------- */
/* スタート画面右上の 👤 を自分のアイコンに */
function paintStartPlayers(root){
  const v=get();
  (root||document).querySelectorAll('.start-players').forEach(box=>{
    const spans=box.querySelectorAll(':scope>span');
    spans.forEach((sp,i)=>{
      const seat=spans.length>2?i:(i===0?mySeat:(Object.keys(peers).map(Number)[0]));
      const mine=spans.length>2&&mySeat!=null?i===mySeat:i===0;
      if(mine&&v){if(!sp.querySelector('img'))sp.innerHTML=imgHTML();}
      else if(seat!=null&&peers[seat]&&peers[seat].icon){
        if(!sp.querySelector('img'))sp.innerHTML=peerImgHTML(seat);
      }
    });
  });
}
new MutationObserver(muts=>{
  for(const m of muts)for(const n of m.addedNodes){
    if(n.nodeType!==1)continue;
    if(n.classList&&n.classList.contains('start-players'))paintStartPlayers(n.parentNode||document);
    else if(n.querySelector&&n.querySelector('.start-players'))paintStartPlayers(n);
  }
}).observe(document.documentElement,{childList:true,subtree:true});
/* Kit.players の「あなた」行のアバターと名前を差し替える */
function wrapKit(){
  if(!window.Kit||Kit.__playerWrapped)return;
  Kit.__playerWrapped=true;
  const orig=Kit.players;
  Kit.players=function(list){
    const v=get(),nm=getName(),peerSeats=Object.keys(peers).map(Number);
    if(v||nm||peerSeats.length){
      list=list.map((p,i)=>{
        if(!p||typeof p.name!=='string')return p;
        /* 自分: 「あなた」が先頭でなくてもよい（麻雀の「東 あなた」等）。
           seat 明示があり自分の席と違う行は、相手の名前が「あなた」を含んでも自分扱いしない */
        if(p.name.indexOf('あなた')>=0&&!(p.seat!=null&&mySeat!=null&&p.seat!==mySeat)){
          const q=Object.assign({},p);
          if(v)q.av=imgHTML();
          if(nm)q.name=p.name.replace('あなた',esc(nm));
          return q;
        }
        /* 相手: seat 明示があればそれ、なければ2人用として唯一の相手 */
        let seat=p.seat!=null?p.seat:(list.length<=2&&peerSeats.length===1?peerSeats[0]:null);
        const q0=seat!=null?peers[seat]:null;
        if(!q0)return p;
        const q=Object.assign({},p);
        if(q0.icon)q.av=peerImgHTML(seat);
        if(q0.name&&p.name.indexOf(q0.name)<0){
          const m=p.name.match(/^(.*?\s)?(相手|プレイヤー\d+|P\d+|ホスト)/);
          if(m)q.name=(m[1]||'')+esc(q0.name)+p.name.slice(m[0].length);
        }
        return q;
      });
    }
    return orig(list);
  };
  const origWho=Kit.who;
  Kit.who=function(p,me,mode){
    if((mode==='host'||mode==='guest')&&p!==me&&peers[p]&&peers[p].name)return peers[p].name;
    return origWho(p,me,mode);
  };
}
wrapKit();

/* ---------- メニュー右上のボタン ---------- */
let btn=null;
function refresh(){
  paintStartPlayers(document);
  if(btn){
    const v=get(),nm=getName();
    btn.querySelector('.pb-av').innerHTML=v?imgHTML():'👤';
    btn.querySelector('.pb-nm').textContent=nm||'アイコン設定';
  }
  for(const[conn,seat]of helloConns)sendProfile(conn,typeof seat==='function'?seat():seat);
  document.dispatchEvent(new CustomEvent('player-icon-changed'));
}
function mountMenuButton(){
  /* メニュー（ゲーム一覧）でのみ表示。ゲームページには出さない */
  if(!document.getElementById('row')||btn)return;
  btn=document.createElement('button');btn.className='player-btn';
  btn.setAttribute('aria-label','アイコン設定');
  btn.innerHTML='<span class="pb-av">👤</span><span class="pb-nm">アイコン設定</span>';
  btn.onclick=openSettings;
  document.body.appendChild(btn);
  refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{mountMenuButton();paintStartPlayers(document);});
else{mountMenuButton();paintStartPlayers(document);}

window.PlayerIcon={get:get,name:getName,html:imgHTML,imgHTML:imgHTML,openSettings:openSettings,refresh:refresh,
  hello:hello,sendPeers:sendPeers,accept:accept,relay:relay,forget:forget,reset:resetPeers,
  peer:peerOf,peerHTML:peerImgHTML,peers:()=>Object.assign({},peers),
  setSeat:s=>{mySeat=s;paintStartPlayers(document);}};
})();
