'use strict';
// Pure currency/group helpers; the existing Apps Script state preserves these fields.
// No student or seating data lives here.
function classroomRate(rule, name='') {
 return rule?.starsPerRainbow ?? (/^4b$/i.test(String(name).normalize('NFKC').replace(/\s/g,'')) ? 10 : 30);
}
function receiptSmallCost(receipt) {
 // Receipts made before configurable rates always used 30, even if the class now uses 10.
 return receipt.smallCost ?? receipt.cost * (receipt.unit === 'small' ? 1 : 30);
}
function validateClassroom(settings, lists) {
 if(settings===undefined)return;
 if(!settings||typeof settings!=='object'||Array.isArray(settings)||Object.keys(settings).length>30)throw Error('班別集星及分組設定不正確');
 for(const [classId,rule] of Object.entries(settings)){
  if(!validClassId(classId)||!rule||typeof rule!=='object'||Array.isArray(rule)||!Number.isInteger(rule.starsPerRainbow)||rule.starsPerRainbow<1||rule.starsPerRainbow>1000||!Array.isArray(rule.groups)||rule.groups.length>30)throw Error('每顆彩星須用 1–1000 顆小星星；每班最多 30 組');
  const ids=new Set(),members=new Set();
  for(const group of rule.groups){
   if(!group||typeof group.id!=='string'||!/^[\w-]{1,80}$/.test(group.id)||ids.has(group.id)||typeof group.name!=='string'||!group.name.trim()||group.name.length>30||!Array.isArray(group.studentIds)||group.studentIds.length>100)throw Error('固定分組資料不正確');
   ids.add(group.id);
   for(const id of group.studentIds){
    if(!validStudentId(id)||members.has(id))throw Error('每位學生只可編入一個固定小組');
    if(lists?.[classId]&&!lists[classId].some(s=>s.id===id))throw Error('分組包含不存在的學生');
    members.add(id);
   }
  }
 }
}
function validateReceiptCharge(receipt){
 if(receipt.smallCost!==undefined&&(!Number.isSafeInteger(receipt.smallCost)||receipt.smallCost<0||receipt.smallCost>999999||receipt.unit!=='rainbow'||!Number.isInteger(receipt.exchangeRate)||receipt.exchangeRate<1||receipt.exchangeRate>1000||receipt.smallCost!==receipt.cost*receipt.exchangeRate))throw Error('兌換紀錄的實際扣星不正確');
 if(receipt.exchangeRate!==undefined&&receipt.smallCost===undefined)throw Error('兌換紀錄缺少實際扣星');
}
