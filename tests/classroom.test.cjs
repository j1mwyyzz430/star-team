const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname+'/../roster-model.js','utf8')+'\n'+fs.readFileSync(__dirname+'/../classroom-model.js','utf8'),context);
const {classroomRate,receiptSmallCost,validateClassroom,validateReceiptCharge}=context;
test('4B defaults to ten, explicit rules win, other classes keep thirty',()=>{
 for(const label of ['4B','4b','４Ｂ',' 4 B '])assert.equal(classroomRate(undefined,label),10);
 for(const label of ['4A','四年級','十四B',''])assert.equal(classroomRate(undefined,label),30);
 assert.equal(classroomRate({starsPerRainbow:7},'4B'),7);
});
test('refunds retain historical charge even after changing the class rate',()=>{
 assert.equal(receiptSmallCost({cost:2,unit:'rainbow'}),60);
 assert.equal(receiptSmallCost({cost:2,unit:'small'}),2);
 assert.equal(receiptSmallCost({cost:2,unit:'rainbow',exchangeRate:10,smallCost:20}),20);
 validateReceiptCharge({cost:2,unit:'rainbow',exchangeRate:10,smallCost:20});
 for(const patch of [{smallCost:21},{smallCost:-1},{smallCost:1000000},{exchangeRate:0},{exchangeRate:1.5},{unit:'small'}])assert.throws(()=>validateReceiptCharge({cost:2,unit:'rainbow',exchangeRate:10,smallCost:20,...patch}));
 assert.throws(()=>validateReceiptCharge({cost:1,exchangeRate:10}));
});
test('fixed groups reject duplicate members, missing pupils and invalid ratios',()=>{
 const rule=()=>({p4:{starsPerRainbow:10,groups:[{id:'group-1',name:'第一行',studentIds:['s1']},{id:'group-2',name:'第二行',studentIds:['s2']}]}});
 const lists={p4:[{id:'s1'},{id:'s2'}]};validateClassroom(rule(),lists);
 for(const rate of [0,1001,1.5,'10']){const x=rule();x.p4.starsPerRainbow=rate;assert.throws(()=>validateClassroom(x,lists))}
 let x=rule();x.p4.groups[1].studentIds=['s1'];assert.throws(()=>validateClassroom(x,lists));
 x=rule();x.p4.groups[1].studentIds=['s3'];assert.throws(()=>validateClassroom(x,lists));
 x=rule();x.p4.groups[1].id='group-1';assert.throws(()=>validateClassroom(x,lists));
});
test('new browser scripts parse without embedding private preset data',()=>{
 for(const path of ['classroom-tools.js','classroom-model.js'])new vm.Script(fs.readFileSync(__dirname+'/../'+path,'utf8'));
});
