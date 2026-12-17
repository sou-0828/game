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
const BLOOM=1.15,TH0={'革命':.85};const TH1=.96;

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
 (window.requestIdleCallback||setTimeout)(warm,{timeout:3000});
}
/* 演出の最初のフレームで引っかからないよう、使うシェーダーを手のあいた時に先に作っておく（作った部品は捨てずに持っておく＝シェーダーが残る） */
const WARM=[];
function warm(){if(lost||!R)return;try{const sc=new THREE.Scene(),bt=backTex2(),dot=dotTexture(),bl=BLANK();WARM.push(bt,dot,bl);
 sc.add(makeCard({r:'3',s:'♠'},bt,WARM),glow(new THREE.Color(1,1,1),1,WARM,dot));const A=makePoints(4,'#fff',.1,WARM),B=makePoints(4,'#fff',.1,WARM,{normal:1});sc.add(A.p,B.p);
 const fk=[bl,bl,RANK['大富豪']],hm=holo2(fk,fk,bl);WARM.push(hm);sc.add(new THREE.Mesh(geos().front,hm),bolt(new THREE.Color(1,1,1),WARM));
 const ct=circleTexture();WARM.push(ct);mkCircle(sc,WARM,ct,1,new THREE.Color(1,1,1));
 R.setRenderTarget(composer.readBuffer);R.compile(sc,cam);R.setRenderTarget(null);
 /* 描画の土台（ブルームの作業用の画面など）も1回だけ空回しして用意しておく（キャンバスは非表示のまま） */
 const keep=rpass.scene;rpass.scene=sc;composer.render(.016);rpass.scene=keep}catch(e){console.warn('3D準備',e)}}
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
function makePoints(n,col,size,trash,o={}){const geo=new THREE.BufferGeometry(),pos=new Float32Array(n*3);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const tex=dotTexture(),mat=new THREE.PointsMaterial({size,map:tex,transparent:true,depthWrite:false,blending:o.normal?THREE.NormalBlending:THREE.AdditiveBlending,color:new THREE.Color(col).multiplyScalar(o.mul??1.6),sizeAttenuation:true});
 trash.push(geo,mat,tex);const p=new THREE.Points(geo,mat);p.frustumCulled=false;return{p,pos,vel:new Float32Array(n*3),life:new Float32Array(n),n}}

/* ======== 第2段階の共通部品 ======== */
const hsT=(t,a,b)=>t<a?t:t<b?a:t-(b-a);   // ヒットストップ中は止まって見える「見かけの時間」
const TN=2*Math.tan(THREE.MathUtils.degToRad(20));
/* 幅wid・高さhgtのものが画面に収まるカメラ距離（縦長のスマホでも横長のPCでも） */
const fitD=(wid,hgt)=>Math.max(5.2,(wid+.9)/cam.aspect/TN,(hgt+.9)/TN);
/* タイトル（画面の上から3割あたり）とかぶらないよう、内容の上端が画面の上から43%に来る視点の高さと、
   内容が下で切れないカメラ距離を返す。top/bot：内容の上端・下端（ワールド座標）、z0：内容の奥行き位置 */
function under(top,bot,D,z0=0){const d=Math.max(D-z0,(top-bot+.2)/(.52*TN));return[top-.025*TN*d,d+z0]}
function cvTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
/* トランプの裏面 */
function backTex2(){return cvTex(256,358,(g,w,h)=>{rr(g,3,3,w-6,h-6,22);const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#2a3c86');gr.addColorStop(1,'#0c1440');g.fillStyle=gr;g.fill();
 g.save();g.clip();g.strokeStyle='#ffffff22';g.lineWidth=2;for(let i=-h;i<w+h;i+=18){g.beginPath();g.moveTo(i,0);g.lineTo(i+h,h);g.stroke();g.beginPath();g.moveTo(i+h,0);g.lineTo(i,h);g.stroke()}g.restore();
 g.lineWidth=6;g.strokeStyle='#c9a227';rr(g,14,14,w-28,h-28,14);g.stroke();g.fillStyle='#e8c95a';g.font='bold 96px serif';g.textAlign='center';g.textBaseline='middle';g.fillText('♛',w/2,h/2+4)})}
/* トランプの面のシェーダー：dis で端から砂になって崩れる（欠け目が砂色に光る）。br は明るさ（白飛びしないよう 0.8 前後） */
const PC_VS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
function pcMat(map,trash){const m=new THREE.ShaderMaterial({uniforms:{map:{value:map},op:{value:1},dis:{value:0},br:{value:.8},ec:{value:new THREE.Color(1.3,.85,.3)},add:{value:new THREE.Color(0,0,0)}},transparent:true,vertexShader:PC_VS,
 fragmentShader:`uniform sampler2D map;uniform float op,dis,br;uniform vec3 ec,add;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
 void main(){vec4 t=texture2D(map,vUv);float n=vn(vUv*vec2(7.,10.))*.6+vn(vUv*vec2(29.,40.))*.4;
  if(n<dis)discard;float e=dis>0.?1.-smoothstep(0.,.07,n-dis):0.;
  gl_FragColor=vec4(mix(t.rgb*br+add,ec*.8,e),t.a*op);
  #include <colorspace_fragment>
 }`});trash.push(m);return m}
/* 厚みのあるトランプ（表・裏・側面）。cd=null なら両面とも裏 */
function makeCard(cd,bt,trash){const G=geos(),tex=cd?cardTexture(cd):bt;if(cd)trash.push(tex);
 const fm=pcMat(tex,trash),bm=pcMat(bt,trash),sm=new THREE.MeshBasicMaterial({color:0x8d8676,transparent:true});trash.push(sm);
 const g=new THREE.Group();g.add(new THREE.Mesh(G.side,sm),new THREE.Mesh(G.front,fm),new THREE.Mesh(G.back,bm));g.userData={fm,bm,sm};return g}
function cOp(g,o){const u=g.userData;u.fm.uniforms.op.value=o;u.bm.uniforms.op.value=o;u.sm.opacity=o*(1-Math.min(1,u.fm.uniforms.dis.value*2));g.visible=o>.004}
function cBr(g,b){g.userData.fm.uniforms.br.value=b;g.userData.bm.uniforms.br.value=b*.9}
function cDis(g,d){g.userData.fm.uniforms.dis.value=d;g.userData.bm.uniforms.dis.value=d}
function glow(col,s,trash,dot){const m=new THREE.SpriteMaterial({map:dot,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});trash.push(m);const sp=new THREE.Sprite(m);sp.scale.set(s,s,1);return sp}
function mkCircle(sc,trash,ct,r,col,y=-1.15){const mat=new THREE.MeshBasicMaterial({map:ct,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:col,opacity:0});const g=new THREE.PlaneGeometry(r,r);trash.push(mat,g);const m=new THREE.Mesh(g,mat);m.rotation.x=-Math.PI/2;m.position.y=y;sc.add(m);return m}
function mkRing(sc,trash,rg,col,flat,y=-1.15){const mat=new THREE.MeshBasicMaterial({color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,opacity:0});trash.push(mat);const m=new THREE.Mesh(rg,mat);if(flat){m.rotation.x=-Math.PI/2;m.position.y=y}sc.add(m);return m}
/* 衝撃波を広げる（k:0→1） */
function wave(m,k,s0,s1,a){m.scale.setScalar(s0+ease.o(k)*(s1-s0));m.material.opacity=k>0&&k<1?(1-k)*a:0}
/* 粒子A：殻の上から中心へ集まり（g0〜g1秒）、HE で外へ弾ける。粒子B：下から舞い上がる火の粉 */
function burstPts(n,col,size,trash,o={}){const A=makePoints(n,col,size,trash,o),A0=new Float32Array(n*3),AR=new Float32Array(n),AS=new Float32Array(n);
 for(let i=0;i<n;i++){const th=Math.random()*Math.PI*2,ph=Math.acos(Math.random()*2-1);A0.set([Math.sin(ph)*Math.cos(th),Math.cos(ph)*.6,Math.sin(ph)*Math.sin(th)],i*3);AS[i]=3.5+Math.random()*2.5;AR[i]=1.3+Math.random()*1.4}
 let done=false;const c=o.c||[0,0,0],sp=o.sp||1;
 A.update=(tv,t,dv,HE,g0,g1,fade=1.3)=>{
  /* 弾ける：中心の1点に集めると白い塊になるので、集まった殻の位置からそのまま外へ飛ばす */
  if(t>=HE&&!done){done=true;for(let i=0;i<n;i++){const j=i*3,x=A.pos[j]-c[0],y=A.pos[j+1]-c[1],z=A.pos[j+2]-c[2],l=Math.hypot(x,y,z)||1,v=(2+Math.random()*5)*sp;A.vel.set([x/l*v,y/l*v*.8+.5,z/l*v],j)}}
  if(!done){const g=ease.io(seg(tv,g0,g1));for(let i=0;i<n;i++){const r=AS[i]+(AR[i]-AS[i])*g,a=tv*(1.2+g*2)*(i%2?1:-1)*.3*(o.rev?-1:1),j=i*3,x=A0[j],z=A0[j+2],ca=Math.cos(a),sa=Math.sin(a);A.pos[j]=c[0]+(x*ca-z*sa)*r;A.pos[j+1]=c[1]+A0[j+1]*r;A.pos[j+2]=c[2]+(x*sa+z*ca)*r}A.p.material.opacity=seg(tv,g0-.1,g0+.4)*.8}
  else{const f=Math.pow(.9,dv*60);for(let i=0;i<n;i++){const j=i*3;A.vel[j]*=f;A.vel[j+1]=A.vel[j+1]*f-1.2*dv;A.vel[j+2]*=f;A.pos[j]+=A.vel[j]*dv;A.pos[j+1]+=A.vel[j+1]*dv;A.pos[j+2]+=A.vel[j+2]*dv}A.p.material.opacity=1-seg(t,HE+.4,HE+fade)}
  A.p.geometry.attributes.position.needsUpdate=true};return A}
function risePts(n,col,size,trash,o={}){const B=makePoints(n,col,size,trash,o),wx=o.w||7,y0=o.y0??-1.2,top=o.top??3.2;
 for(let i=0;i<n;i++){B.pos.set([(Math.random()-.5)*wx,y0-Math.random()*2,(Math.random()-.5)*4],i*3);B.vel.set([(Math.random()-.5)*.3,(.6+Math.random()*1.2)*(o.down?-1:1),(Math.random()-.5)*.3],i*3)}
 B.update=(on,tv,dv)=>{B.p.material.opacity=on;if(on>0)for(let i=0;i<n;i++){const j=i*3;B.pos[j]+=(B.vel[j]+Math.sin(tv*2+i)*.25)*dv;B.pos[j+1]+=B.vel[j+1]*dv;B.pos[j+2]+=B.vel[j+2]*dv;
  if(!o.down&&B.pos[j+1]>top){B.pos[j+1]=y0-.1;B.pos[j]=(Math.random()-.5)*wx}if(o.down&&B.pos[j+1]<y0-4){B.pos[j+1]=top;B.pos[j]=(Math.random()-.5)*wx}}
  B.p.geometry.attributes.position.needsUpdate=true};return B}
/* 破片：カードの絵（mat）をそのまま三角形に割る。nx×ny のゆがんだ格子 → 1マス2片 */
function shardsOf(mat,nx,ny,trash,w=1,h=1.4){const P=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const ed=i===0||j===0||i===nx||j===ny;P.push([(i/nx-.5)*w+(ed?0:(Math.random()-.5)*w/nx*.6),(j/ny-.5)*h+(ed?0:(Math.random()-.5)*h/ny*.6)])}
 const grp=new THREE.Group(),out=[],id=(i,j)=>j*(nx+1)+i;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=P[id(i,j)],b=P[id(i+1,j)],c=P[id(i+1,j+1)],d=P[id(i,j+1)];const tris=(i+j)%2?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]];
  for(const tr of tris){const cx=(tr[0][0]+tr[1][0]+tr[2][0])/3,cy=(tr[0][1]+tr[1][1]+tr[2][1])/3,geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(tr.flatMap(p=>[p[0]-cx,p[1]-cy,0]),3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(tr.flatMap(p=>[p[0]/w+.5,p[1]/h+.5]),2));trash.push(geo);
   const m=new THREE.Mesh(geo,mat);m.position.set(cx,cy,0);const r=Math.hypot(cx,cy)||.1;m.userData={v:new THREE.Vector3(cx/r*(1+Math.random()*1.6),cy/r*(1+Math.random()*1.6)+.6,(Math.random()-.2)*2),w:new THREE.Vector3((Math.random()-.5)*12,(Math.random()-.5)*12,(Math.random()-.5)*8)};grp.add(m);out.push(m)}}
 grp.visible=false;grp.userData.list=out;
 grp.userData.step=(dv,gv=3.2,drag=.985)=>{const f=Math.pow(drag,dv*60);for(const m of out){const u=m.userData;u.v.multiplyScalar(f);u.v.y-=gv*dv;m.position.addScaledVector(u.v,dv);m.rotation.x+=u.w.x*dv;m.rotation.y+=u.w.y*dv;m.rotation.z+=u.w.z*dv}};
 return grp}
/* プレイヤーの3Dカード（カットインと同じ見た目）を本編の場面に置く。
   rank→rank2 へ「塗りかわる」（wd=1:下から上へ / -1:上から下へ）、fr：枠の見え方（0で枠が消えアイコンだけ）、cp：ひびの広がり */
function holo2(A,B,crk){const RA=A[2],RB=B[2],amt=R=>R.holo*(R.none?1:1);
 return new THREE.ShaderMaterial({transparent:true,uniforms:{map:{value:A[0]},mask:{value:A[1]},map2:{value:B[0]},mask2:{value:B[1]},crk:{value:crk},
  pa:{value:new THREE.Vector4(amt(RA),RA.spk,RA.glare,RA.gloss)},pb:{value:new THREE.Vector4(amt(RB),RB.spk,RB.glare,RB.gloss)},glare:{value:-1},tm:{value:0},mx:{value:0},wd:{value:1},fr:{value:1},cp:{value:0},op:{value:1},br:{value:1},
  ec:{value:new THREE.Color(1.6,1.15,.35)},fc:{value:new THREE.Color(1.2,.45,.15)},win:{value:new THREE.Vector4(48/TW,1-(124+TW-96)/TH,1-48/TW,1-124/TH)}},
 vertexShader:`varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform sampler2D map,mask,map2,mask2,crk;uniform vec4 pa,pb,win;uniform float glare,tm,mx,wd,fr,cp,op,br;uniform vec3 ec,fc;varying vec2 vUv;varying vec3 vN;varying vec3 vV;
 vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 vec3 shade(vec3 base,float mk,vec4 P,vec3 n,float fr0){float h=vUv.x*.9+vUv.y*.7+n.x*1.8+n.y*1.4+tm*.08;vec3 rb=hue(fract(h));
  vec2 cell=floor(vUv*vec2(70.,98.));float sp=step(.965,hash(cell))*pow(.5+.5*sin(tm*9.+hash(cell+3.)*30.+n.x*25.),6.);
  float gd=vUv.x+vUv.y*.6-glare;float gl=exp(-gd*gd*90.)*.9;
  return base*(1.-.1*P.w+.18*P.w*n.z)+rb*P.x*(.18+.55*fr0)*mk+vec3(sp)*P.y*mk*.9+vec3(1.,.97,.9)*gl*P.z*(.35+.65*mk);}
 void main(){vec3 n=normalize(vN);float fr0=1.-max(dot(n,vV),0.);
  bool inw=vUv.x>win.x&&vUv.x<win.z&&vUv.y>win.y&&vUv.y<win.w;
  float fy=fr*1.12-.06;float fv=inw?1.:1.-smoothstep(fy-.015,fy+.015,vUv.y);if(fv<.5)discard;
  float y=wd>0.?vUv.y:1.-vUv.y,m=mx*1.12-.06,f=1.-smoothstep(m-.025,m+.025,y);
  vec3 c=shade(texture2D(map,vUv).rgb,texture2D(mask,vUv).r,pa,n,fr0);
  if(f>0.)c=mix(c,shade(texture2D(map2,vUv).rgb,texture2D(mask2,vUv).r,pb,n,fr0),f);
  c+=ec*exp(-pow((y-m)/.022,2.))*step(.001,mx)*step(mx,.999)*1.4;
  if(!inw)c+=fc*exp(-pow((vUv.y-fy)/.02,2.))*step(.001,fr)*step(fr,.999)*1.2;
  vec4 k=texture2D(crk,vUv);float kk=step(.5,k.a)*step(k.r,cp);c=mix(c,vec3(.12,.06,.02),kk*.92);
  gl_FragColor=vec4(c*br,op);
  #include <colorspace_fragment>
 }`})}
const BLANK=()=>{const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;return t};
/* ひびの模様：R＝ひびが届く時刻（0〜1）。アイコンの窓の中には入れない（枠だけ割れる） */
function crackTex(){const w=256,h=358,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.lineCap='round';g.lineJoin='round';
 const go=(x,y,a,t,dep)=>{let n=8+Math.random()*10|0;for(let i=0;i<n;i++){const l=7+Math.random()*9,x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l,v=Math.min(250,t*255|0);g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=dep?1.8:3;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
  x=x2;y=y2;t+=.045;a+=(Math.random()-.5)*.9;if(dep<2&&Math.random()<.2)go(x,y,a+(Math.random()<.5?1:-1)*(.6+Math.random()*.6),t,dep+1)}};
 [[.5,.03,.25],[.03,.25,.12],[.97,.45,.3],[.1,.9,.42],[.88,.95,.2],[.5,.98,.5],[.02,.6,.55],[.98,.15,.6]].forEach(([u,v,t0],i)=>{const x=u*w,y=v*h,a=Math.atan2(h/2-y,w/2-x)+(Math.random()-.5)*1.2;go(x,y,a,t0,0);go(x,y,a+(i%2?1.3:-1.3),t0+.05,1)});
 g.clearRect(48/TW*w,124/TH*h,(TW-96)/TW*w,(TW-96)/TH*h);
 const t=new THREE.CanvasTexture(c);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;return t}
/* s:{key,name,rank,c1,c2,gl,glyph}  rank2 を渡すと塗りかわり用の2枚目を作る */
function playerCard(s,trash,o={}){const im=IMG.get(s.key).im,A=faceTex({...s,rank:o.r1??s.rank},im),B=o.r2!=null?faceTex({...s,rank:o.r2},im):A,crk=o.crack?crackTex():BLANK();
 trash.push(A[0],A[1],crk);if(B!==A)trash.push(B[0],B[1]);
 const G=geos(),fm=holo2(A,B,crk),bt=backTex(s),bm=new THREE.MeshBasicMaterial({map:bt,transparent:true}),sm=new THREE.MeshBasicMaterial({color:new THREE.Color(A[2].m[1]),transparent:true});trash.push(fm,bt,bm,sm);
 const g=new THREE.Group(),side=new THREE.Mesh(G.side,sm);g.add(side,new THREE.Mesh(G.front,fm),new THREE.Mesh(G.back,bm));g.userData={fm,bm,sm,side,A,B};return g}
function pOp(g,o){const u=g.userData;u.fm.uniforms.op.value=o;u.bm.opacity=o;u.sm.opacity=o;g.visible=o>.004}
/* 枠だけの絵（アイコンの窓をくり抜いた表面）。破片に使う */
function frameOnly(A,trash){const src=A[0].image,c=document.createElement('canvas');c.width=src.width;c.height=src.height;const g=c.getContext('2d');g.drawImage(src,0,0);g.clearRect(48,124,TW-96,TW-96);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;trash.push(t);return t}
/* 稲妻：ぎざぎざの線（作り直して明滅させる） */
function bolt(col,trash){const n=14,geo=new THREE.BufferGeometry(),pos=new Float32Array(n*3);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));const mat=new THREE.LineBasicMaterial({color:col,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});trash.push(geo,mat);
 const l=new THREE.Line(geo,mat);l.frustumCulled=false;l.userData.set=(a,b,j=.25)=>{for(let i=0;i<n;i++){const k=i/(n-1),o=i&&i<n-1?(Math.random()-.5)*j*2:0;pos[i*3]=a.x+(b.x-a.x)*k+o;pos[i*3+1]=a.y+(b.y-a.y)*k;pos[i*3+2]=a.z+(b.z-a.z)*k+o*.3}geo.attributes.position.needsUpdate=true};return l}
/* 光の柱・光の帯：横方向に柔らかく消えるグラデーション（加算） */
function beamTex(){const c=document.createElement('canvas');c.width=64;c.height=8;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,64,0);gr.addColorStop(0,'#fff0');gr.addColorStop(.5,'#ffff');gr.addColorStop(1,'#fff0');g.fillStyle=gr;g.fillRect(0,0,64,8);return new THREE.CanvasTexture(c)}
function trailTex(){const c=document.createElement('canvas');c.width=128;c.height=16;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,128,0);gr.addColorStop(0,'#fff0');gr.addColorStop(1,'#ffff');g.fillStyle=gr;g.fillRect(0,0,128,16);
 const v=g.createLinearGradient(0,0,0,16);v.addColorStop(0,'#000');v.addColorStop(.5,'#0000');v.addColorStop(1,'#000');g.globalCompositeOperation='destination-out';g.fillStyle=v;g.fillRect(0,0,128,16);return new THREE.CanvasTexture(c)}
function addMesh(sc,geo,tex,col,trash,o={}){const mat=new THREE.MeshBasicMaterial({map:tex,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,opacity:0});trash.push(geo,mat);const m=new THREE.Mesh(geo,mat);sc.add(m);return m}
/* 線分 a→b に帯を合わせ、カメラの方を向ける */
const _x=new THREE.Vector3(),_y=new THREE.Vector3(),_z=new THREE.Vector3(),_m=new THREE.Matrix4();
function stretch(m,a,b,w){_x.subVectors(b,a);const L=_x.length()||1e-4;_x.multiplyScalar(1/L);_z.subVectors(cam.position,a).normalize();_y.crossVectors(_z,_x).normalize();_z.crossVectors(_x,_y);
 _m.makeBasis(_x,_y,_z);m.quaternion.setFromRotationMatrix(_m);m.position.addVectors(a,b).multiplyScalar(.5);m.scale.set(L,w,1)}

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
  const w1=mkR(new THREE.Color(3,.3,.5),true),w2=mkR(new THREE.Color(1.3,.55,.65),false);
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
   const wk2=seg(t,HE+.05,HE+.55);w2.scale.setScalar(.2+ease.o(wk2)*5);w2.material.opacity=t>=HE+.05?(1-wk2)*.4:0;w2.lookAt(cam.position);
   /* 粒子A：0.8〜1.7秒で中心へ集まり、発動で外へ弾ける */
   if(t>=HE&&!burstDone){burstDone=true;for(let i=0;i<A.n;i++){const th=Math.random()*Math.PI*2,ph=Math.acos(Math.random()*2-1),v=3+Math.random()*7;A.pos.set([0,0,0],i*3);A.vel.set([Math.sin(ph)*Math.cos(th)*v,Math.cos(ph)*v*.7,Math.sin(ph)*Math.sin(th)*v],i*3);A.life[i]=0}}
   if(!burstDone){const g=ease.io(seg(tv,.7,1.7));for(let i=0;i<A.n;i++){const r=A.life[i]+(AR[i]-A.life[i])*g,a=tv*(1.2+g*2)*(i%2?1:-1)*.3,j=i*3,x=A0[j],z=A0[j+2],ca=Math.cos(a),sa=Math.sin(a);A.pos[j]=(x*ca-z*sa)*r;A.pos[j+1]=A0[j+1]*r;A.pos[j+2]=(x*sa+z*ca)*r}A.p.material.opacity=seg(tv,.6,1.1)*.8}
   else{const f=Math.pow(.9,dv*60);for(let i=0;i<A.n;i++){const j=i*3;A.vel[j]*=f;A.vel[j+1]=A.vel[j+1]*f-1.2*dv;A.vel[j+2]*=f;A.pos[j]+=A.vel[j]*dv;A.pos[j+1]+=A.vel[j+1]*dv;A.pos[j+2]+=A.vel[j+2]*dv}A.p.material.opacity=1-seg(t,HE+.4,HE+1.3)}
   A.p.geometry.attributes.position.needsUpdate=true;
   /* 粒子B：余韻の火の粉。下から舞い上がる */
   const bOn=seg(t,HE+.1,HE+.6)*(1-seg(tv,3.3,3.95));B.p.material.opacity=bOn;
   if(bOn>0)for(let i=0;i<B.n;i++){const j=i*3;B.pos[j]+=(B.vel[j]+Math.sin(tv*2+i)*.25)*dv;B.pos[j+1]+=B.vel[j+1]*dv;B.pos[j+2]+=B.vel[j+2]*dv;if(B.pos[j+1]>3.2){B.pos[j+1]=-1.3;B.pos[j]=(Math.random()-.5)*7}}
   B.p.geometry.attributes.position.needsUpdate=true;
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(1+fl*.25);
   prev=t};
 },

 /* 革命返し：さかさまの4枚 → 金の魔法陣が逆回転 → ヒットストップ → 4枚が逆回転して元の向きへ戻る（約3.7秒） */
 '革命返し'(ctx,trash){
  const sc=new THREE.Scene(),cards=ctx.cards.slice(0,8),n=cards.length,sp=.66,wid=sp*(n-1)+1,fit=fitD(wid,1.6);
  const bt=backTex2(),dot=dotTexture(),ct=circleTexture(),rg=new THREE.RingGeometry(.92,1,96);trash.push(bt,dot,ct,rg);
  const GD=new THREE.Color(.95,.62,.16);
  const cs=cards.map((cd,i)=>{const g=makeCard(cd,bt,trash),o=i-(n-1)/2;g.userData.x=o*sp;g.userData.fan=-o*.07;g.userData.d=i*.05;g.userData.z=i*.012;
   const h=glow(GD,2.4,trash,dot);h.position.z=-.06;g.add(h);g.userData.h=h;cOp(g,0);sc.add(g);return g});
  const c1=mkCircle(sc,trash,ct,5.4,new THREE.Color(1.8,1.25,.3)),c2=mkCircle(sc,trash,ct,3.6,new THREE.Color(1.3,1,.45));
  const w1=mkRing(sc,trash,rg,new THREE.Color(2,1.45,.35),true),w2=mkRing(sc,trash,rg,new THREE.Color(1,.75,.3),false);
  const A=burstPts(Math.round(520*Q),'#ffcf5a',.07,trash,{rev:1,mul:1.15}),B=risePts(Math.round(380*Q),'#ffe39a',.06,trash);sc.add(A.p,B.p);
  rpass.scene=sc;
  return function frame(t,dt){
   const HS=1.3,HE=1.42,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt;
   /* カメラ：革命と逆向きに回り込みながら寄る → 戻ったら引く */
   const orbit=-cl(0,.42,ease.io(seg(tv,.1,1.3)))+cl(0,.3,ease.io(seg(tv,1.5,3.2)));
   const tk=ease.io(seg(t,HE+.15,HE+.55));let D=fit*cl(1.3,1,ease.io(seg(tv,0,1.3)));const [ly,dm]=under(.85,-.85,D);D=cl(D,Math.max(D,dm),tk)*cl(1,1.7,ease.i(seg(tv,3.15,3.68)));const hgt=cl(1.1,.25,ease.io(seg(tv,0,1.3)));
   cam.position.set(Math.sin(orbit)*D,hgt,Math.cos(orbit)*D);
   const sh=t>=HE&&t<HE+.35?(1-(t-HE)/.35)*.08:0;if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   cam.lookAt(0,cl(0,ly,tk),0);
   /* カード：さかさまのまま浮かぶ（カットイン中は小さく震える）→ 発動で逆回転して元の向きへ */
   const back=ease.snap(seg(t,HE,HE+.45)),trem=seg(tv,.5,1.3)*(1-back);
   cs.forEach((g,i)=>{const u=g.userData,k=ease.o(seg(tv,u.d,.42+u.d));
    g.position.set(u.x+(Math.random()-.5)*.03*trem,cl(-2,0,k)+Math.sin(tv*2.2+i)*.04*(1-back),u.z);cOp(g,k);
    g.rotation.set(Math.sin(tv*1.6+i)*.08*(1-back),Math.sin(tv*1.3+i*.7)*.12*(1-back),u.fan+Math.PI*(1-back));
    g.scale.setScalar(t>=HE?1+.12*Math.sin(Math.PI*seg(t,HE,HE+.45)):1);
    u.h.material.opacity=cl(0,.16,seg(tv,.3,1.3))+(t>=HE?.22*(1-seg(t,HE,HE+.8)):0)-.08*seg(t,HE+.8,HE+1.2)});
   /* 金の魔法陣：革命と逆向きに回る。発動の瞬間がいちばん明るい（ただし白くはしない） */
   const ck=ease.o(seg(tv,.15,1.2)),fl=t>=HE?Math.max(0,1-(t-HE)/.5):0,fade=1-seg(tv,2.95,3.55);
   c1.scale.setScalar(.15+ck*.85+fl*.1);c2.scale.setScalar(.1+ck*.9);c1.rotation.z=-tv*.7;c2.rotation.z=tv*1.3;
   c1.material.opacity=(ck*.75+fl*.4)*fade;c2.material.opacity=(ck*.6+fl*.3)*fade;
   wave(w1,seg(t,HE,HE+.6),.2,7,.6);w2.lookAt(cam.position);wave(w2,seg(t,HE+.05,HE+.55),.2,5,.35);
   A.update(tv,t,dv,HE,.05,1.3);B.update(seg(t,HE+.1,HE+.6)*(1-seg(tv,3.1,3.65)),tv,dv);
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(1+fl*.2)};
 },

 /* 砂嵐：砂が流れ込む → 渦が場のカードを飲み込み、砂になって崩れる → 静止 → 渦の中心から3が浮かび上がり、渦が弾ける（約4.1秒） */
 '砂嵐'(ctx,trash){
  const sc=new THREE.Scene(),th=ctx.cards.slice(0,4),pv=(ctx.prev||[]).slice(0,6),fit=fitD(3.6,2.6);
  const bt=backTex2(),dot=dotTexture(),rg=new THREE.RingGeometry(.92,1,96);trash.push(bt,dot,rg);
  const np=pv.length,F=pv.map((cd,i)=>{const g=makeCard(cd,bt,trash),o=i-(np-1)/2;g.userData={...g.userData,x:o*.6,y:.05,z:i*.012,rz:-o*.06};cOp(g,0);sc.add(g);return g});
  const nt=th.length,T=th.map((cd,i)=>{const g=makeCard(cd,bt,trash),o=i-(nt-1)/2;g.userData.x=o*.7;g.userData.fan=-o*.08;g.userData.z=i*.012;const h=glow(new THREE.Color(1.4,1,.4),2.4,trash,dot);h.position.z=-.06;g.add(h);g.userData.h=h;cOp(g,0);sc.add(g);return g});
  /* 砂粒（普通の合成：重なっても白くならず、砂の色のまま） */
  const NG=Math.round(2200*Q),S=makePoints(NG,'#f0cf86',.12,trash,{mul:1,normal:1});sc.add(S.p);
  const R0=new Float32Array(NG),AC=new Float32Array(NG),Z0=new Float32Array(NG),SP=new Float32Array(NG),BR=new Float32Array(NG),BV=new Float32Array(NG);
  /* 3本の腕をもつ渦巻き。中心まで吸い込まれた粒は外側に戻って、流れ込み続ける */
  const RR=new Float32Array(NG),arm=(i,r)=>(i%3)*Math.PI*2/3+r*1.15+(Math.random()-.5)*.5;
  for(let i=0;i<NG;i++){R0[i]=.3+Math.pow(Math.random(),.8)*5.4;RR[i]=R0[i];AC[i]=arm(i,R0[i]);Z0[i]=(Math.random()-.5)*2.4;SP[i]=.6+Math.random()*.8}
  /* 砂けむり（大きくぼやけた粒） */
  const ND=Math.round(10*Q)+6,Dd=makePoints(ND,'#b8884a',3,trash,{mul:.5});sc.add(Dd.p);const DR=new Float32Array(ND),DA=new Float32Array(ND);for(let i=0;i<ND;i++){DR[i]=1.2+Math.random()*3.5;DA[i]=Math.random()*Math.PI*2}
  const core=glow(new THREE.Color(1.3,.95,.4),3,trash,dot);sc.add(core);
  const w1=mkRing(sc,trash,rg,new THREE.Color(1.6,1.15,.45),false),w2=mkRing(sc,trash,rg,new THREE.Color(1.2,.9,.4),false);
  let burst=false,wind=0;rpass.scene=sc;
  return function frame(t,dt){
   const HS=2.1,HE=2.2,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt;
   const tk=ease.io(seg(t,HE+.15,HE+.55));let D=fit*cl(1.22,1,ease.io(seg(tv,0,1.4)));const [ly,dm]=under(.85,-.85,D);D=cl(D,Math.max(D,dm),tk)*cl(1,1.6,ease.i(seg(tv,3.6,4.08)));
   cam.position.set(Math.sin(tv*.2)*.35,cl(.7,.25,seg(tv,0,2)),D);
   const sh=t>=HE&&t<HE+.4?(1-(t-HE)/.4)*.07:(tv>1.3&&t<HS?.015:0);if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   cam.lookAt(0,cl(0,ly,tk),0);
   /* 渦：1.3〜2.1秒でしぼみながら速くなる → 発動で外へ弾け、余韻で横へ吹き流れる */
   const tg=ease.io(seg(tv,1.3,2.1)),on=seg(tv,0,.6),spin=.45+2.8*tg;
   if(t>=HE&&!burst){burst=true;for(let i=0;i<NG;i++){BR[i]=RR[i];BV[i]=2.5+Math.random()*5}}
   wind+=dv*5*seg(t,2.65,3.2);
   const vin=.25+2.6*tg;
   for(let i=0;i<NG;i++){let r;if(!burst){RR[i]-=dv*vin*(.4+.6*SP[i]);if(RR[i]<.2){RR[i]=4.2+Math.random()*1.6;AC[i]=arm(i,RR[i])}r=RR[i]*(1+(1-on)*.7);AC[i]+=dv*SP[i]*spin/Math.max(.35,r)*1.6}else{r=BR[i]+(1-Math.exp(-(t-HE)*2.5))*BV[i];AC[i]+=dv*SP[i]*.8/Math.max(.5,r)}
    const j=i*3;S.pos[j]=Math.cos(AC[i])*r+wind*SP[i];S.pos[j+1]=Math.sin(AC[i])*r*.8;S.pos[j+2]=Z0[i]*(.25+r*.12)}
   S.p.geometry.attributes.position.needsUpdate=true;S.p.material.opacity=on*.95*(1-seg(tv,3.15,3.85));
   for(let i=0;i<ND;i++){const r=burst?DR[i]*(.6+(1-Math.exp(-(t-HE)*2))*.9):DR[i]*cl(1,.45,tg);DA[i]+=dv*(.3+tg*1.2)/Math.max(.6,r);const j=i*3;Dd.pos[j]=Math.cos(DA[i])*r+wind*.8;Dd.pos[j+1]=Math.sin(DA[i])*r*.8;Dd.pos[j+2]=-.8}
   Dd.p.geometry.attributes.position.needsUpdate=true;Dd.p.material.opacity=on*.05*(1-seg(tv,3.1,3.8));
   /* 場のカード：渦に乗って回りながら中心へ吸い込まれ、端から砂になって消える */
   F.forEach((g,i)=>{const u=g.userData,k=ease.i(seg(tv,1.25,2.05)),a0=Math.atan2(u.y,u.x||.001)+i*.9,r0=Math.max(.55,Math.hypot(u.x,u.y)),a=a0+k*5.5,r=r0*(1-k*.85);
    g.position.set(cl(u.x,Math.cos(a)*r,k*3),cl(u.y,Math.sin(a)*r*.8,k*3)+Math.sin(tv*2+i)*.04*(1-k),u.z-k*.4);g.rotation.set(Math.sin(tv*1.5+i)*.1,Math.sin(tv*1.2+i)*.15+k*.4,u.rz+k*7);g.scale.setScalar(1-.5*k);
    cDis(g,seg(tv,1.4,2.05)*1.05);cOp(g,ease.o(seg(tv,0,.35)))});
   /* 出した3：渦の中心から光とともに浮かび上がる */
   T.forEach((g,i)=>{const u=g.userData,k=ease.o(seg(t,HE+i*.05,HE+.5+i*.05));g.position.set(u.x*cl(.2,1,k),cl(-.8,0,k)+Math.sin(tv*1.8+i)*.035*k,u.z);g.rotation.set(0,Math.sin(tv*1.3+i)*.1*k,u.fan+(1-k)*1.6*(i-1));
    g.scale.setScalar(cl(.3,1,k)*(1+.1*Math.sin(Math.PI*seg(t,HE,HE+.5))));cOp(g,k);u.h.material.opacity=t>=HE?.6*(1-seg(t,HE,HE+.9))+.2*k:0});
   const fl=t>=HE?Math.max(0,1-(t-HE)/.5):0;
   core.material.opacity=(t<HE?seg(tv,1.3,2.1)*.3:.35*fl)*(1-seg(tv,3.2,3.8));core.scale.setScalar(1+tg*.6+fl);
   w1.lookAt(cam.position);w2.lookAt(cam.position);wave(w1,seg(t,HE,HE+.6),.2,6.5,.45);wave(w2,seg(t,HE+.08,HE+.7),.2,4.5,.3);
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(.75+fl*.2)};
 },

 /* スペ3返し：ジョーカーと♠3 → ♠3が刃のように横を向く → カメラが♠3の後ろへ → 突進 → 貫いた瞬間で止まる → ジョーカーが砕ける（約3.9秒） */
 'スペ3返し'(ctx,trash){
  const sc=new THREE.Scene(),bt=backTex2(),dot=dotTexture(),tt=trailTex(),bm=beamTex();trash.push(bt,dot,tt,bm);
  const s3cd=ctx.cards[0]||{r:'3',s:'♠'},jk=makeCard({jk:true},bt,trash),s3=makeCard(s3cd,bt,trash);sc.add(jk,s3);const JS=1.45,JP=new THREE.Vector3(0,.55,0);
  const ja=glow(new THREE.Color(.55,.12,.9),2.8,trash,dot);ja.position.z=-.1;jk.add(ja);const sa=glow(new THREE.Color(.15,.7,.85),1.5,trash,dot);sa.position.z=-.04;s3.add(sa);
  const fit=fitD(2.2,3.6);
  const smat=new THREE.MeshBasicMaterial({map:jk.userData.fm.uniforms.map.value,color:new THREE.Color(.7,.7,.7),transparent:true,side:THREE.DoubleSide});trash.push(smat);
  const SH=shardsOf(smat,3,5,trash);sc.add(SH);
  const trail=addMesh(sc,new THREE.PlaneGeometry(1,1),tt,new THREE.Color(.2,.8,.95),trash),slash=addMesh(sc,new THREE.PlaneGeometry(1,1),bm,new THREE.Color(.3,.9,1.1),trash);
  /* 集中線 */
  const NL=Math.round(70*Q)+20,lg=new THREE.BufferGeometry(),lp=new Float32Array(NL*6),LD=[];lg.setAttribute('position',new THREE.BufferAttribute(lp,3));
  const lm=new THREE.LineBasicMaterial({color:new THREE.Color(.3,.8,1),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});trash.push(lg,lm);const LS=new THREE.LineSegments(lg,lm);LS.frustumCulled=false;sc.add(LS);
  for(let i=0;i<NL;i++){const a=Math.random()*Math.PI*2,r=1.2+Math.random()*3;LD.push([Math.cos(a)*r,Math.sin(a)*r,Math.random()*8,.6+Math.random()*1.4])}
  const P1=makePoints(Math.round(300*Q),'#b06cff',.07,trash,{mul:1.2}),P2=makePoints(Math.round(240*Q),'#7cf2ff',.06,trash,{mul:1});sc.add(P1.p,P2.p);
  const S0=new THREE.Vector3(.95,-1.35,.5),S1=new THREE.Vector3(.6,-.5,1.7),S2=JP.clone(),S3=new THREE.Vector3(-.9,1.4,-2.2),S4=new THREE.Vector3(0,-.25,1.3);
  const C0=new THREE.Vector3(0,.25,0),C1=new THREE.Vector3(1.35,-.2,5.6),q0=new THREE.Quaternion(),qe=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,1.32,0)),qk=new THREE.Quaternion(),tq=new THREE.Quaternion(),dir=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),tmp=new THREE.Vector3();
  let broke=false;rpass.scene=sc;
  return function frame(t,dt){
   const HS=1.72,HE=1.84,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt;
   /* カメラ：正面 → ♠3の後ろへ回り込む → 砕けたら正面に戻って引く */
   const back=ease.io(seg(tv,1.3,1.6)),ret=ease.io(seg(t,HE+.35,HE+.95));
   const tk=ease.io(seg(t,HE+.5,HE+.95));let D=fit*cl(1.2,1,ease.io(seg(tv,0,1.3)));const [ly,dm]=under(S4.y+.95,S4.y-.82,D,S4.z);D=cl(D,Math.max(D,dm),tk)*cl(1,1.65,ease.i(seg(tv,3.4,3.88)));
   tmp.set(0,.25,D).lerp(C1,back*(1-ret));cam.position.copy(tmp);
   const sh=t>=HE&&t<HE+.4?(1-(t-HE)/.4)*.1:0;if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   tmp.set(0,.25,0).lerp(JP,back*(1-ret));tmp.y=cl(tmp.y,ly,tk);cam.lookAt(tmp);
   /* ジョーカー：紫の気をまとって浮かぶ。貫かれた瞬間に消えて破片になる */
   const ji=ease.o(seg(tv,0,.4));jk.position.set(JP.x,JP.y+Math.sin(tv*1.7)*.05,JP.z);jk.rotation.set(0,Math.sin(tv*.9)*.15,Math.sin(tv*1.3)*.04);jk.scale.setScalar(JS*(1+.03*Math.sin(tv*5)*seg(tv,1.3,1.7)));
   cOp(jk,broke?0:ji);ja.material.opacity=broke?0:(ji*(.3+.08*Math.sin(tv*6))+seg(tv,1.3,1.7)*.1)*(1-back*.55);
   if(t>=HE&&!broke){broke=true;SH.position.copy(jk.position);SH.rotation.copy(jk.rotation);SH.scale.setScalar(JS);SH.visible=true;
    for(const m of SH.userData.list){m.userData.v.z-=2.2;m.userData.v.multiplyScalar(1.3)}
    for(const [P,c] of [[P1,1],[P2,1.2]])for(let i=0;i<P.n;i++){const th=Math.random()*Math.PI*2,ph=Math.acos(Math.random()*2-1),v=(2+Math.random()*6)*c;P.pos.set([JP.x,JP.y,JP.z],i*3);P.vel.set([Math.sin(ph)*Math.cos(th)*v,Math.cos(ph)*v,Math.sin(ph)*Math.sin(th)*v-2],i*3)}}
   if(broke){SH.userData.step(dv,2.6);smat.opacity=1-seg(t,HE+.9,HE+1.6);
    for(const P of [P1,P2]){const f=Math.pow(.9,dv*60);for(let i=0;i<P.n;i++){const j=i*3;P.vel[j]*=f;P.vel[j+1]=P.vel[j+1]*f-1*dv;P.vel[j+2]*=f;P.pos[j]+=P.vel[j]*dv;P.pos[j+1]+=P.vel[j+1]*dv;P.pos[j+2]+=P.vel[j+2]*dv}P.p.geometry.attributes.position.needsUpdate=true;P.p.material.opacity=1-seg(t,HE+.3,HE+1.2)}}
   /* ♠3：小さく光る → 刃のように横を向く → 構え → 突進して貫く → 振り返って正面で光る */
   const dash=ease.i(seg(tv,1.6,1.72)),after=ease.o(seg(t,HE,HE+.35)),home=ease.io(seg(t,HE+.35,HE+.95));
   if(tv<1.6){s3.position.copy(S0).lerp(S1,back)}else if(t<HE){s3.position.copy(S1).lerp(S2,dash)}else if(home<=0){s3.position.copy(S2).lerp(S3,after)}else s3.position.copy(S3).lerp(S4,home);
   s3.scale.setScalar(cl(.62,.72,back)*(1-home)+home*1.15);
   /* 刃の向き：先端を進む方向へ、表（♠の面）はカメラの側へ。突進中だけ少しひねる */
   dir.subVectors(S2,S1).normalize();_z.subVectors(cam.position,s3.position);_z.addScaledVector(dir,-_z.dot(dir)).normalize();_x.crossVectors(dir,_z).normalize();_m.makeBasis(_x,dir,_z);qk.setFromRotationMatrix(_m);tq.setFromAxisAngle(dir,Math.sin(tv*9)*.35*seg(tv,1.6,1.72));qk.premultiply(tq);
   const edge=ease.io(seg(tv,.5,1.25));if(tv<1.3)s3.quaternion.slerpQuaternions(q0,qe,edge);else if(t<HE+.35)s3.quaternion.slerpQuaternions(qe,qk,ease.o(seg(tv,1.3,1.55)));else s3.quaternion.slerpQuaternions(qk,q0,home);
   cOp(s3,ease.o(seg(tv,.1,.45)));const dsh=seg(tv,1.3,1.45)*(1-seg(t,HE+.35,HE+.6));sa.material.opacity=(.25+edge*.25)*(1-dsh*.7)+home*.1;sa.scale.setScalar(1.5+edge*.4);
   /* 残像の帯と集中線 */
   const ton=tv>=1.6?(t<HE?1:1-seg(t,HE+.05,HE+.45)):0;trail.material.opacity=ton*.6;if(ton>0){tmp.copy(S1).lerp(s3.position,.04);stretch(trail,tmp,t<HE+.35?s3.position:S3,.22)}
   const lon=seg(tv,1.5,1.62)*(1-seg(t,HE+.05,HE+.3));lm.opacity=lon*.5;if(lon>0){for(let i=0;i<NL;i++){const L=LD[i];L[2]=(L[2]+dv*28*L[3])%8;const z=cam.position.z-.5-L[2],j=i*6;lp[j]=cam.position.x+L[0];lp[j+1]=cam.position.y+L[1];lp[j+2]=z;lp[j+3]=cam.position.x+L[0]*1.05;lp[j+4]=cam.position.y+L[1]*1.05;lp[j+5]=z-.9*L[3]}lg.attributes.position.needsUpdate=true}
   /* 斬撃の線 */
   const sk=seg(t,HE,HE+.5);slash.material.opacity=t>=HE?(sk<.2?1:1-seg(sk,.2,1))*.7:0;if(t>=HE){slash.position.copy(JP);slash.lookAt(cam.position);slash.rotateZ(-.55);slash.scale.set(.1+ease.o(seg(sk,0,.25))*9,.09*(1-sk*.6),1)}
   const fl=t>=HE?Math.max(0,1-(t-HE)/.5):0;bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(.85+fl*.2)};
 },

 /* 都落ち：その人の金のカード → ひび → ヒットストップ → 枠が砕けてアイコンだけが暗闇へ落ちる → 枠が黒鉄でよみがえる（約3.9秒） */
 '都落ち'(ctx,trash){
  const sc=new THREE.Scene(),p=ctx.players[0],dot=dotTexture();trash.push(dot);
  const pc=playerCard(p,trash,{r1:'大富豪',r2:'大貧民',crack:true}),U=pc.userData;sc.add(pc);const S=1.55;pc.scale.setScalar(S);U.fm.uniforms.wd.value=1;
  const halo=glow(new THREE.Color(.9,.65,.2),2.2,trash,dot);halo.position.z=-.1;pc.add(halo);
  const fmat=new THREE.MeshBasicMaterial({map:frameOnly(U.A,trash),color:new THREE.Color(.95,.95,.95),transparent:true,side:THREE.DoubleSide});trash.push(fmat);
  const SH=shardsOf(fmat,4,5,trash);sc.add(SH);
  const chips=makePoints(Math.round(160*Q),'#ffcf5a',.05,trash),FL=risePts(Math.round(260*Q),'#8a7a63',.045,trash,{w:6,y0:-7,top:2,down:0});sc.add(chips.p,FL.p);
  for(let i=0;i<chips.n;i++){chips.pos.set([0,-50,0],i*3)}let ci=0;
  const fit=fitD(1.6,1.4*S+.6);let broke=false,iron=false;rpass.scene=sc;
  return function frame(t,dt){
   const HS=1.6,HE=1.7,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt;
   /* 落下：1.7〜2.4秒で暗闇へ。カメラも下を追う */
   const fall=ease.i(seg(t,HE,HE+.7)),FY=-3.4,cy=FY*ease.io(seg(t,HE+.05,HE+.85));
   const D=fit*cl(1.18,1,ease.io(seg(tv,0,1.3)))*cl(1,.9,ease.io(seg(tv,1.3,1.6)));const tk=ease.io(seg(t,HE+.6,HE+1.0)),[ly,dm]=under(FY+1.3,FY-1.05,D);const DD=cl(D,Math.max(D*1.15,dm),ease.io(seg(t,HE,HE+.9)))*cl(1,1.6,ease.i(seg(tv,3.3,3.88)));
   cam.position.set(Math.sin(tv*.3)*.25,cy+.2,DD);
   const sh=t>=HE&&t<HE+.35?(1-(t-HE)/.35)*.08:(tv>1.3&&t<HS?.012:0);if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   cam.lookAt(0,cl(cy,ly,tk),0);
   const ap=ease.o(seg(tv,0,.4));
   pc.position.set(fall*.25,cl(0,FY,fall)+Math.sin(tv*1.6)*.04*(1-fall),0);const rb=ease.io(seg(t,HE+.75,HE+1.3));pc.rotation.set(fall*cl(.35,.08,rb),Math.sin(tv*.8)*.25*(1-seg(tv,1.2,1.5))+fall*cl(.4,.1,rb),fall*cl(.3,.08,rb));
   if(tv>1.3&&t<HS){pc.position.x+=(Math.random()-.5)*.02;pc.position.y+=(Math.random()-.5)*.02}
   pOp(pc,ap);U.fm.uniforms.tm.value=tv;U.fm.uniforms.glare.value=cl(-.6,2.2,ease.io(seg(tv,.2,1.25)));
   U.fm.uniforms.cp.value=t<HE?ease.o(seg(tv,1.3,1.6)):0;
   halo.material.opacity=ap*.2*(1-seg(t,HE,HE+.3))+seg(t,HE+.8,HE+1.4)*.12;halo.material.color.setRGB(...(t<HE?[.9,.65,.2]:[.4,.45,.55]));
   /* ひびから金のかけらがこぼれる */
   if(tv>1.32&&t<HS)for(let k=0;k<3;k++){const i=ci++%chips.n,j=i*3;chips.pos.set([(Math.random()-.5)*S,(Math.random()-.5)*1.4*S,.1],j);chips.vel.set([(Math.random()-.5)*.6,Math.random()*.5,.3+Math.random()*.4],j)}
   for(let i=0;i<chips.n;i++){const j=i*3;chips.vel[j+1]-=3*dv;chips.pos[j]+=chips.vel[j]*dv;chips.pos[j+1]+=chips.vel[j+1]*dv;chips.pos[j+2]+=chips.vel[j+2]*dv}chips.p.geometry.attributes.position.needsUpdate=true;chips.p.material.opacity=1-seg(t,HE+.3,HE+.8);
   /* 発動：金の枠が砕けて飛び散る。カードはアイコンだけになって落ちる */
   if(t>=HE&&!broke){broke=true;SH.position.copy(pc.position);SH.rotation.copy(pc.rotation);SH.scale.setScalar(S);SH.visible=true;U.fm.uniforms.fr.value=0;U.side.visible=false;U.bm.visible=false}
   if(broke){SH.userData.step(dv,4.5,.97);fmat.opacity=1-seg(t,HE+.5,HE+1.1)}
   /* 暗闇の中で、枠が黒鉄になってよみがえる（下から上へ） */
   if(t>=HE+.75&&!iron){iron=true;U.fm.uniforms.mx.value=1;U.sm.color.set(U.B[2].m[1]);U.fm.uniforms.fc.value.setRGB(.9,.35,.12)}
   if(iron){const k=ease.io(seg(t,HE+.8,HE+1.35));U.fm.uniforms.fr.value=k;if(k>=1){U.side.visible=true;U.bm.visible=true}}
   FL.update(seg(t,HE,HE+.2)*(1-seg(t,HE+.7,HE+1.1))*.8,tv,dv);
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(t<HE?.9:cl(.9,.45,seg(t,HE,HE+.6)))};
 },

 /* 階段革命：連番のカードが階段に並ぶ → 下から順に光って駆け上がる → 頂上で止まる → 階段ごと天地逆転（約5.2秒） */
 '階段革命'(ctx,trash){
  const sc=new THREE.Scene(),cards=ctx.cards.slice(0,13),n=cards.length,sx=Math.min(.62,4.6/n),sy=Math.min(.36,2.6/n),wid=sx*(n-1)+1,hgt=sy*(n-1)+1.4,fit=fitD(wid,hgt);
  const bt=backTex2(),dot=dotTexture(),ct=circleTexture(),rg=new THREE.RingGeometry(.92,1,96);trash.push(bt,dot,ct,rg);
  const grp=new THREE.Group();sc.add(grp);const st=.8/n,L0=1.9;
  const cs=cards.map((cd,i)=>{const g=makeCard(cd,bt,trash),o=i-(n-1)/2;g.userData.x=o*sx;g.userData.y=o*sy;g.userData.z=-i*.02;g.userData.lt=L0+i*st;
   const h=glow(new THREE.Color(1.1,.1,.2),2,trash,dot);h.position.z=-.06;g.add(h);g.userData.h=h;cOp(g,0);grp.add(g);return g});
  const run=glow(new THREE.Color(1.2,.35,.45),1.1,trash,dot);sc.add(run);
  const c1=mkCircle(sc,trash,ct,6,new THREE.Color(2.2,.12,.25),-1.6),c2=mkCircle(sc,trash,ct,4,new THREE.Color(1.5,.35,.45),-1.6);
  const w1=mkRing(sc,trash,rg,new THREE.Color(2.6,.3,.45),true,-1.6),w2=mkRing(sc,trash,rg,new THREE.Color(1.2,.45,.55),false);
  const A=burstPts(Math.round(600*Q),'#ff2b4f',.07,trash),B=risePts(Math.round(420*Q),'#ff7a8a',.07,trash);sc.add(A.p,B.p);
  rpass.scene=sc;
  return function frame(t,dt){
   const HS=2.7,HE=2.82,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt;
   const orbit=cl(0,.35,ease.io(seg(tv,.3,2.6)))-cl(0,.2,ease.io(seg(tv,3,4.6)));
   const tk=ease.io(seg(t,HE+.15,HE+.6)),TY=sy*(n-1)/2+.8;let D=fit*cl(1.3,1,ease.io(seg(tv,0,1.9)));const [ly,dm]=under(TY,-TY,D);D=cl(D,Math.max(D,dm),tk)*cl(1,1.7,ease.i(seg(tv,4.65,5.18)));const hgt=cl(.2,.8,ease.io(seg(tv,.4,2.6)));
   cam.position.set(Math.sin(orbit)*D,hgt,Math.cos(orbit)*D);
   const sh=t>=HE&&t<HE+.45?(1-(t-HE)/.45)*.12:0;if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   cam.lookAt(0,cl(0,ly,tk),0);
   /* 予兆：下の段から順に暗く現れる → 発動：下から順に光って駆け上がる */
   const flip=ease.snap(seg(t,HE,HE+.45));
   cs.forEach((g,i)=>{const u=g.userData,k=ease.o(seg(tv,i*.04,.4+i*.04)),lit=seg(tv,u.lt,u.lt+.12),pk=tv>=u.lt?Math.max(0,1-(tv-u.lt)/.35):0;
    g.position.set(u.x,u.y+cl(-1,0,k)+lit*.1+Math.sin(tv*2+i)*.03*(1-flip),u.z);cOp(g,k);cBr(g,.45+lit*.3+pk*.07);
    g.rotation.set(Math.sin(tv*1.4+i)*.06*(1-flip),Math.sin(tv*1.2+i*.7)*.1*(1-flip),-.05);g.scale.setScalar(1+pk*.12+(t>=HE?.1*Math.sin(Math.PI*seg(t,HE,HE+.45)):0));
    u.h.material.opacity=cl(0,.12,seg(tv,.5,1.9))*(1-lit)+lit*.2+pk*.22-(t>=HE?.1*seg(t,HE+.6,HE+1.2):0)});
   grp.rotation.z=Math.PI*flip;grp.scale.setScalar(1);
   /* 駆け上がる光 */
   const rk=seg(tv,L0,L0+st*(n-1)+.05),ri=Math.min(n-1,rk*(n-1)),a=Math.floor(ri),b=Math.min(n-1,a+1),f=ri-a;
   run.position.set(cl(cs[a].userData.x,cs[b].userData.x,f),cl(cs[a].userData.y,cs[b].userData.y,f)+.1,.15);run.material.opacity=tv>=L0&&t<HE+.1?.9*(t<HE?1:1-seg(t,HE,HE+.1)):0;
   if(t>=HE)run.material.opacity=0;
   const ck=ease.o(seg(tv,.5,1.9)),fl=t>=HE?Math.max(0,1-(t-HE)/.5):0,fade=1-seg(tv,4.3,5);
   c1.scale.setScalar(.15+ck*.85+fl*.12);c2.scale.setScalar(.1+ck*.9);c1.rotation.z=tv*.6;c2.rotation.z=-tv*1.2;c1.material.opacity=(ck*.75+fl*.5)*fade;c2.material.opacity=(ck*.6+fl*.35)*fade;
   wave(w1,seg(t,HE,HE+.6),.2,8,.7);w2.lookAt(cam.position);wave(w2,seg(t,HE+.05,HE+.55),.2,5.5,.35);
   A.update(tv,t,dv,HE,1.0,2.7);B.update(seg(t,HE+.1,HE+.6)*(1-seg(tv,4.4,5.1)),tv,dv);
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(1+fl*.25)};
 },

 /* 天変地異：2人のカード → 稲妻 → 2枚が回りながら入れ替わり、間で手札（裏向き）が渦を巻いて交換される（約5.3秒） */
 '天変地異'(ctx,trash){
  const sc=new THREE.Scene(),dot=dotTexture(),bt=backTex2();trash.push(dot,bt);
  const [pa,pb]=ctx.players,S=1.15,tall=cam.aspect<.8,X=tall?.62:1.2,YO=tall?.95:0;   /* 縦長の画面では斜めに並べて大きく見せる */const A=playerCard(pa,trash),B=playerCard(pb,trash);A.scale.setScalar(S);B.scale.setScalar(S);sc.add(A,B);
  const ha=glow(new THREE.Color(.6,.25,1.1),2.2,trash,dot),hb=glow(new THREE.Color(1.1,.45,.1),2.2,trash,dot);ha.position.z=hb.position.z=-.1;A.add(ha);B.add(hb);
  const NB=Math.round(14*Q)+6,BK=[];for(let j=0;j<NB;j++){const g=makeCard(null,bt,trash);g.scale.setScalar(.42);cOp(g,0);sc.add(g);BK.push({g,s:j%2,a0:Math.random()*Math.PI*2,d:(j>>1)*.03,sp:(Math.random()-.5)*8})}
  const bolts=[0,1,2,3].map(i=>{const l=bolt(i%2?new THREE.Color(1.4,.7,.2):new THREE.Color(.9,.5,1.6),trash);sc.add(l);return l});
  const vx=makePoints(Math.round(420*Q),'#b388ff',.06,trash);sc.add(vx.p);const VA=new Float32Array(vx.n),VR=new Float32Array(vx.n),VY=new Float32Array(vx.n);for(let i=0;i<vx.n;i++){VA[i]=Math.random()*Math.PI*2;VR[i]=.3+Math.random()*1.4;VY[i]=(Math.random()-.5)*2}
  const rg=new THREE.RingGeometry(.92,1,96);trash.push(rg);const w1=mkRing(sc,trash,rg,new THREE.Color(1.3,.6,1.8),false),w2=mkRing(sc,trash,rg,new THREE.Color(1.6,.8,.25),false);
  const fit=fitD(2*X+S,1.4*S+2*YO+.4);let nb=0;const ta=new THREE.Vector3(),tb=new THREE.Vector3();rpass.scene=sc;
  return function frame(t,dt){
   const HS=1.9,HE=1.98,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt;
   const tk=ease.io(seg(t,3.05,3.45)),TT=YO*.28+.7*S*1.1;let D=fit*cl(1.25,1,ease.io(seg(tv,0,1.9)));const [ly,dm]=under(TT,-TT,D);D=cl(D,Math.max(D,dm),tk)*cl(1,1.65,ease.i(seg(tv,4.8,5.28)));
   cam.position.set(Math.sin(tv*.25)*.3,cl(.6,.3,seg(tv,0,2)),D);
   const sh=t>=HE&&t<HE+.5?(1-(t-HE)/.5)*.12:(tv<1.9?.012:0);if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   cam.lookAt(0,cl(0,ly,tk),0);
   /* 入れ替わり：2枚が中心のまわりを半周しながら、それぞれ2回転する */
   const k=ease.io(seg(t,2.0,3.05)),th=Math.PI*k,ap=ease.o(seg(tv,0,.4)),pun=t>=3.05?Math.sin(Math.PI*seg(t,3.05,3.4))*.1:0;
   const yo=YO*(1-.72*ease.io(seg(t,3.05,3.5)));
   A.position.set(-X*Math.cos(th),yo*Math.cos(th)+Math.sin(tv*1.7)*.04+Math.sin(th)*.25,Math.sin(th)*1.1);B.position.set(X*Math.cos(th),-yo*Math.cos(th)+Math.sin(tv*1.5+1)*.04-Math.sin(th)*.25,-Math.sin(th)*1.1);
   A.rotation.set(0,.25*(1-k)-.25*k+Math.PI*2*k,Math.sin(tv*1.1)*.03);B.rotation.set(0,-.25*(1-k)+.25*k-Math.PI*2*k,-Math.sin(tv*1.3)*.03);A.scale.setScalar(S*(1+pun));B.scale.setScalar(S*(1+pun));
   pOp(A,ap);pOp(B,ap);for(const g of [A,B]){const u=g.userData.fm.uniforms;u.tm.value=tv;u.glare.value=k>0?cl(-.6,2.2,k):cl(-.6,2.2,ease.io(seg(tv,.3,1.6)))}
   ha.material.opacity=hb.material.opacity=ap*.3+(t>=HE?.25*(1-seg(t,HE,HE+.6)):0)+pun;
   /* 手札：裏向きのカードが渦を巻いて相手の側へ */
   BK.forEach(o=>{const p=seg(t,2.0+o.d,2.95+o.d),dirx=o.s?-1:1,x0=-X*dirx,x1=X*dirx,a=o.a0+p*Math.PI*3*dirx,r=Math.sin(Math.PI*p)*.95+.05,e=ease.io(p);
    o.g.position.set(cl(x0,x1,e)+Math.cos(a)*r*.6,cl(YO*dirx,-YO*dirx,e)+Math.sin(a)*r,Math.cos(a+1)*r*.6+.2);o.g.rotation.set(p*o.sp,p*o.sp*.7,a);cOp(o.g,p>0&&p<1?Math.min(1,Math.sin(Math.PI*p)*2.2):0)});
   /* 渦の粒 */
   const von=seg(t,1.95,2.2)*(1-seg(t,3,3.6));vx.p.material.opacity=von*.8;if(von>0){for(let i=0;i<vx.n;i++){VA[i]+=dv*(2.5+1/VR[i]);const j=i*3;vx.pos[j]=Math.cos(VA[i])*VR[i]*1.3;vx.pos[j+1]=Math.sin(VA[i])*VR[i]*.9+VY[i]*.2;vx.pos[j+2]=Math.sin(VA[i]+VY[i])*.5}vx.p.geometry.attributes.position.needsUpdate=true}
   /* 稲妻：予兆でときどき光り、発動で2人へ同時に落ちる */
   A.getWorldPosition(ta);B.getWorldPosition(tb);
   bolts.forEach((l,i)=>{const tgt=i%2?tb:ta,hit=t>=HE&&t<HE+.35,pre=tv>.2&&tv<1.9&&Math.sin(tv*7.3+i*2.1)>.93;
    if(hit||pre){if(Math.random()<.5||l.material.opacity===0)l.userData.set(new THREE.Vector3(tgt.x+(Math.random()-.5)*2,4,tgt.z-.5),new THREE.Vector3(tgt.x,tgt.y+.5,tgt.z),.35);l.material.opacity=hit?.95*(1-seg(t,HE,HE+.35)):.5}else l.material.opacity=0});
   const fl=t>=HE?Math.max(0,1-(t-HE)/.5):0;
   w1.lookAt(cam.position);w2.lookAt(cam.position);wave(w1,seg(t,3.05,3.65),.2,6,.45);wave(w2,seg(t,3.1,3.7),.2,4.2,.3);
   bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(.85+fl*.2)};
 },

 /* 下克上：下に黒鉄のカード、上に金のカード → 光の柱 → 下のカードが金に変わりながら上昇、上のカードは黒鉄になって沈む（約6.3秒） */
 '下克上！'(ctx,trash){
  const sc=new THREE.Scene(),dot=dotTexture(),bm=beamTex();trash.push(dot,bm);
  const [pl,pt]=ctx.players,S=1.05,Y=1.3;const L=playerCard(pl,trash,{r1:'大貧民',r2:'大富豪'}),T=playerCard(pt,trash,{r1:'大富豪',r2:'大貧民'});L.scale.setScalar(S);T.scale.setScalar(S);sc.add(L,T);
  L.userData.fm.uniforms.wd.value=1;T.userData.fm.uniforms.wd.value=-1;T.userData.fm.uniforms.ec.value.setRGB(.6,.65,.75);
  const hl=glow(new THREE.Color(1.1,.8,.22),2.6,trash,dot);hl.position.z=-.1;L.add(hl);
  const pil=addMesh(sc,new THREE.PlaneGeometry(1,1),bm,new THREE.Color(1.1,.8,.25),trash);
  const A=burstPts(Math.round(420*Q),'#ffd23f',.07,trash,{c:[0,Y,0],mul:1.1}),B=risePts(Math.round(300*Q),'#ffe39a',.06,trash,{w:5,y0:-3,top:4,mul:1});sc.add(A.p,B.p);
  const rg=new THREE.RingGeometry(.92,1,96);trash.push(rg);const w1=mkRing(sc,trash,rg,new THREE.Color(2,1.45,.35),false),w2=mkRing(sc,trash,rg,new THREE.Color(.9,1.2,1.7),false);
  const fit=fitD(1.6,2*Y+1.4*S);rpass.scene=sc;
  return function frame(t,dt){
   const HS=2.62,HE=2.74,tv=hsT(t,HS,HE),dv=t>=HS&&t<HE?0:dt,AR=3.2;
   const fw=ease.io(seg(tv,3.3,3.9));let D=fit*cl(1.2,1,ease.io(seg(tv,0,1.9)));const [ly,dm]=under(Y+.82,Y-.82,D,.6);D=cl(D,Math.max(D*.92,dm),fw)*cl(1,1.6,ease.i(seg(tv,5.8,6.28)));
   cam.position.set(Math.sin(tv*.22)*.3,cl(-.4,.15,ease.io(seg(tv,1.9,3.2))),D);
   const sh=t>=AR&&t<AR+.45?(1-(t-AR)/.45)*.1:0;if(sh){cam.position.x+=(Math.random()-.5)*sh*2;cam.position.y+=(Math.random()-.5)*sh*2}
   /* 到着後：新しい大富豪のカードを中央へ。タイトルのぶん視点を上げる */
   cam.lookAt(0,cl(0,ly,fw),0);
   /* 上昇と沈下：2.2〜3.2秒。すれちがう瞬間に一瞬止まる */
   const k=ease.io(seg(tv,2.2,3.2)),ap=ease.o(seg(tv,0,.45)),beat=[.15,.8,1.3].reduce((s,b)=>s+Math.max(0,1-Math.abs(tv-b-.05)/.12),0);
   L.position.set(Math.sin(Math.PI*k)*.55,cl(-Y,Y,k)+Math.sin(tv*1.6)*.03,Math.sin(Math.PI*k)*.6+fw*.6);L.rotation.set(0,Math.sin(tv*.8)*.15+Math.sin(Math.PI*k)*.55,Math.sin(Math.PI*k)*.12);
   T.position.set(-Math.sin(Math.PI*k)*.55,cl(Y,-Y,k)-fw*1.4,-Math.sin(Math.PI*k)*.6-fw*.6);T.rotation.set(0,-Math.sin(tv*.7)*.15-Math.sin(Math.PI*k)*.55,-Math.sin(Math.PI*k)*.12);
   L.scale.setScalar(S*(1+(t>=AR?.12*Math.sin(Math.PI*seg(t,AR,AR+.45)):0)+beat*.03));
   pOp(L,ap);pOp(T,ap*(1-.5*fw));
   for(const g of [L,T]){const u=g.userData.fm.uniforms;u.tm.value=tv;u.glare.value=cl(-.6,2.2,ease.io(seg(tv,3.2,3.9)))}
   L.userData.fm.uniforms.mx.value=ease.io(seg(tv,2.25,3.1));T.userData.fm.uniforms.mx.value=ease.io(seg(tv,2.25,3.1));
   if(tv>=2.7)L.userData.sm.color.set(L.userData.B[2].m[1]);if(tv>=2.7)T.userData.sm.color.set(T.userData.B[2].m[1]);
   L.userData.fm.uniforms.br.value=1;T.userData.fm.uniforms.br.value=cl(1,.6,seg(tv,3.2,3.9));
   hl.material.opacity=ap*(.1+beat*.25)+seg(tv,1.9,2.2)*.18*(1-seg(tv,3.6,4.2))+(t>=AR?.18*(1-seg(t,AR,AR+.8)):0);
   /* 光の柱：下から立ちのぼる */
   const po=seg(tv,1.9,2.3)*(1-seg(tv,3.5,4.3)),pf=t>=AR?Math.max(0,1-(t-AR)/.5):0;pil.material.opacity=po*.12+pf*.06;pil.position.set(0,cl(-5,0,ease.o(seg(tv,1.9,2.4))),-.8);pil.lookAt(cam.position.x,pil.position.y,cam.position.z);pil.scale.set(1.3+pf*.5,12,1);
   A.update(tv,t,dv,AR,2.0,3.2);B.update(seg(tv,1.9,2.3)*(1-seg(tv,5.4,6)),tv,dv);
   w1.position.set(0,Y,0);w2.position.set(0,Y,0);w1.lookAt(cam.position);w2.lookAt(cam.position);wave(w1,seg(t,AR,AR+.6),.2,6,.5);wave(w2,seg(t,AR+.06,AR+.66),.2,4,.3);
   const fl=t>=AR?Math.max(0,1-(t-AR)/.5):0;bloom.strength=(Q<.5?0:BLOOM*(Q<.8?.65:1))*(.85+fl*.2)};
 },
};

/* ---- 再生と停止 ---- */
export function play(name,ctx){
 if(!R||lost||!SCN[name])throw new Error('3D演出なし: '+name);
 const trash=[];let raf=0,stopped=false,last=performance.now(),acc=0,cnt=0;
 bloom.threshold=TH0[name]??TH1;   // 白いカードがにじんで白飛びしないよう、カードが主役の場面はしきい値を上げる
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
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();cDead=true;if(curK)curK.fail(new Error('WebGL(カード)のコンテキストが失われた'))});
 /* カットインの最初のフレームで引っかからないよう、カード用のシェーダーも先に作っておく */
 (window.requestIdleCallback||setTimeout)(()=>{try{const bl=BLANK(),m=holoMat(bl,bl,1,RANK['大富豪']),b=new THREE.MeshBasicMaterial({map:bl}),p=new THREE.MeshPhongMaterial({color:0xffffff});WARM.push(bl,m,b,p);const G=geos(),sc=CS.clone(false);CS.children.forEach(c=>sc.add(c.clone()));sc.add(new THREE.Mesh(G.front,m),new THREE.Mesh(G.back,b),new THREE.Mesh(G.side,p));CR.compile(sc,CC);CR.setSize(64,90,false);CR.render(sc,CC)}catch(e){console.warn('カード準備',e)}},{timeout:3000})}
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
