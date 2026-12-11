'use strict';
// Live rewards share one clock. Score changes and audio remain in their existing handlers.
const awakeningOverlay=$('#collection-overlay');
const awakeningDurations={small:2100,big:3200,rainbow:4400,wheel:2800};
let awakeningFallback=null;
function awakeningAsset(k){return k?.pool?k.artwork:(k?.art!==undefined?'./skins/scene-original/'+k.id+'.webp':'')}
function awakeningUltimateVideo(k){return k?.clips?.includes('ultimate')?'./skins/motion/'+k.id+'-ultimate.mp4':''}
function awakeningTierTag(k){
 if(!k)return 'AWAKENING';
 if(k.pool&&typeof poolRanks!=='undefined')return poolRanks[k.rank]||'CARD';
 if(k.series==='mecha')return '星核機甲';
 return 'T'+k.tier+' 神獸';
}
function awakeningMembers(s,participants,preview){
 const seen=new Set();return (participants?.length?participants:[s]).filter(p=>{
  if(seen.has(p.id)||(!preview&&!collectionCanPlay(p)))return false;seen.add(p.id);return true;
 }).map(p=>({...p}));
}
function awakeningArt(k,cls='awakening-art'){
 const src=awakeningAsset(k);return src?'<img class="'+cls+'" src="'+src+'" alt="" decoding="async">':'';
}
function awakeningFace(s){return '<div class="awakening-face"><span class="awakening-face-glow" aria-hidden="true"></span><span class="awakening-orbit" aria-hidden="true"></span>'+avatar(s)+'</div>'}
function awakeningCaption(kind){return kind==='small'?'＋1 ★':kind==='big'?'大星星 GET！':kind==='rainbow'?'彩色星星 GET！':'幸運之星！'}
function awakeningCrownSvg(){
 return '<svg class="awakening-crown" viewBox="0 0 280 118" aria-hidden="true"><defs>'
  +'<linearGradient id="awk-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffbe6"/><stop offset="45%" stop-color="#ffd976"/><stop offset="100%" stop-color="#c98524"/></linearGradient>'
  +'<linearGradient id="awk-gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#a6f2ff"/><stop offset="100%" stop-color="#e39eff"/></linearGradient>'
  +'</defs>'
  +'<path d="M18 42 74 72 108 26 140 6 172 26 206 72 262 42 234 94 46 94Z" fill="url(#awk-gold)" stroke="#fff9df" stroke-width="2.5" stroke-linejoin="round"/>'
  +'<path d="M46 94 64 68 108 78 140 30 172 78 216 68 234 94Z" fill="#fff7d633"/>'
  +'<rect x="44" y="99" width="192" height="8" rx="4" fill="url(#awk-gold)" stroke="#fff7d6" stroke-width="1.5"/>'
  +'<polygon points="140,34 154,58 140,80 126,58" fill="url(#awk-gem)" stroke="#ffffff" stroke-width="2"/>'
  +'<circle cx="18" cy="40" r="6" fill="#fffbe6"/><circle cx="262" cy="40" r="6" fill="#fffbe6"/><circle cx="140" cy="8" r="7" fill="#ffffff"/>'
  +'</svg>';
}
function awakeningOpenLayer(){
 // Popovers stay above wardrobe dialogs and fill 100vw x 100dvh edge-to-edge.
 awakeningOverlay.setAttribute('popover','manual');document.body.append(awakeningOverlay);
 let opened=false;if(awakeningOverlay.showPopover)try{awakeningOverlay.showPopover();opened=true}catch{}
 if(!opened){
  awakeningOverlay.removeAttribute('popover');
  if(!awakeningFallback){awakeningFallback=document.createElement('dialog');awakeningFallback.className='reward-viewport-host';awakeningFallback.addEventListener('cancel',e=>{e.preventDefault();collectionEnd()});document.body.append(awakeningFallback)}
  awakeningFallback.append(awakeningOverlay);if(!awakeningFallback.open)awakeningFallback.showModal();
 }
}
let awakeningWhiteoutTimer=0;
function awakeningFlashOut(){
 if(motionReduced())return;
 document.querySelectorAll('.awakening-flash-curtain').forEach(el=>el.remove());
 const curtain=document.createElement('div');
 curtain.className='awakening-flash-curtain';
 curtain.setAttribute('aria-hidden','true');
 document.body.append(curtain);
 curtain.addEventListener('animationend',()=>curtain.remove(),{once:true});
 setTimeout(()=>curtain.remove(),520);
}
collectionEnd=function(){
 const prior=collectionScene;collectionScene=null;
 clearTimeout(awakeningWhiteoutTimer);awakeningWhiteoutTimer=0;
 if(collectionRaf)cancelAnimationFrame(collectionRaf);collectionRaf=0;
 awakeningOverlay.querySelectorAll('video').forEach(v=>{v.pause();if(v.hasAttribute('src')){v.removeAttribute('src');v.load()}});
 awakeningOverlay.getAnimations?.({subtree:true}).forEach(a=>a.cancel());
 if(awakeningOverlay.hidePopover)try{awakeningOverlay.hidePopover()}catch{}
 if(awakeningFallback?.open)awakeningFallback.close();
 awakeningOverlay.hidden=true;awakeningOverlay.setAttribute('aria-hidden','true');
 $('#collection-scene').replaceChildren();
 if(prior?.returnFocus?.isConnected&&typeof prior.returnFocus.focus==='function')prior.returnFocus.focus({preventScroll:true});
};
collectionPlay=function(s,kind,{preview=false,participants,names=[s.name],stage=collectionStage(s),followup}={}){
 if(!preview){stage=collectionStage(s);if(!collectionCanPlay(s)){if(kind!=='small')toast(names.join('、')+(kind==='wheel'?'被抽中了！':kind==='rainbow'?'獲得彩色星星！':'獲得大星星！'));return false}}
 if(motionReduced()){if(preview)toast('動態已關閉。可在頁頂開啟，或檢查裝置的減少動態設定。');else if(kind!=='small')toast(names.join('、')+(kind==='wheel'?'被抽中了！':kind==='rainbow'?'獲得彩色星星！':'獲得大星星！'));return false}
 const members=awakeningMembers(s,participants,preview);if(!members.length)return false;
 const k=skinOf(s)||{id:'plain',name:'星星小隊',color:'#f5c96f',dark:'#211734',fx:'rainbow'};
 const now=performance.now();
 if(!preview&&members.length===1&&kind==='small'&&collectionScene&&collectionScene.kind!=='small'&&(collectionScene.videoMode||now-collectionScene.start<collectionScene.duration)){
  collectionScene.pulses.push({at:now,color:k.color});collectionScene.pulses=collectionScene.pulses.slice(-4);
  const follow=$('#collection-followup');if(follow)follow.textContent=s.name+' ＋1 ★';return;
 }
 collectionEnd();
 const perPage=innerHeight>innerWidth?4:6;
 const hasUltimate=members.length===1&&kind==='rainbow'&&!!awakeningUltimateVideo(k);
 const pageDuration=hasUltimate?Math.max(awakeningDurations[kind]||4400,9000):(awakeningDurations[kind]||2800);
 const count=Math.ceil(members.length/perPage),duration=pageDuration*count;
 collectionScene={s:{...s},k,kind,stage:preview?stage:collectionStage(s),preview,names:members.map(p=>p.name),participants:members,perPage,pageDuration,start:now,duration,pulses:[],page:-1,returnFocus:document.activeElement,followup,videoMode:false};
 awakeningOverlay.hidden=false;awakeningOverlay.setAttribute('aria-hidden','false');
 awakeningOpenLayer();awakeningRenderAt(collectionScene,0);
 collectionRaf=requestAnimationFrame(collectionTick);
};
function awakeningMount(scene,page){
 const group=scene.participants.length>1,members=scene.participants.slice(page*scene.perPage,(page+1)*scene.perPage);
 const k=skinOf(members[0])||scene.k,kind=scene.kind;
 const ultimateSrc=!group&&kind==='rainbow'?awakeningUltimateVideo(k):'';
 scene.videoMode=!!ultimateSrc;
 const showCaption=scene.preview||kind==='small'||kind==='wheel';
 awakeningOverlay.className='collection-overlay awakening-overlay awakening-'+kind+(group?' awakening-group':'')+(scene.stage>=3?' awakening-ultimate':'')+(ultimateSrc?' awakening-has-video':'');
 awakeningOverlay.style.cssText='--scene-color:'+k.color+';--scene-dark:'+k.dark+';--awakening-duration:'+scene.pageDuration+'ms';
 const label=kind==='small'?'星光登場':kind==='big'?(k.pool?'角色覺醒':'神獸召喚'):kind==='rainbow'?(scene.stage>=3?'終極覺醒':'彩星綻放'):'幸運降臨';
 let content;
 if(group){
  const cols=members.length<=2?members.length:members.length<=4?2:3,rows=Math.ceil(members.length/cols);
  content='<div class="awakening-team" style="--team-cols:'+cols+';--team-rows:'+rows+'">'+members.map((p,i)=>{
   const pk=skinOf(p)||k;return '<article class="awakening-member" style="--member-color:'+pk.color+';--member-dark:'+pk.dark+';--member-delay:'+i*55+'ms" data-student-id="'+esc(p.id)+'">'+awakeningArt(pk,'awakening-member-art')+'<div class="awakening-member-shade"></div>'+awakeningFace(p)+'<strong>'+esc(p.name)+'</strong><span>'+esc(pk.name)+'</span>'+((scene.preview||collectionStage(p)>=3)&&kind==='rainbow'?'<i class="awakening-member-crown" aria-hidden="true">♛</i>':'')+'</article>';
  }).join('')+'</div>';
  if(showCaption)content+='<div class="awakening-copy awakening-team-copy"><span class="awakening-eyebrow">'+scene.participants.length+' 位同學 · '+label+'</span><b class="awakening-title">'+awakeningCaption(kind)+'</b><small id="collection-followup">'+(scene.preview?'試看演出 · 分數與收藏進度不變':'一起努力，一起閃耀')+'</small></div>';
 }else{
  const isShowcase=!ultimateSrc&&(kind==='big'||kind==='rainbow');
  const lv=levelOf(members[0]).level;
  const sigBadge=isShowcase?'<div class="awakening-signature"><strong>'+esc(members[0].name)+'</strong><span>覺醒達成</span></div>':'';
  const gilded=isShowcase?'<div class="awakening-gilded-banner"><strong>'+esc(k.name)+'</strong><span>LV.'+lv+' · '+(k.pool?'ULTIMATE AWAKENING':'MYTHIC AWAKENING')+'</span></div>':'';
  content='<div class="awakening-hero">'+awakeningFace(members[0])+awakeningCrownSvg()+'</div>'+sigBadge+gilded;
  if(showCaption)content+='<div class="awakening-copy"><span class="awakening-eyebrow">'+(scene.preview?'專屬演出預覽 · ':'')+label+'</span><strong class="awakening-name">'+esc(members[0].name)+'</strong><b class="awakening-title">'+awakeningCaption(kind)+'</b><small id="collection-followup">'+(scene.preview?'試看演出 · 分數與收藏進度不變':esc(k.name))+'</small></div>';
 }
 const playSrc=ultimateSrc?(window.mediaCache?window.mediaCache.src(ultimateSrc):ultimateSrc):'';
 const videoLayer=ultimateSrc?'<div class="awakening-video-wrap"><video class="awakening-ultimate-video" src="'+esc(playSrc)+'" data-source="'+esc(ultimateSrc)+'" playsinline preload="auto"></video><div class="awakening-video-vignette"></div></div><div class="awakening-whiteout" aria-hidden="true"></div>':'';
 const metaText=group?'第 '+(page+1)+' / '+Math.ceil(scene.participants.length/scene.perPage)+' 幕':'LV.'+levelOf(members[0]).level+' · '+(k.pool&&k.rank===2?'ULTIMATE':'AWAKENING');
 $('#collection-scene').innerHTML='<div class="awakening-world">'+awakeningArt(k)+'<div class="awakening-world-shade"></div></div>'+videoLayer+'<div class="awakening-aura"></div><div class="awakening-slash"></div><div class="awakening-cinema-bars"></div><div class="awakening-summon-star" aria-hidden="true">✦</div>'+content+'<div class="awakening-topline"><span class="awakening-hud-pill"><b class="awakening-hud-tier">'+esc(awakeningTierTag(k))+'</b>'+esc(k.name)+'</span><span class="awakening-hud-meta">'+metaText+'</span></div><button type="button" id="awakening-close" aria-label="略過演出">略過 ×</button><div class="awakening-progress"><i></i></div>';
 $('#awakening-close').onclick=()=>collectionEnd();
 if(ultimateSrc){
  const vid=awakeningOverlay.querySelector('.awakening-ultimate-video');
  const white=awakeningOverlay.querySelector('.awakening-whiteout');
  if(vid){
   let toWhiteAt=0,finishing=false;
   const startWhiteout=()=>{
    if(toWhiteAt||collectionScene!==scene)return;
    toWhiteAt=performance.now();
    white?.classList.add('to-white');
   };
   const finishWithWhiteout=()=>{
    if(finishing||collectionScene!==scene)return;
    finishing=true;
    startWhiteout();
    const wait=Math.max(0,200-(performance.now()-toWhiteAt));
    awakeningWhiteoutTimer=setTimeout(()=>{
     if(collectionScene!==scene)return;
     const next=scene.followup;
     awakeningFlashOut();
     collectionEnd();
     if(next)collectionPlay(next.members[0],next.kind,{participants:next.members});
    },wait);
   };
   const fallbackToVisual=()=>{
    if(collectionScene!==scene)return;
    scene.videoMode=false;
    scene.video=null;
    scene.finishVideo=null;
    scene.start=performance.now();
    scene.pageDuration=awakeningDurations[kind]||4400;
    scene.duration=scene.pageDuration;
    awakeningOverlay.classList.remove('awakening-has-video');
    vid.closest('.awakening-video-wrap')?.remove();
    white?.remove();
   };
   scene.video=vid;
   scene.videoLastTime=-1;
   scene.videoLastMove=performance.now();
   scene.videoStarted=false;
   scene.finishVideo=finishWithWhiteout;
   vid.muted=typeof audioEnabled!=='undefined'?!audioEnabled:false;
   vid.addEventListener('loadedmetadata',()=>{
    if(collectionScene===scene&&Number.isFinite(vid.duration)&&vid.duration>0){
     scene.pageDuration=Math.max(2000,Math.ceil(vid.duration*1000));
     scene.duration=scene.pageDuration;
    }
   },{once:true});
   vid.addEventListener('timeupdate',()=>{
    if(collectionScene===scene&&Number.isFinite(vid.duration)&&vid.duration>0&&vid.duration-vid.currentTime<=0.24)startWhiteout();
   });
   vid.addEventListener('ended',finishWithWhiteout,{once:true});
   vid.addEventListener('error',fallbackToVisual,{once:true});
   vid.play().catch(()=>{
    if(collectionScene!==scene)return;
    vid.muted=true;return vid.play();
   }).catch(fallbackToVisual);
  }
 }
 // Broken local portraits/art must not leave a broken-image icon over the ceremony.
 awakeningOverlay.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{
  if(img.classList.contains('avatar')){const fallback=document.createElement('span');fallback.className='avatar';fallback.textContent=[...img.alt][0]||'★';img.replaceWith(fallback)}else img.remove();
 },{once:true}));
 scene.page=page;scene.animations=awakeningOverlay.getAnimations({subtree:true});scene.animations.forEach(a=>{a.pause();a.currentTime=0});
}
function awakeningRenderAt(scene,elapsed){
 const page=Math.min(Math.ceil(scene.participants.length/scene.perPage)-1,Math.floor(Math.max(0,elapsed)/scene.pageDuration));
 if(page!==scene.page)awakeningMount(scene,page);
 const local=Math.max(0,elapsed-page*scene.pageDuration),p=local/scene.pageDuration;
 scene.animations.forEach(a=>a.currentTime=local);
 awakeningOverlay.style.opacity=String(scene.videoMode?Math.min(1,local/120):Math.min(1,local/150,(scene.pageDuration-local)/230));
 const progress=$('.awakening-progress i');
 if(progress){
  const frac=scene.videoMode&&scene.video&&Number.isFinite(scene.video.duration)&&scene.video.duration>0
   ?Math.max(0,1-scene.video.currentTime/scene.video.duration)
   :Math.max(0,1-elapsed/scene.duration);
  progress.style.transform='scaleX('+frac+')';
 }
 const rect=awakeningOverlay.getBoundingClientRect(),canvas=$('#collection-canvas'),w=rect.width,h=rect.height,d=Math.min(devicePixelRatio||1,1.25);
 if(!w||!h)return;
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
 if(!scene.videoMode)awakeningDraw(c,scene,w,h,local/1000,p,elapsed);
}
collectionTick=function(now){
 const scene=collectionScene;if(!scene)return;
 if(document.hidden||motionReduced()){collectionEnd();return}
 if(scene.videoMode&&scene.video){
  const v=scene.video,t=v.currentTime||0;
  if(t>0.05)scene.videoStarted=true;
  if(Math.abs(t-scene.videoLastTime)>0.01){
   scene.videoLastTime=t;
   scene.videoLastMove=now;
  }else if(!v.ended&&now-scene.videoLastMove>=(scene.videoStarted?8000:10000)){
   if(scene.finishVideo)scene.finishVideo();
   else collectionEnd();
   return;
  }
 }else if(now-scene.start>=scene.duration){
  const next=scene.followup;
  collectionEnd();
  if(next)collectionPlay(next.members[0],next.kind,{participants:next.members});
  return;
 }
 collectionRaf=requestAnimationFrame(collectionTick);
 if(now-collectionLastFrame<33)return;collectionLastFrame=now;awakeningRenderAt(scene,now-scene.start);
};
function awakeningSeed(i){const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)}
function awakeningStar(c,x,y,r,color,rotation=0){
 c.save();c.translate(x,y);c.rotate(rotation);c.fillStyle=color;c.beginPath();
 for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,rr=i%2?r*.24:r;i?c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):c.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}c.closePath();c.fill();c.restore();
}
function awakeningLightning(c,x1,y1,x2,y2,seedVal,color,alpha,width=2){
 c.save();c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=12;c.lineWidth=width;c.globalAlpha=alpha;
 c.beginPath();c.moveTo(x1,y1);
 const steps=6;
 for(let s=1;s<steps;s++){
  const f=s/steps,jitter=(awakeningSeed(seedVal+s*17)-.5)*28;
  const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1;
  c.lineTo(x1+dx*f+(-dy/len)*jitter,y1+dy*f+(dx/len)*jitter);
 }
 c.lineTo(x2,y2);c.stroke();c.restore();
}
function awakeningDraw(c,scene,w,h,t,p,elapsed){
 const rainbow=scene.kind==='rainbow',big=scene.kind==='big'||scene.kind==='wheel',group=scene.participants.length>1;
 const color=(skinOf(scene.participants[scene.page*scene.perPage])||scene.k).color;
 const portrait=h>w,short=Math.min(w,h),cx=group?w*.5:scene.kind==='small'&&!portrait?w*.27:w*.5,cy=group?h*.45:portrait?h*.38:h*.42;
 const fade=Math.max(0,Math.min(1,p*6,(1-p)*5));
 c.save();c.globalCompositeOperation='lighter';

 // 1. Three-beat cinematic choreography for Big / Wheel / Rainbow single-student scenes
 if((big||rainbow)&&!group){
  // Beat 1 (0 - 0.72s): Multi-layer rotating astral magic circle charge
  if(t<0.78){
   const charge=Math.sin(Math.min(1,t/0.72)*Math.PI);
   const baseR=short*(0.2+0.14*(t/0.72));
   c.save();c.translate(cx,cy);
   for(let ring=0;ring<3;ring++){
    c.save();c.rotate(t*(ring%2?-2.4:1.9)+ring*0.6);
    const rr=baseR*(0.68+ring*0.24);
    c.globalAlpha=charge*(0.65-ring*0.14);
    c.strokeStyle=ring===1?'#fff5cf':color;
    c.shadowColor=color;c.shadowBlur=18;c.lineWidth=ring===0?2.6:1.6;
    if(ring===2)c.setLineDash([10,8]);
    c.beginPath();c.arc(0,0,rr,0,Math.PI*2);c.stroke();
    c.setLineDash([]);
    // Inscribed sacred star polygon on ring 0
    if(ring===0){
     c.beginPath();
     for(let v=0;v<6;v++){
      const a1=v*Math.PI/3,a2=(v+2)*Math.PI/3;
      c.moveTo(Math.cos(a1)*rr,Math.sin(a1)*rr);
      c.lineTo(Math.cos(a2)*rr,Math.sin(a2)*rr);
     }
     c.stroke();
    }
    c.restore();
   }
   c.restore();
  }
  // Beat 2 (0.55 - 0.80s): 0.25s platinum-gold shockwave flash unveiling full artwork
  if(t>=0.52&&t<=0.84){
   const flash=Math.sin(((t-0.52)/0.32)*Math.PI);
   const g=c.createRadialGradient(cx,cy,0,cx,cy,Math.hypot(w,h)*0.68);
   g.addColorStop(0,'rgba(255,255,255,'+(flash*0.88)+')');
   g.addColorStop(0.32,'rgba(255,244,206,'+(flash*0.65)+')');
   g.addColorStop(0.68,color);
   g.addColorStop(1,'transparent');
   c.save();c.globalAlpha=flash*0.92;c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
  }
  // Opening impact flash + perimeter anime speedlines (leaves center clear for artwork)
  const impact=Math.max(0,1-t/.5);
  if(impact>0){
   const g=c.createRadialGradient(cx,cy,0,cx,cy,short*.72);
   g.addColorStop(0,'rgba(255,255,255,'+(impact*.55)+')');
   g.addColorStop(.35,color);
   g.addColorStop(1,'transparent');
   c.globalAlpha=impact*.75;c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  const rayCount=rainbow?44:34;
  for(let i=0;i<rayCount;i++){
   const ang=(i/rayCount)*Math.PI*2+awakeningSeed(i+5)*.08;
   const pulse=(t*1.6+awakeningSeed(i+19))%1;
   const r1=short*(.36+awakeningSeed(i+31)*.18+pulse*.1),r2=Math.hypot(w,h)*.74;
   c.globalAlpha=fade*(.1+Math.sin(pulse*Math.PI)*.24);
   c.strokeStyle=rainbow?'hsl('+((i*24+t*90)%360)+' 95% 78%)':(i%3?color:'#fff4d2');
   c.lineWidth=1+awakeningSeed(i+7)*2.4;
   c.beginPath();c.moveTo(cx+Math.cos(ang)*r1,cy+Math.sin(ang)*r1);c.lineTo(cx+Math.cos(ang)*r2,cy+Math.sin(ang)*r2);c.stroke();
  }
 }

 if(!big&&!rainbow){
  for(let i=0;i<56;i++){
   const q=(t*.34+awakeningSeed(i))%1,x=w*(q*1.35-.18),y=h*(.1+awakeningSeed(i+75)*.8)-Math.sin(q*Math.PI)*h*.1;
   c.globalAlpha=fade*Math.sin(q*Math.PI)*.75;c.strokeStyle=i%4?color:'#fff6da';c.lineWidth=i%3===0?2.5:1.2;
   c.beginPath();c.moveTo(x-26,y+8);c.lineTo(x,y);c.stroke();if(i%6===0)awakeningStar(c,x,y,5.5,color,t*.6);
  }
 }else if(big){
  // Double luminous shockwaves with neon bloom
  for(let j=0;j<3;j++){
   const q=Math.max(0,Math.min(1,(t-.08-j*.16)/1.05));if(q<=0||q>=1)continue;
   const ease=1-(1-q)**3,radius=short*(.15+ease*.85);
   c.save();c.globalAlpha=(1-q)*.85;c.strokeStyle=j===1?'#fff7d6':color;c.shadowColor=color;c.shadowBlur=18;c.lineWidth=(1-q)*9+1.5;
   c.beginPath();c.ellipse(cx,cy,radius,radius*.76,0,0,Math.PI*2);c.stroke();c.restore();
  }
  // Crackling energy arcs around portrait core
  if(!group){
   const arcStep=Math.floor(t*14);
   for(let a=0;a<6;a++){
    const ang=awakeningSeed(a+arcStep*11)*Math.PI*2,r0=short*.18,r1=short*(.27+awakeningSeed(a+arcStep*5)*.14);
    awakeningLightning(c,cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0,cx+Math.cos(ang+.28)*r1,cy+Math.sin(ang+.28)*r1,arcStep*23+a,a%2?'#fff8dc':color,fade*.7,1.8);
   }
  }
  // High-velocity diamond shards & sparks with motion trails
  for(let i=0;i<76;i++){
   const angle=awakeningSeed(i)*Math.PI*2,q=Math.max(0,t-.12),speed=130+awakeningSeed(i+90)*380;
   const dist=short*.16+q*speed,x=cx+Math.cos(angle)*dist,y=cy+Math.sin(angle)*dist*.72;
   const alpha=Math.max(0,1-q/2.4)*fade*.85;
   c.globalAlpha=alpha*.45;c.strokeStyle=i%3?color:'#fff6d1';c.lineWidth=1.8;
   c.beginPath();c.moveTo(x-Math.cos(angle)*18,y-Math.sin(angle)*13);c.lineTo(x,y);c.stroke();
   c.globalAlpha=alpha;awakeningStar(c,x,y,3+awakeningSeed(i+40)*6.5,i%3?color:'#fff8d6',angle+t*1.8);
  }
 }else{
  // Rainbow Overdrive: prismatic shockwave + orbiting luminous constellation rings + crystal bursts
  for(let j=0;j<2;j++){
   const q=Math.max(0,Math.min(1,(t-.06-j*.22)/1.15));if(q<=0||q>=1)continue;
   const radius=short*(.16+(1-(1-q)**3)*.95);
   c.save();c.globalAlpha=(1-q)*.85;c.strokeStyle=j?'#8ff0ff':'#ffd4ff';c.shadowColor='#d69bff';c.shadowBlur=22;c.lineWidth=(1-q)*10+1.5;
   c.beginPath();c.ellipse(cx,cy,radius,radius*.72,0,0,Math.PI*2);c.stroke();c.restore();
  }
  for(let j=0;j<3;j++){
   c.save();c.translate(cx,cy);c.rotate(t*(j%2?-.42:.34)+j*.9);c.scale(1.58,.54+j*.14);
   c.globalAlpha=fade*.5;c.strokeStyle=['#ffe084','#d49cff','#7aefff'][j];c.shadowColor=c.strokeStyle;c.shadowBlur=14;c.lineWidth=2.5;
   c.beginPath();c.arc(0,0,short*(.25+j*.06),0,Math.PI*2);c.stroke();
   const nx=Math.cos(t*2.4+j)*short*(.25+j*.06),ny=Math.sin(t*2.4+j)*short*(.25+j*.06);
   awakeningStar(c,nx,ny,7,'#ffffff',t*2);
   c.restore();
  }
  if(!group){
   const arcStep=Math.floor(t*15);
   for(let a=0;a<7;a++){
    const ang=awakeningSeed(a+arcStep*13)*Math.PI*2,r0=short*.19,r1=short*(.3+awakeningSeed(a+arcStep*7)*.16);
    awakeningLightning(c,cx+Math.cos(ang)*r0,cy+Math.sin(ang)*r0,cx+Math.cos(ang+.3)*r1,cy+Math.sin(ang+.3)*r1,arcStep*19+a,'hsl('+((a*52+t*140)%360)+' 95% 80%)',fade*.72,2);
   }
  }
  const power=scene.stage>=3?1:.65;
  for(let burst=0;burst<4;burst++){
   const age=t-(.18+burst*.34);if(age<0||age>2.9)continue;
   const bx=w*(burst%2?.84:.16),by=h*(burst<2?.24:.66);
   for(let i=0;i<34*power;i++){
    const angle=i/34*Math.PI*2,speed=(75+awakeningSeed(i+burst*70)*210)*power;
    const x=bx+Math.cos(angle)*age*speed,y=by+Math.sin(angle)*age*speed+age*age*24;
    const hue=(i*28+burst*75+t*60)%360,alpha=Math.max(0,1-age/2.9)*fade*.85;
    c.globalAlpha=alpha*.45;c.strokeStyle='hsl('+hue+' 95% 80%)';c.lineWidth=1.5;
    c.beginPath();c.moveTo(x-Math.cos(angle)*14,y-Math.sin(angle)*14);c.lineTo(x,y);c.stroke();
    c.globalAlpha=alpha;awakeningStar(c,x,y,2.8+awakeningSeed(i+22)*5,'hsl('+hue+' 95% 82%)',age*2+i);
   }
  }
 }
 // Rising radiant embers / stardust field
 for(let i=0;i<40;i++){
  const x=awakeningSeed(i+710)*w,y=((awakeningSeed(i+190)-t*.06)%1+1)%1*h;
  c.globalAlpha=fade*(.18+.35*(.5+.5*Math.sin(t*2.6+i)));c.fillStyle=i%3?color:'#fff9e2';
  c.beginPath();c.arc(x,y,1.2+awakeningSeed(i+44)*2.4,0,Math.PI*2);c.fill();
 }
 for(const pulse of scene.pulses){const q=(scene.start+elapsed-pulse.at)/750;if(q<0||q>1)continue;c.globalAlpha=(1-q)*.6;c.strokeStyle=pulse.color;c.lineWidth=4.5;c.beginPath();c.arc(cx,cy,q*Math.max(w,h)*.8,0,Math.PI*2);c.stroke()}
 c.restore();
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&collectionScene){e.preventDefault();collectionEnd()}});
// The existing full-screen button remains an explicit user action; no forced mode changes.
$('#fullscreen').onclick=async()=>{
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);return}
  const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;
  if(!request)throw Error('unsupported');await request.call(root);
 }catch{toast('此瀏覽器未能隱藏網址列；iPad 可用 Safari「分享 → 加入主畫面」，再由主畫面開啟。')}
};
