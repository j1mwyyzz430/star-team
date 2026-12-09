'use strict';
(() => {
 let index = 0, pending = null, busy = false, revealTimer;
 const dialog = $('#pool-dialog'), select = $('#pool-student');
 const pool = () => cardPools[index];
 const student = () => students.find(s => s.id === select.value);
 const remaining = s => pool().cards.filter(c => !s?.poolCards?.includes(c.id));
 const weight = c => poolWeights[c.rank];
 function renderPool() {
  if ($('#pools').hidden) return;
  const old = select.value;
  select.replaceChildren(...students.map(s => new Option(s.name, s.id)));
  if (students.some(s => s.id === old)) select.value = old;
  const s = student(), theme = pool(), left = remaining(s);
  const top = theme.cards.find(c => c.rank === 2);
  const total = left.reduce((sum,c) => sum + weight(c), 0);
  $('#pool-hero').style.setProperty('--cover', 'url("'+new URL(poolCatalog.get(top.id).artwork, document.baseURI).href+'")');
  $('#pool-hero').style.setProperty('--accent', theme.color);
  $('#pool-index').textContent = '主題卡池  ' + (index+1) + ' / ' + cardPools.length;
  $('#pool-name').textContent = theme.name;
  $('#pool-feature').textContent = '傳說 ✦ ' + top.name;
  $('#pool-wallet').textContent = s ? s.name+' · 可用 '+bigStarBalance(s)+' 顆大星星 · 已收藏 '+(5-left.length)+'/5' : '此班尚未有學生';
  $('#pool-hint').textContent = !left.length ? '已集齊此系列，可免費換裝。' : starsPerRainbow() !== 30 ? '此班的兌換規則沒有大星星。' : '每抽必得新卡。下方顯示今次抽中各款的機率。';
  $('#pool-draw').disabled = busy || !loaded || conflict || !s?.present || !bigStarBalance(s) || !left.length;
  $('#pool-list').innerHTML = [...theme.cards].sort((a,b) => b.rank-a.rank).map(c => {
   const owned = s?.poolCards?.includes(c.id), equipped = s?.poolEquipped === c.id;
   return '<article class="pool-item rank-'+c.rank+'"><img src="'+poolCatalog.get(c.id).artwork+'" alt=""><div><small>'+poolRanks[c.rank]+' · '+(owned?'已收藏':Number((weight(c)*100/total).toFixed(1))+'%')+'</small><strong>'+esc(c.name)+'</strong>'+(owned?'<button data-pool-equip="'+c.id+'" '+(equipped||busy||!loaded||conflict?'disabled':'')+'>'+(equipped?'✓ 使用中':'免費裝備')+'</button>':'')+'</div></article>';
  }).join('');
 }
 window.renderCardPools = renderPool;
 $('[data-tab="pools"]').addEventListener('click', renderPool);
 select.onchange = renderPool;
 function move(step) { index = (index+step+cardPools.length)%cardPools.length; renderPool(); }
 $('#pool-prev').onclick = () => move(-1);
 $('#pool-next').onclick = () => move(1);
 let start;
 $('#pool-hero').addEventListener('touchstart', e => {start=e.touches.length===1?e.touches[0]:null;}, {passive:true});
 $('#pool-hero').addEventListener('touchend', e => {
  if (!start) return;
  const end=e.changedTouches[0], dx=end.clientX-start.clientX, dy=end.clientY-start.clientY;
  start=null;
  if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4) move(dx<0?1:-1);
 }, {passive:true});
 function equip(s,id) {
  if (!s?.poolCards?.includes(id) || !usable()) return false;
  if (!commit(() => {rememberEquippedMecha(s);s.theme='default';s.poolEquipped=id;})) return false;
  drawWheel();
  if(winner===s.id) showWinnerSkin(s);
  toast(s.name+' 已裝備「'+poolCatalog.get(id).name+'」。');
  return true;
 }
 $('#pool-list').onclick = e => {
  const b=e.target.closest('[data-pool-equip]');
  if(b) equip(student(),b.dataset.poolEquip);
 };
 function showActions(close,confirm) {
  $('#pool-close').textContent=close; $('#pool-confirm').textContent=confirm;
  $('#pool-close').hidden=!close; $('#pool-confirm').hidden=!confirm;
 }
 $('#pool-draw').onclick = () => {
  if (busy || !rewardReady()) return;
  const s=student();
  if (!s?.present || !bigStarBalance(s) || !remaining(s).length) return;
  pending={grade,id:s.id,index,phase:'confirm'};
  dialog.dataset.phase='confirm'; $('#pool-prize').hidden=true;
  $('#pool-title').textContent=pool().name;
  $('#pool-message').textContent=s.name+' 將花費 1 顆大星星抽一張新卡。';
  showActions('取消','確定抽卡'); dialog.showModal();
 };
 function reveal() {
  clearTimeout(revealTimer);
  pending.phase='result'; dialog.dataset.phase='result';
  const card=poolCatalog.get(pending.card);
  $('#pool-prize').hidden=false; $('#pool-title').textContent=card.name;
  $('#pool-message').textContent=poolRanks[card.rank]+' · 已加入'+pending.name+'的收藏';
  showActions('完成','立即裝備'); tone(card.rank===2?1:0);
 }
 $('#pool-confirm').onclick=async () => {
  if(!pending) return;
  const s=student();
  if(pending.grade!==grade || pending.index!==index || pending.id!==s?.id) return;
  if(pending.phase==='result'){if(equip(s,pending.card))dialog.close();return;}
  if(pending.phase!=='confirm'||busy||!rewardReady())return;
  const left=remaining(s);
  if(!s.present||!bigStarBalance(s)||!left.length){dialog.close();return;}
  let ticket=Math.random()*left.reduce((sum,c)=>sum+weight(c),0);
  const card=left.find(c=>(ticket-=weight(c))<0) || left.at(-1);
  busy=true; pending.phase='saving';
  showActions('',''); $('#pool-message').textContent='正在儲存抽卡結果…';
  if(!commit(()=>{s.xp??=s.score;s.score-=10;(s.poolCards??=[]).push(card.id);})){busy=false;dialog.close();return;}
  clearTimeout(saveTimer); await flush();
  if(dirty||syncError||conflict){
   dialog.dataset.phase='error'; $('#pool-message').textContent='尚未確認儲存。請先處理頁頂的同步提示。';
   pending.phase='error'; showActions('關閉','');return;
  }
  Object.assign(pending,{phase:'opening',card:card.id,name:s.name});
  $('#pool-prize').src=poolCatalog.get(card.id).artwork;
  dialog.style.setProperty('--reveal',['#97d7ff','#cca2ff','#ffda78'][card.rank]);
  dialog.dataset.phase='opening'; $('#pool-title').textContent='星紋解封';
  $('#pool-message').textContent=''; showActions('跳過動畫','');
  if(motionReduced())reveal(); else revealTimer=setTimeout(reveal,1600);
 };
 $('#pool-close').onclick=()=>{if(pending?.phase==='opening')reveal();else dialog.close();};
 dialog.addEventListener('cancel',e=>{if(pending?.phase==='saving')e.preventDefault();});
 dialog.addEventListener('close',()=>{clearTimeout(revealTimer);pending=null;busy=false;renderPool();});
})();
