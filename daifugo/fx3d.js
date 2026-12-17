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
