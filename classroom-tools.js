'use strict';
// Configuration lives beside scores in the existing versioned Google state.
let fixedDraft=[],seatingDraft=null;
function ensureClassroom(){
 extras.classroom??={};
 return extras.classroom[grade]??=( {starsPerRainbow:starsPerRainbow(),groups:[]} );
}
function pruneClassroom(){
 for(const [g,rule] of Object.entries(extras.classroom||{})){
  if(!rosters[g]){delete extras.classroom[g];continue}
  const ids=new Set(rosters[g].map(s=>s.id));
  rule.groups.forEach(group=>group.studentIds=group.studentIds.filter(id=>ids.has(id)));
 }
}
function fixedGroups(){return extras.classroom?.[grade]?.groups||[]}
function classroomEditable(){return usable()&&Object.hasOwn(rosters,grade)}
function starProgressMarkup(rate){return rate===30?'<span>★ 10 顆小星星 → 1 顆大星星</span><span>⭐ 3 顆大星星 → 1 顆彩色星星</span>':'<span>★ '+rate+' 顆小星星 → 1 顆彩色星星</span>'}
function renderClassroom(){
 $('#star-legend').innerHTML=starProgressMarkup(starsPerRainbow());
 const blocked=!loaded||conflict||!Object.hasOwn(rosters,grade);
 $('#manage-fixed-groups').disabled=blocked;$('#import-seating').disabled=blocked;
 $('#fixed-groups').innerHTML=fixedGroups().map(group=>{
  const members=group.studentIds.map(id=>students.find(s=>s.id===id)).filter(Boolean),eligible=members.filter(s=>s.present&&s.score<999999);
  return '<article class="group fixed-group"><h3>'+esc(group.name)+'</h3><p class="small">'+members.length+' 人 · 本次加分 '+eligible.length+' 人</p><div class="fixed-members">'+members.map(s=>'<span class="pill '+(!s.present?'member-absent':'')+'">'+avatar(s)+esc(s.name)+(!s.present?'（缺席）':'')+'</span>').join('')+'</div><button class="primary" data-fixed-add="'+group.id+'" '+(blocked||!eligible.length?'disabled':'')+'>整組 +1 ★</button></article>';
 }).join('')||'<p class="small">尚未設定固定分組。按「設定固定分組」，依座位或教學需要編組。</p>';
}
$('#fixed-groups').onclick=e=>{
 const b=e.target.closest('[data-fixed-add]');if(!b||b.disabled)return;
 const group=fixedGroups().find(g=>g.id===b.dataset.fixedAdd);if(!group)return;
 const ids=[...new Set(group.studentIds)].filter(id=>students.some(s=>s.id===id&&s.present&&s.score<999999));
 if(ids.length)add(ids);
};
$('#settings-dialog .dialog-head').insertAdjacentHTML('afterend',`
<form id="class-rate-form" class="class-rate-panel"><h3 id="class-rate-title"></h3><label class="field">幾顆小星星換 1 顆彩色星星？<input id="class-star-rate" type="number" min="1" max="1000" step="1" required inputmode="numeric"></label><p class="small" id="class-rate-preview"></p><p class="small">新比例會按現有可用小星星重新計算彩星；不清除分數，不改已有經驗。禮物退款按購買時實際支付的小星星計算。</p><button class="primary">儲存本班比例</button></form>`);
const previousSettingsOpen=$('#settings').onclick;
$('#settings').onclick=()=>{
 previousSettingsOpen();$('#class-rate-title').textContent=(grades[grade]||'尚未選擇班別')+' · 集星規則';
 $('#class-star-rate').value=starsPerRainbow();$('#class-rate-form button').disabled=!loaded||conflict||!Object.hasOwn(rosters,grade);updateRatePreview();
};
function updateRatePreview(){
 const rate=Number($('#class-star-rate').value);
 $('#class-rate-preview').textContent=Number.isInteger(rate)&&rate>=1&&rate<=1000?rate+' 顆小星星 → 1 顆彩星；例如 '+(rate*2+1)+' 顆可用小星星 = '+Math.floor((rate*2+1)/rate)+' 顆彩星，餘 '+((rate*2+1)%rate)+' 顆小星星。':'請輸入 1–1000 的整數。';
}
$('#class-star-rate').oninput=updateRatePreview;
$('#class-rate-form').onsubmit=e=>{
 e.preventDefault();if(!classroomEditable())return;const rate=Number($('#class-star-rate').value);
 if(!Number.isInteger(rate)||rate<1||rate>1000)return toast('請輸入 1–1000 的整數。');
 if(rate!==starsPerRainbow()&&!confirm('把「'+grades[grade]+'」改成 '+rate+' 顆小星星換 1 顆彩星？\n現有小星星及經驗不變，彩星數會依新比例重算。'))return;
 if(commit(()=>ensureClassroom().starsPerRainbow=rate)){$('#settings-dialog').close();toast('本班集星比例已更新，正在儲存。')}
};
document.body.insertAdjacentHTML('beforeend',`
<dialog id="fixed-groups-dialog" aria-labelledby="fixed-groups-title"><div class="dialog-head"><h2 id="fixed-groups-title">設定固定分組</h2><button class="close" data-classroom-close aria-label="關閉">×</button></div><p class="small">每位學生可編入一組；缺席同學保留座位，加分時自動略過。儲存不會改分數。</p><div id="fixed-group-names"></div><button id="new-fixed-group">＋ 新增一組／一行</button><div id="fixed-assignments" class="assignment-list"></div><button id="save-fixed-groups" class="primary">儲存固定分組</button></dialog>
<dialog id="seating-dialog" aria-labelledby="seating-title"><div class="dialog-head"><h2 id="seating-title">核對座位分組</h2><button class="close" data-classroom-close aria-label="關閉">×</button></div><p id="seating-summary"></p><p class="small">請核對每個座位對應的現有學生。未配對的座位須手動選擇；不會新增學生或覆蓋分數、照片。</p><div id="seating-matches" class="assignment-list"></div><p id="seating-status" role="status"></p><button id="apply-seating" class="primary">套用至本班</button></dialog>`);
$$('[data-classroom-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function renderFixedEditor(){
 $('#fixed-group-names').innerHTML=fixedDraft.map((g,i)=>'<div class="row group-name-row"><label>組名 <input data-group-name="'+i+'" value="'+esc(g.name)+'" maxlength="30"></label><button data-remove-fixed="'+i+'" class="danger">移除此組</button></div>').join('');
 $('#new-fixed-group').disabled=fixedDraft.length>=30;
 $('#fixed-assignments').innerHTML=students.map(s=>'<label class="assignment">'+avatar(s)+'<span>'+esc(s.name)+(!s.present?'（缺席）':'')+'</span><select data-assign-student="'+s.id+'" aria-label="'+esc(s.name)+'的組別"><option value="">未分組</option>'+fixedDraft.map(g=>'<option value="'+g.id+'" '+(g.studentIds.includes(s.id)?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>').join('');
}
$('#manage-fixed-groups').onclick=()=>{
 if(!classroomEditable())return;fixedDraft=copy(fixedGroups());$('#fixed-groups-title').textContent=grades[grade]+' · 固定分組';renderFixedEditor();$('#fixed-groups-dialog').showModal();
};
$('#new-fixed-group').onclick=()=>{if(fixedDraft.length>=30)return;fixedDraft.push({id:crypto.randomUUID(),name:'第 '+(fixedDraft.length+1)+' 組',studentIds:[]});renderFixedEditor()};
$('#fixed-group-names').oninput=e=>{
 const input=e.target.closest('[data-group-name]');if(!input)return;const group=fixedDraft[Number(input.dataset.groupName)];group.name=input.value;
 $$('#fixed-assignments option').filter(o=>o.value===group.id).forEach(o=>o.textContent=group.name);
};
$('#fixed-group-names').onclick=e=>{const b=e.target.closest('[data-remove-fixed]');if(!b)return;fixedDraft.splice(Number(b.dataset.removeFixed),1);renderFixedEditor()};
$('#fixed-assignments').onchange=e=>{
 const select=e.target.closest('[data-assign-student]');if(!select)return;
 fixedDraft.forEach(g=>g.studentIds=g.studentIds.filter(id=>id!==select.dataset.assignStudent));
 fixedDraft.find(g=>g.id===select.value)?.studentIds.push(select.dataset.assignStudent);
};
$('#save-fixed-groups').onclick=()=>{
 if(!classroomEditable())return;
 fixedDraft.forEach(g=>g.name=g.name.trim());
 try{validateClassroom({[grade]:{starsPerRainbow:starsPerRainbow(),groups:fixedDraft}},rosters)}catch(e){return toast(e.message)}
 if(commit(()=>ensureClassroom().groups=copy(fixedDraft))){$('#fixed-groups-dialog').close();toast('固定分組已更新，正在儲存。')}
};
// Private presets contain aliases only. Resolve them to this class's permanent IDs before saving.
function seatingNameKey(s){return String(s).normalize('NFKC').replace(/\s/g,'').toLocaleLowerCase()}
function prepareSeating(data){
 if(data?.format!=='star-team-seating-v1'||typeof data.className!=='string'||seatingNameKey(data.className)!==seatingNameKey(grades[grade]))throw Error('檔案班別與目前選擇不同，請先切換正確班別。');
 if(!Number.isInteger(data.starsPerRainbow)||data.starsPerRainbow<1||data.starsPerRainbow>1000||!Array.isArray(data.groups)||!data.groups.length||data.groups.length>30)throw Error('座位分組檔案格式不正確');
 let total=0;
 const groups=data.groups.map(g=>{
  if(typeof g.name!=='string'||!g.name.trim()||g.name.length>30||!Array.isArray(g.members)||g.members.length>100)throw Error('座位小組格式不正確');
  return {id:crypto.randomUUID(),name:g.name.trim(),members:g.members.map(member=>{
   if(++total>100)throw Error('座位最多 100 個');
   const aliases=Array.isArray(member)?member:[member];
   if(!aliases.length||aliases.length>5||aliases.some(n=>typeof n!=='string'||!n.trim()||n.length>60))throw Error('座位姓名格式不正確');
   const matches=students.filter(s=>aliases.some(n=>seatingNameKey(n)===seatingNameKey(s.name)));
   return {label:aliases.join(' / '),studentId:matches.length===1?matches[0].id:''};
  })};
 });
 return {classId:grade,rate:data.starsPerRainbow,groups};
}
$('#import-seating').onclick=()=>{if(classroomEditable())$('#seating-file').click()};
$('#seating-file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;const forClass=grade;
 try{
  if(file.size>100000)throw Error('座位檔案太大');const data=JSON.parse(await file.text());
  if(forClass!==grade||!classroomEditable())return;
  seatingDraft=prepareSeating(data);
  $('#seating-summary').textContent=grades[grade]+' · '+seatingDraft.groups.length+' 組 · '+seatingDraft.rate+' 顆小星星換 1 顆彩星。套用後取代本班原有固定分組。';
  $('#seating-matches').innerHTML=seatingDraft.groups.map((g,i)=>'<h3>'+esc(g.name)+'</h3>'+g.members.map((m,j)=>'<label class="assignment"><span>'+esc(m.label)+'</span><select data-seat-group="'+i+'" data-seat-member="'+j+'"><option value="">請配對現有學生</option><option value="-">此座位不加入</option>'+students.map(s=>'<option value="'+s.id+'" '+(s.id===m.studentId?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>').join('')).join('');
  updateSeatingStatus();$('#seating-dialog').showModal();
 }catch(err){toast('座位檔案未套用：'+err.message)}finally{e.target.value=''}
};
function seatingIssue(){
 if(!seatingDraft||seatingDraft.classId!==grade)return '請重新匯入本班座位。';
 const members=seatingDraft.groups.flatMap(g=>g.members),chosen=members.filter(m=>m.studentId&&m.studentId!=='-');
 if(members.some(m=>!m.studentId))return '還有座位未配對，請選擇學生或「此座位不加入」。';
 if(chosen.some(m=>!students.some(s=>s.id===m.studentId)))return '學生名單已改動，請重新匯入。';
 if(new Set(chosen.map(m=>m.studentId)).size!==chosen.length)return '同一位學生被安排了兩個座位，請修正。';
 if(!chosen.length)return '請至少配對一位學生。';
 return '';
}
function updateSeatingStatus(){const issue=seatingIssue(),assigned=seatingDraft.groups.flatMap(g=>g.members).filter(m=>m.studentId&&m.studentId!=='-').length;$('#seating-status').textContent=issue||'已配對 '+assigned+' 人；其餘 '+(students.length-assigned)+' 人維持未分組。請核對後套用。';$('#apply-seating').disabled=!!issue}
$('#seating-matches').onchange=e=>{const select=e.target.closest('[data-seat-member]');if(!select)return;seatingDraft.groups[Number(select.dataset.seatGroup)].members[Number(select.dataset.seatMember)].studentId=select.value;updateSeatingStatus()};
$('#apply-seating').onclick=()=>{
 if(!classroomEditable())return;const issue=seatingIssue();if(issue)return toast(issue);
 const rule={starsPerRainbow:seatingDraft.rate,groups:seatingDraft.groups.map(g=>({id:g.id,name:g.name,studentIds:g.members.filter(m=>m.studentId!=='-').map(m=>m.studentId)}))};
 try{validateClassroom({[grade]:rule},rosters)}catch(e){return toast(e.message)}
 if(!confirm('套用至「'+grades[grade]+'」：'+rule.groups.length+' 組，'+rule.starsPerRainbow+' 顆小星星換 1 顆彩星？\n現有小星星、經驗及照片不變；本頁可撤銷。'))return;
 if(commit(()=>{extras.classroom??={};extras.classroom[grade]=rule})){$('#seating-dialog').close();toast('座位分組已套用，正在儲存。')}
};
renderClassroom();
