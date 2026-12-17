/* 大富豪：追加ルール演出の3D版（Three.js）
   index.html から動的 import される。ゲームのロジックには一切触れない。
   - 描画の土台（レンダラー・カメラ・ブルーム）は init() で1回だけ作り、使い回す
   - 演出ごとに作ったジオメトリ・マテリアル・テクスチャは終了時に dispose する
   - 演出の時間は index.html 側のタイマーと同じ t0（performance.now）を基準にする
   - キャンバスは黒背景で描き、CSS の mix-blend-mode: screen で画面に重ねる（黒＝透明扱い） */
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

let R=null,canvas=null,composer=null,bloom=null,rpass=null,cam=null,lost=false,onLost=null,cur=null;
let Q=1,slowN=0;               // 画質（重い端末では自動で下げる）
const BLOOM=1.15;

export function init(o={}){
 onLost=o.onLost||null;
 canvas=document.createElement('canvas');canvas.className='fx3';canvas.style.display='none';(o.host||document.body).append(canvas);
 R=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
 R.setClearColor(0x000000,1);R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.SRGBColorSpace;
 cam=new THREE.PerspectiveCamera(40,1,.1,100);
 composer=new EffectComposer(R);rpass=new RenderPass(new THREE.Scene(),cam);composer.addPass(rpass);
 bloom=new UnrealBloomPass(new THREE.Vector2(256,256),BLOOM,.6,.85);composer.addPass(bloom);composer.addPass(new OutputPass());
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;if(cur)cur.fail(new Error('WebGLのコンテキストが失われた'));if(onLost)onLost()});
 size();addEventListener('resize',size);
 if(!R.getContext())throw new Error('WebGLが使えない');
}
function size(){if(!R)return;const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(devicePixelRatio||1,1.5));R.setSize(w,h,false);composer.setPixelRatio(R.getPixelRatio());composer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}

export const has=n=>!lost&&n in SCN;

/* ---- 小道具 ---- */
const ease={io:k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,o:k=>1-Math.pow(1-k,3),i:k=>k*k*k,
 /* ゆっくり → 急加速 → ピタッと止まる（最後にわずかに行き過ぎて戻る） */
 snap:k=>{if(k<.35)return .08*(k/.35)**2;const u=(k-.35)/.65;return .08+.92*(1-Math.pow(1-u,4))*(1+.06*Math.sin(u*Math.PI))}};
const cl=(a,b,k)=>a+(b-a)*Math.max(0,Math.min(1,k)),seg=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));

/* 今のカード表示（白地・角に数字とマーク・中央に大きなマーク）と同じ見た目を Canvas に描く */
function cardTexture(cd){const w=256,h=364,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
 const rr=(x,y,ww,hh,r)=>{g.beginPath();if(g.roundRect)g.roundRect(x,y,ww,hh,r);else g.rect(x,y,ww,hh)};
 const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#ffffff');gr.addColorStop(1,'#f1ece1');rr(4,4,w-8,h-8,24);g.fillStyle=gr;g.fill();g.lineWidth=4;g.strokeStyle='#d8cdb8';g.stroke();
 const col=cd.jk?'#6a1b9a':cd.red?'#d62828':'#1d2433';g.fillStyle=col;g.textAlign='center';g.textBaseline='alphabetic';
 if(cd.jk){g.font='900 46px system-ui,sans-serif';g.fillText('JOKER',w/2,70);g.font='160px serif';g.textBaseline='middle';g.fillText('★',w/2,h/2+20);}
 else{g.font='900 64px system-ui,sans-serif';g.textAlign='left';g.fillText(cd.r,22,76);g.font='52px serif';g.fillText(cd.s,24,128);
  g.save();g.translate(w,h);g.rotate(Math.PI);g.font='900 64px system-ui,sans-serif';g.fillText(cd.r,22,76);g.font='52px serif';g.fillText(cd.s,24,128);g.restore();
  g.textAlign='center';g.textBaseline='middle';g.font='170px serif';g.fillText(cd.s,w/2,h/2+8)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
/* 魔法陣（白で描いて、マテリアルの色で赤く光らせる） */
function circleTexture(){const s=512,c=document.createElement('canvas');c.width=c.height=s;const g=c.getContext('2d'),m=s/2;g.strokeStyle='#fff';g.fillStyle='#fff';g.translate(m,m);
 const ring=(r,w)=>{g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()};
 ring(246,6);ring(232,2);ring(178,4);ring(166,1.5);ring(70,3);
 const star=(r,n,step,rot)=>{g.beginPath();for(let i=0;i<=n;i++){const a=rot+i*step*Math.PI*2/n;i?g.lineTo(Math.cos(a)*r,Math.sin(a)*r):g.moveTo(Math.cos(a)*r,Math.sin(a)*r)}g.lineWidth=3;g.stroke()};
 star(166,5,2,-Math.PI/2);star(120,6,1,0);star(120,6,1,Math.PI/6);
 for(let i=0;i<36;i++){const a=i*Math.PI*2/36;g.save();g.rotate(a);g.fillRect(-2,-228,4,i%3?10:22);if(i%3===0){g.beginPath();g.moveTo(-7,-200);g.lineTo(7,-200);g.lineTo(0,-188);g.closePath();g.fill()}g.restore()}
 for(let i=0;i<12;i++){g.save();g.rotate(i*Math.PI/6+.13);g.font='bold 22px serif';g.textAlign='center';g.fillText('ᚱᛟᚾᛞᛖᚷᛉᛏᛒᛗᛚᚹ'[i],0,-196);g.restore()}
 const t=new THREE.CanvasTexture(c);return t}
function dotTexture(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
 gr.addColorStop(0,'#ffffff');gr.addColorStop(.25,'#ffffffcc');gr.addColorStop(1,'#ffffff00');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}

/* 粒子：位置と速度を CPU で更新する Points。count は画質で増減 */
function makePoints(n,col,size,trash){const geo=new THREE.BufferGeometry(),pos=new Float32Array(n*3);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const tex=dotTexture(),mat=new THREE.PointsMaterial({size,map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:new THREE.Color(col).multiplyScalar(1.6),sizeAttenuation:true});
 trash.push(geo,mat,tex);const p=new THREE.Points(geo,mat);p.frustumCulled=false;return{p,pos,vel:new Float32Array(n*3),life:new Float32Array(n),n}}

/* ---- 演出本体 ---- */
const SCN={
 /* 革命：浮かぶ4枚 → 赤い魔法陣 → ヒットストップ → 4枚が表のまま天地逆転 → 赤い粒子 → 引いて消える（約4.1秒） */
 '革命'(ctx,trash){
  const sc=new THREE.Scene(),cards=ctx.cards.slice(0,8),n=cards.length;
  /* カードの並び：少し重ねた扇形。端末の縦横比に合わせてカメラ距離を決める */
  const sp=.66,wid=sp*(n-1)+1,fit=Math.max(5.2,(wid+.9)/cam.aspect/(2*Math.tan(THREE.MathUtils.degToRad(20))));
  const group=new THREE.Group();sc.add(group);
  const geo=new THREE.PlaneGeometry(1,1.42);trash.push(geo);
  const glowTex=dotTexture();trash.push(glowTex);
  const meshes=cards.map((cd,i)=>{const tex=cardTexture(cd),mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,color:new THREE.Color(.78,.78,.78)});trash.push(tex,mat);
   const m=new THREE.Mesh(geo,mat),o=i-(n-1)/2;m.userData={x:o*sp,fan:-o*.07,z:i*.012,d:i*.07};
   /* カードの縁の赤い光（ブルームで光る） */
   const hm=new THREE.MeshBasicMaterial({map:glowTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:new THREE.Color(1.5,.1,.22),opacity:0});trash.push(hm);
   const halo=new THREE.Mesh(new THREE.PlaneGeometry(1.9,2.4),hm);trash.push(halo.geometry);halo.position.z=-.02;m.add(halo);m.userData.halo=hm;
   group.add(m);return m});
  /* 魔法陣（床に寝かせた2枚を逆回転） */
  const ct=circleTexture();trash.push(ct);
  const mkC=(r,col)=>{const mat=new THREE.MeshBasicMaterial({map:ct,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:col,opacity:0});const g=new THREE.PlaneGeometry(r,r);trash.push(mat,g);const m=new THREE.Mesh(g,mat);m.rotation.x=-Math.PI/2;m.position.y=-1.15;sc.add(m);return m};
  const c1=mkC(5.4,new THREE.Color(2.4,.12,.25)),c2=mkC(3.6,new THREE.Color(1.6,.4,.5));
  /* 衝撃波のリング */
  const rg=new THREE.RingGeometry(.92,1,96);trash.push(rg);
  const mkR=(col,flat)=>{const mat=new THREE.MeshBasicMaterial({color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,opacity:0});trash.push(mat);const m=new THREE.Mesh(rg,mat);if(flat){m.rotation.x=-Math.PI/2;m.position.y=-1.15}sc.add(m);return m};
  const w1=mkR(new THREE.Color(3,.3,.5),true),w2=mkR(new THREE.Color(3,3,3),false);
  /* 粒子：A＝集まって弾ける、B＝舞い上がる火の粉 */
  const A=makePoints(Math.round(600*Q),'#ff2b4f',.07,trash),B=makePoints(Math.round(420*Q),'#ff7a8a',.07,trash);sc.add(A.p,B.p);
  const A0=new Float32Array(A.n*3),AR=new Float32Array(A.n);
  for(let i=0;i<A.n;i++){const th=Math.random()*Math.PI*2,ph=Math.acos(Math.random()*2-1),r=3.5+Math.random()*2.5;A0.set([Math.sin(ph)*Math.cos(th),Math.cos(ph)*.6,Math.sin(ph)*Math.sin(th)],i*3);A.life[i]=r;AR[i]=1.3+Math.random()*1.4}
  for(let i=0;i<B.n;i++){B.pos.set([(Math.random()-.5)*7,-1.2-Math.random()*2,(Math.random()-.5)*4],i*3);B.vel.set([(Math.random()-.5)*.3,.6+Math.random()*1.2,(Math.random()-.5)*.3],i*3);B.life[i]=Math.random()*1.2}
  let burstDone=false,prev=0;
  rpass.scene=sc;
  return function frame(t,dt){
   /* ヒットストップ：1.70〜1.82秒は時間を止める */
   const HS=1.7,HE=1.82,tv=t<HS?t:t<HE?HS:t-(HE-HS),dv=t>=HS&&t<HE?0:dt;
   /* カメラ：寄る → 回り込む → 発動で揺れる → 引く */
   const orbit=cl(0,.48,ease.io(seg(tv,.8,1.7)))-cl(0,.2,ease.io(seg(tv,1.9,3.4)));
   let D=fit*cl(1.3,1,ease.io(seg(tv,0,1.4)));D*=cl(1,1.7,ease.i(seg(tv,3.35,3.98)));
   const hgt=cl(.2,1.05,ease.io(seg(tv,.5,1.7)));
   cam.position.set(Math.sin(orbit)*D,hgt,Math.cos(orbit)*D);
   const sh=t>=HE&&t<HE+.45?(1-(t-HE)/.45)*.12:0;if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   cam.lookAt(0,-.05+cl(0,.75,ease.io(seg(t,HE+.15,HE+.75))),0);
   /* カード：下から浮かぶ（ふわふわ）→ 発動で表のまま180度回って天地逆転 */
   const flip=ease.snap(seg(t,HE,HE+.42));
   meshes.forEach((m,i)=>{const u=m.userData,k=ease.o(seg(tv,u.d,.75+u.d));
    m.position.set(u.x,cl(-2.2,0,k)+Math.sin(tv*2.2+i)*.04*(1-flip),u.z);m.material.opacity=k;
    m.rotation.set(Math.sin(tv*1.6+i)*.08*(1-flip),Math.sin(tv*1.3+i*.7)*.12*(1-flip),u.fan+Math.PI*flip);
    const pun=t>=HE?1+.14*Math.sin(Math.PI*seg(t,HE,HE+.42)):1;m.scale.setScalar(pun);
    u.halo.opacity=cl(0,.35,seg(tv,.8,1.7))+(t>=HE?.5*(1-seg(t,HE,HE+.8)):0)})
   group.position.y=0;
   /* 魔法陣：回りながら広がる。発動の瞬間に一番明るく */
   const ck=ease.o(seg(tv,.8,1.6)),fl=t>=HE?Math.max(0,1-(t-HE)/.5):0,fade=1-seg(tv,3.2,3.9);
   c1.scale.setScalar(.15+ck*.85+fl*.12);c2.scale.setScalar(.1+ck*.9);c1.rotation.z=tv*.7;c2.rotation.z=-tv*1.3;
   c1.material.opacity=(ck*.85+fl*.6)*fade;c2.material.opacity=(ck*.7+fl*.4)*fade;
   /* 衝撃波 */
   const wk=seg(t,HE,HE+.6);w1.scale.setScalar(.2+ease.o(wk)*7);w1.material.opacity=t>=HE?(1-wk):0;
   const wk2=seg(t,HE+.05,HE+.55);w2.scale.setScalar(.2+ease.o(wk2)*5);w2.material.opacity=t>=HE+.05?(1-wk2)*.9:0;w2.lookAt(cam.position);
   /* 粒子A：0.8〜1.7秒で中心へ集まり、発動で外へ弾ける */
   if(t>=HE&&!burstDone){burstDone=true;for(let i=0;i<A.n;i++){const th=Math.random()*Math.PI*2,ph=Math.acos(Math.random()*2-1),v=3+Math.random()*7;A.pos.set([0,0,0],i*3);A.vel.set([Math.sin(ph)*Math.cos(th)*v,Math.cos(ph)*v*.7,Math.sin(ph)*Math.sin(th)*v],i*3);A.life[i]=0}}
   if(!burstDone){const g=ease.io(seg(tv,.7,1.7));for(let i=0;i<A.n;i++){const r=A.life[i]+(AR[i]-A.life[i])*g,a=tv*(1.2+g*2)*(i%2?1:-1)*.3,j=i*3,x=A0[j],z=A0[j+2],ca=Math.cos(a),sa=Math.sin(a);A.pos[j]=(x*ca-z*sa)*r;A.pos[j+1]=A0[j+1]*r;A.pos[j+2]=(x*sa+z*ca)*r}A.p.material.opacity=seg(tv,.6,1.1)*.8}
   else{const f=Math.pow(.9,dv*60);for(let i=0;i<A.n;i++){const j=i*3;A.vel[j]*=f;A.vel[j+1]=A.vel[j+1]*f-1.2*dv;A.vel[j+2]*=f;A.pos[j]+=A.vel[j]*dv;A.pos[j+1]+=A.vel[j+1]*dv;A.pos[j+2]+=A.vel[j+2]*dv}A.p.material.opacity=1-seg(t,HE+.4,HE+1.3)}
   A.p.geometry.attributes.position.needsUpdate=true;
   /* 粒子B：余韻の火の粉。下から舞い上がる */
   const bOn=seg(t,HE+.1,HE+.6)*(1-seg(tv,3.3,3.95));B.p.material.opacity=bOn;
   if(bOn>0)for(let i=0;i<B.n;i++){const j=i*3;B.pos[j]+=(B.vel[j]+Math.sin(tv*2+i)*.25)*dv;B.pos[j+1]+=B.vel[j+1]*dv;B.pos[j+2]+=B.vel[j+2]*dv;if(B.pos[j+1]>3.2){B.pos[j+1]=-1.3;B.pos[j]=(Math.random()-.5)*7}}
   B.p.geometry.attributes.position.needsUpdate=true;
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(1+fl*.8);
   prev=t};
 },
};

/* ---- 再生と停止 ---- */
export function play(name,ctx){
 if(!R||lost||!SCN[name])throw new Error('3D演出なし: '+name);
 const trash=[];let raf=0,stopped=false,last=performance.now(),acc=0,cnt=0;
 const frame=SCN[name](ctx,trash);
 canvas.style.display='block';canvas.style.opacity='0';
 const fadeIn=canvas.animate([{opacity:0},{opacity:1}],{duration:250,fill:'forwards'});
 const h={stop,fail};cur=h;
 function stop(){if(stopped)return;stopped=true;cancelAnimationFrame(raf);if(cur===h)cur=null;fadeIn.cancel();canvas.style.display='none';
  for(const o of trash){try{o.dispose()}catch{}}trash.length=0;rpass.scene=new THREE.Scene();try{R.renderLists.dispose()}catch{}}
 function fail(e){if(stopped)return;stop();ctx.onError&&ctx.onError(e)}
 function loop(now){if(stopped)return;const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-ctx.t0)/1000;
  /* 重い端末の自動調整：20フレームの平均が45fpsを下回ったら画質を下げる */
  acc+=dt;cnt++;if(cnt>=20){const avg=acc/cnt;acc=0;cnt=0;if(avg>.022){if(++slowN>=2&&Q>.3){Q=Math.max(.3,Q*.65);slowN=0}}else slowN=0}
  try{frame(t,dt);composer.render(dt)}catch(e){fail(e);return}
  /* 終わり際は描画ごと薄くして通常画面へ */
  if(t>ctx.dur-.35)canvas.style.opacity=String(Math.max(0,(ctx.dur-t)/.35));
  if(t>=ctx.dur){stop();return}
  raf=requestAnimationFrame(loop)}
 raf=requestAnimationFrame(loop);
 return h;
}

/* ======== カットインの3Dカード ========
 プレイヤーのアイコン画像（写真も可）を、厚みのあるカードの表に貼って見せる。
 小さな描画用WebGLを1つだけ作って使い回し、描いた絵を各カットイン枠の2Dキャンバスへ写す。
 画像がまだ読めていない・読めなかった・WebGLが失われた → 呼び出し側は今の2Dアイコンのまま。 */
const IMG=new Map();let CR=null,CS=null,CC=null,cDead=false,curK=null,cardGeo=null;
const TW=512,TH=716;   // 表面のテクスチャ（カードの縦横比 1:1.4）
function crInit(){if(CR||cDead)return;
 const cv=document.createElement('canvas');
 CR=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true});
 CR.setClearColor(0x000000,0);CR.outputColorSpace=THREE.SRGBColorSpace;
 if(!CR.getContext())throw new Error('WebGLが使えない');
 CS=new THREE.Scene();CC=new THREE.PerspectiveCamera(30,1/1.4,.05,50);
 const k=new THREE.DirectionalLight(0xffffff,2.2);k.position.set(1.5,2,3);CS.add(k);CS.add(new THREE.AmbientLight(0xffffff,.7));
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();cDead=true;if(curK)curK.fail(new Error('WebGL(カード)のコンテキストが失われた'))})}
/* 画像を先に読んでおく。list:[{key,src}] */
export function cardsPrep(list){if(cDead)return;try{crInit()}catch{cDead=true;return}
 for(const {key,src,canvas} of list){if(IMG.has(key))continue;if(canvas){IMG.set(key,{im:canvas,ok:true});continue}if(!src)continue;const im=new Image();const e={im,ok:false};IMG.set(key,e);
  im.onload=()=>{(im.decode?im.decode():Promise.resolve()).catch(()=>{}).then(()=>{e.ok=im.naturalWidth>0})};im.onerror=()=>{e.ok=false;e.bad=true};im.src=src}}
export const cardReady=k=>!cDead&&!!IMG.get(k)?.ok;
export function cardStop(){if(curK)curK.stop()}

/* 身分ごとの見た目。色だけでなく「豪華さの段階」で差をつける
 m:枠の金属色[明,中,暗]  holo:虹色の強さ  spk:きらめき  glare:光の帯  gloss:つや（低いほどつや消し）
 line:内側の線の色  rib:身分ラベルの[地の色2つ, 文字の色]  side:側面のつや  dark:全体を暗くする量  rust:錆びと傷  pat:彫りの模様 */
const RANK={
 '大富豪':{m:['#fff6c8','#f5c431','#a87500'],holo:1,spk:1,glare:1,gloss:1,line:'#fff2b0',rib:['#fff3b0','#d9a21b','#4a2f00'],side:90,dark:0,rust:0,pat:'sun'},
 '富豪':{m:['#ffffff','#d6dee9','#8792a2'],holo:.5,spk:.35,glare:.7,gloss:.8,line:'#ffffff',rib:['#ffffff','#b9c3d1','#27303c'],side:100,dark:0,rust:0,pat:'diag'},
 '平民':{m:['#d9a27c','#a3603a','#5b2e17'],holo:.18,spk:0,glare:.3,gloss:.35,line:'#e8b896',rib:['#9a5732','#6e3a1f','#ffe3cf'],side:30,dark:0,rust:0,pat:'brush'},
 '貧民':{m:['#8c9198','#5e636a','#2f3338'],holo:0,spk:0,glare:.1,gloss:.15,line:'#a3a8af',rib:['#4b4f56','#33363b','#e4e7eb'],side:12,dark:.05,rust:0,pat:'none'},
 '大貧民':{m:['#4b4e54','#2b2d31','#0e0f11'],holo:0,spk:0,glare:0,gloss:.05,line:'#3a2a22',rib:['#1c1d20','#111214','#c9cdd4'],side:4,dark:.22,rust:1,pat:'none'}};
function rr(g,x,y,w,h,r){g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h)}
/* 名前などを枠に収める：大きさを下げても入らなければ「…」で切る */
function fitText(g,s,maxW,size,min,weight){let z=size;for(;z>=min;z-=2){g.font=`${weight} ${z}px system-ui,"Hiragino Sans","Noto Sans JP",sans-serif`;if(g.measureText(s).width<=maxW)return s}
 g.font=`${weight} ${min}px system-ui,"Hiragino Sans","Noto Sans JP",sans-serif`;const a=[...s];while(a.length>1&&g.measureText(a.join('')+'…').width>maxW)a.pop();return a.join('')+'…'}
function metal(g,y0,y1,c){const m=g.createLinearGradient(0,y0,TW,y1);m.addColorStop(0,c[1]);m.addColorStop(.28,c[0]);m.addColorStop(.5,c[1]);m.addColorStop(.72,c[2]);m.addColorStop(.86,c[1]);m.addColorStop(1,c[0]);return m}
/* 表面：枠・身分・アイコン・名前。mask＝ホロをかける強さ（枠は強く、画像は弱く） */
function faceTex(s,im){const c=document.createElement('canvas');c.width=TW;c.height=TH;const g=c.getContext('2d');
 const mc=document.createElement('canvas');mc.width=TW/4;mc.height=TH/4;const q=mc.getContext('2d');
 const R=RANK[s.rank]||{m:['#ffffff',s.c1,s.c2],holo:.6,spk:.6,glare:.8,gloss:.8,line:'#ffffff',rib:['#000000','#000000','#ffffff'],side:60,dark:0,rust:0,pat:'diag',none:1},col=R.m;
 rr(g,0,0,TW,TH,40);g.fillStyle=metal(g,0,TH,col);g.fill();
 // 彫りの模様（身分ごと）
 g.save();rr(g,0,0,TW,TH,40);g.clip();g.strokeStyle=col[2];g.lineWidth=2;
 if(R.pat==='sun'){g.globalAlpha=.22;for(let i=0;i<72;i++){const a=i*Math.PI/36;g.beginPath();g.moveTo(TW/2,TH/2);g.lineTo(TW/2+Math.cos(a)*TH,TH/2+Math.sin(a)*TH);g.stroke()}}
 else if(R.pat==='diag'){g.globalAlpha=.16;for(let i=-TH;i<TW+TH;i+=18){g.beginPath();g.moveTo(i,0);g.lineTo(i+TH*.6,TH);g.stroke()}}
 else if(R.pat==='brush'){g.globalAlpha=.12;for(let y=0;y<TH;y+=3){g.lineWidth=1+Math.random();g.beginPath();g.moveTo(0,y);g.lineTo(TW,y+Math.random()*2);g.stroke()}}
 else{g.globalAlpha=.08;for(let i=0;i<1400;i++){g.fillStyle=Math.random()<.5?'#000':'#fff';g.fillRect(Math.random()*TW,Math.random()*TH,2,2)}}
 g.restore();
 // 内側の線（大富豪〜貧民は身分の色、身分なしはルールの色。大貧民は金の線を使わない）
 g.lineWidth=10;g.strokeStyle=R.none?s.gl:col[2];rr(g,22,22,TW-44,TH-44,28);g.stroke();
 g.lineWidth=3;g.strokeStyle=R.none?'#ffffffcc':R.line;rr(g,33,33,TW-66,TH-66,22);g.stroke();
 // 上：身分ラベル（身分の金属色）
 const top=46,ih=TW-96,iy=124;
 if(s.rank){const rg=g.createLinearGradient(0,top-6,0,top+66);rg.addColorStop(0,R.rib[0]);rg.addColorStop(1,R.rib[1]);g.fillStyle=rg;rr(g,64,top-6,TW-128,72,36);g.fill();
  g.lineWidth=3;g.strokeStyle=col[2];g.stroke();g.fillStyle=R.rib[2];g.textAlign='center';g.textBaseline='middle';
  const t=fitText(g,s.rank,TW-170,56,44,900);g.fillText(t,TW/2,top+31)}
 // アイコン（正方形の窓。中央を切り出して全面に）
 g.save();rr(g,48,iy,ih,ih,22);g.clip();const sw=im.naturalWidth||im.width,sh=im.naturalHeight||im.height,sz=Math.min(sw,sh);
 g.drawImage(im,(sw-sz)/2,(sh-sz)/2,sz,sz,48,iy,ih,ih);const sh2=g.createLinearGradient(0,iy,0,iy+ih);sh2.addColorStop(0,'#ffffff18');sh2.addColorStop(.5,'#ffffff00');sh2.addColorStop(1,'#00000030');g.fillStyle=sh2;g.fillRect(48,iy,ih,ih);g.restore();
 g.lineWidth=6;g.strokeStyle=col[2];rr(g,48,iy,ih,ih,22);g.stroke();g.lineWidth=2;g.strokeStyle=R.none?'#ffffffb0':R.line;rr(g,52,iy+4,ih-8,ih-8,19);g.stroke();
 // 下：名前（スマホでも読める大きさ。入らなければ「…」）
 const ny=iy+ih+22,nh=TH-ny-46;g.fillStyle='#000000b8';rr(g,48,ny,TW-96,nh,20);g.fill();g.lineWidth=3;g.strokeStyle=R.none?s.gl:R.line;rr(g,48,ny,TW-96,nh,20);g.stroke();
 g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';const nm=fitText(g,s.name||'',TW-120,66,50,900);
 // 大貧民：錆びと傷、全体を暗く（名前は読めるように最後に描く）
 if(R.rust){g.save();g.beginPath();g.rect(0,0,TW,TH);g.rect(48,iy,ih,ih);g.rect(48,ny,TW-96,nh);g.clip('evenodd');
  for(let i=0;i<26;i++){const x=Math.random()*TW,y=Math.random()*TH,r=10+Math.random()*46,rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,'#7a3d1acc');rg.addColorStop(.6,'#5a2c1255');rg.addColorStop(1,'#5a2c1200');g.fillStyle=rg;g.fillRect(x-r,y-r,r*2,r*2)}
  g.strokeStyle='#c9ccd2';for(let i=0;i<40;i++){g.globalAlpha=.12+Math.random()*.2;g.lineWidth=.8+Math.random()*1.4;const x=Math.random()*TW,y=Math.random()*TH,l=20+Math.random()*90,a=Math.random()*Math.PI;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  g.restore()}
 if(R.dark){g.save();rr(g,0,0,TW,TH,40);g.clip();g.fillStyle=`rgba(0,0,0,${R.dark})`;g.fillRect(0,0,TW,TH);g.restore()}
 g.fillStyle=R.rust?'#d9dbe0':'#ffffff';g.fillText(nm,TW/2,ny+nh/2+2);
 // ホロのかかり方（枠＝1、身分ラベル＝0.5、画像・名前は弱く）
 q.fillStyle='#fff';q.fillRect(0,0,mc.width,mc.height);q.fillStyle='#808080';q.fillRect(64/4,(top-6)/4,(TW-128)/4,72/4);q.fillStyle='#262626';q.fillRect(48/4,iy/4,ih/4,ih/4);q.fillStyle='#1a1a1a';q.fillRect(48/4,ny/4,(TW-96)/4,nh/4);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const m=new THREE.CanvasTexture(mc);return[t,m,R]}
function backTex(s){const c=document.createElement('canvas');c.width=TW/2;c.height=TH/2;const g=c.getContext('2d'),w=c.width,h=c.height;
 const bg=g.createRadialGradient(w/2,h/2,10,w/2,h/2,h*.7);bg.addColorStop(0,s.c1);bg.addColorStop(1,s.c2);rr(g,0,0,w,h,20);g.fillStyle=bg;g.fill();
 g.strokeStyle='#ffffff55';g.lineWidth=2;for(let i=0;i<6;i++){g.beginPath();g.arc(w/2,h/2,24+i*20,0,Math.PI*2);g.stroke()}
 g.lineWidth=5;g.strokeStyle=s.gl;rr(g,10,10,w-20,h-20,14);g.stroke();g.fillStyle='#ffffff';g.font='bold 110px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s.glyph||'★',w/2,h/2+4);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
/* ホロ加工：見る角度とカードの向きで虹色が流れる＋光の帯＋細かいきらめき */
function holoMat(map,mask,amt,R){return new THREE.ShaderMaterial({uniforms:{map:{value:map},mask:{value:mask},amt:{value:amt},spk:{value:R.spk},gla:{value:R.glare},gloss:{value:R.gloss},glare:{value:-1},tm:{value:0}},
 vertexShader:`varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform sampler2D map,mask;uniform float amt,spk,gla,gloss,glare,tm;varying vec2 vUv;varying vec3 vN;varying vec3 vV;
 vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){vec3 base=texture2D(map,vUv).rgb;float mk=texture2D(mask,vUv).r;vec3 n=normalize(vN);float fr=1.-max(dot(n,vV),0.);
  float h=vUv.x*.9+vUv.y*.7+n.x*1.8+n.y*1.4+tm*.08;vec3 rb=hue(fract(h));
  vec2 cell=floor(vUv*vec2(70.,98.));float sp=step(.965,hash(cell))*pow(.5+.5*sin(tm*9.+hash(cell+3.)*30.+n.x*25.),6.);
  float gd=vUv.x+vUv.y*.6-glare;float gl=exp(-gd*gd*90.)*.9;
  vec3 c=base*(1.-.1*gloss+.18*gloss*n.z)+rb*amt*(.18+.55*fr)*mk+vec3(sp)*spk*mk*.9+vec3(1.,.97,.9)*gl*gla*(.35+.65*mk);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`})}
/* カードの形（角の丸い厚みのある板）。表・裏は別の面にして、それぞれに絵を貼る */
function geos(){if(cardGeo)return cardGeo;const w=1,h=1.4,r=.07,d=.04,sh=new THREE.Shape();sh.moveTo(-w/2+r,-h/2);sh.lineTo(w/2-r,-h/2);sh.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);sh.lineTo(w/2,h/2-r);sh.quadraticCurveTo(w/2,h/2,w/2-r,h/2);sh.lineTo(-w/2+r,h/2);sh.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);sh.lineTo(-w/2,-h/2+r);sh.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
 const side=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false,curveSegments:6});side.translate(0,0,-d/2);
 const face=new THREE.ShapeGeometry(sh,6),p=face.attributes.position,uv=face.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+w/2)/w,(p.getY(i)+h/2)/h);
 const front=face.clone();front.translate(0,0,d/2+.001);const back=face.clone();back.rotateY(Math.PI);back.translate(0,0,-d/2-.001);
 return cardGeo={side,front,back}}

/* slots:[{canvas,key,name,rank,c1,c2,gl,glyph,holo}]  cut:{mode,…}  dur秒で終わる。最後の hold 秒は正面で止める */
export function cardPlay(slots,{dur,t0,cut,onError}){
 if(cDead||!CR)throw new Error('カード描画なし');
 slots=slots.filter(s=>IMG.get(s.key)?.ok);if(!slots.length)throw new Error('画像が未読み込み');
 if(curK)curK.stop();
 const G=geos(),trash=[],cu=cut||{};
 const items=slots.map((s,i)=>{const [ft,mk,R]=faceTex(s,IMG.get(s.key).im),bt=backTex(s);
  const fm=holoMat(ft,mk,R.holo*(R.none?(s.holo||1):1)*(R.holo>=1?(s.holo||1):1),R),bm=new THREE.MeshBasicMaterial({map:bt}),sm=new THREE.MeshPhongMaterial({color:new THREE.Color(R.m[1]),shininess:R.side,specular:R.side>50?0xffffff:0x333333});
  trash.push(ft,mk,bt,fm,bm,sm);const g=new THREE.Group();g.add(new THREE.Mesh(G.side,sm),new THREE.Mesh(G.front,fm),new THREE.Mesh(G.back,bm));
  s.g=s.canvas.getContext('2d');return{s,g,fm,dir:i%2?-1:1}});
 /* 時間の配分：カットインの帯は全体の84%の時点で画面外へ出ていくので、その前に hold 秒（最低0.35秒）正面で止まる時間を取る。
    足りないぶんは飛び込み・回転を短くする */
 const hold=Math.max(.35,cu.hold||0),vis=dur*.84,M=Math.max(.22,vis-hold);
 const ph=cu.phase||[.35,.72];   // 動きの中の区切り（飛び込み終わり, 回転終わり）
 const dist=(1.4/.9)/2/Math.tan(THREE.MathUtils.degToRad(15));
 let raf=0,stopped=false;
 const h={stop,fail};curK=h;
 function stop(){if(stopped)return;stopped=true;cancelAnimationFrame(raf);if(curK===h)curK=null;for(const o of trash){try{o.dispose()}catch{}}}
 function fail(e){if(stopped)return;stop();onError&&onError(e)}
 function frame(now){if(stopped)return;const t=(now-t0)/1000,k=Math.min(1,t/M);
  try{for(const it of items){const {s,g,fm,dir}=it,cv=s.canvas;if(!cv.isConnected)continue;const w=cv.width,hh=cv.height;
    if(CR.domElement.width!==w||CR.domElement.height!==hh)CR.setSize(w,hh,false);
    const a=Math.min(1,k/ph[0]),b=seg(k,ph[0],ph[1]),c=seg(k,ph[1],1);let rx=0,ry=0,rz=0,x=0,y=0,z=0,cd=dist,fov=30;
    if(cu.mode==='pull'){ // 画像に寄った状態から引いて全体を見せる
     const e=ease.io(k);cd=dist*cl(.42,1,e);y=cl(-.12,0,e);ry=dir*cl(.35,0,ease.o(k))+dir*Math.sin(c*Math.PI)*.12;rx=cl(-.25,0,e);rz=cl(dir*.08,0,e)}
    else{ // 裏向きで飛び込み → 一気に表へ返る → 傾けて光を流し、正面で止まる
     const e=ease.o(a);x=dir*cl(1.6,0,e);z=cl(-3,0,e);rz=dir*cl(-.5,0,e);ry=dir*Math.PI*(1-ease.snap(b))+dir*Math.sin(c*Math.PI)*.32;rx=-Math.sin(c*Math.PI)*.18}
    g.position.set(x,y,z);g.rotation.set(rx,ry,rz);
    fm.uniforms.tm.value=t;fm.uniforms.glare.value=cl(-.6,2.2,ease.io(seg(k,cu.mode==='pull'?.25:ph[1]-.1,1)));
    CC.fov=fov;CC.aspect=w/hh;CC.position.set(0,0,cd);CC.lookAt(0,y*.5,0);CC.updateProjectionMatrix();
    CS.add(g);CR.render(CS,CC);CS.remove(g);s.g.clearRect(0,0,w,hh);s.g.drawImage(CR.domElement,0,0)}}
  catch(err){fail(err);return}
  if(t>=dur){stop();return}
  raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame);return h}
