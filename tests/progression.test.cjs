const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const collection=fs.readFileSync(__dirname+'/../skins/collection-v5.js','utf8');
const ctx=vm.createContext({});
const names=['xpAtLevel','levelOf','skinOf','skinUnlockXp','skinUnlockLabel','canEquip','validMechaUnlocks','bigStarBalance','levelMarkup'];
function declaration(name){
 const firstLine=html.match(new RegExp('^function '+name+'\\(.*$', 'm'))[0];
 if(!firstLine.endsWith('{'))return firstLine;
 const start=html.indexOf(firstLine);
 return html.slice(start,html.indexOf('\n}',start)+2);
}
vm.runInContext(html.match(/const skins=\[.*?\];/)[0]+'\n'+names.map(declaration).join('\n')+'\n'+collection.split('const collectionOldLayer')[0],ctx);
const evaluate=code=>vm.runInContext(code,ctx);

test('levels 1–100 retain every existing XP boundary; progression continues beyond 100',()=>{
 for(let l=1;l<=100;l++){
  const n=l-1,oldXp=3*n+Math.floor(n*n*.34);
  assert.equal(ctx.xpAtLevel(l),oldXp);
  assert.equal(ctx.levelOf({xp:oldXp}).level,l);
  if(l>1)assert.equal(ctx.levelOf({xp:oldXp-1}).level,l-1);
 }
 assert.equal(ctx.xpAtLevel(100),3629);
 assert.equal(ctx.xpAtLevel(101),3700);
 for(const l of [101,102,110,150,1000,17000]){
  const xp=ctx.xpAtLevel(l),value=ctx.levelOf({xp});
  assert.equal(value.level,l);assert.equal(value.progress,0);
  assert.equal(value.next,ctx.xpAtLevel(l+1));
  assert.equal(ctx.levelOf({xp:xp-1}).level,l-1);
 }
 for(const xp of [3629,3699,4029,4829,6229,99999999]){
  const l=ctx.levelOf({xp});assert(ctx.xpAtLevel(l.level)<=xp&&l.next>xp);
  assert(l.progress>=0&&l.progress<100);
 }
 const legacy={score:5000};assert.equal(ctx.levelOf(legacy).level,ctx.levelOf({xp:5000}).level);
 assert(!ctx.levelMarkup({xp:5000}).includes('Lv.100'));
});

test('all 18 beast awakenings unlock at exactly Lv.100, preserving lower-level skin access',()=>{
 evaluate(`for(const k of collectionBeasts){
  if(collectionStage({xp:3628},k)!==0||collectionStage({xp:3629},k)!==3)throw Error(k.id);
  if(!canEquip({xp:3629},k))throw Error('beast not equippable');
 }`);
 assert.equal(evaluate('collectionBeasts.length'),18);
 assert.equal(evaluate('collectionRoad.filter(m=>m.xp===3629).length'),54);
 assert.equal(evaluate("collectionNext({xp:3629}).xp"),ctx.xpAtLevel(120));
 assert.equal(evaluate("collectionCanPlay({theme:'default',xp:10000})"),false);
 assert.equal(evaluate("collectionCanPlay({theme:'t1-flare',xp:10000})"),false);
 assert.equal(evaluate("canEquip({xp:xpAtLevel(8)},skins.find(k=>k.id==='t0-inferno'))"),true);
});

test('uploaded beast videos unlock at Lv.120 and unavailable videos remain static',()=>{
 const beasts=evaluate("collectionBeasts.filter(k=>k.clips?.includes('idle'))");
 assert.deepEqual(Array.from(beasts,k=>k.id).sort(),['t0-genesis','t0-inferno','t0-lunar','t0-rainbow']);
 for(const k of beasts){
  assert(!ctx.collectionMotionUnlocked({xp:ctx.xpAtLevel(120)-1},k));
  assert(ctx.collectionMotionUnlocked({xp:ctx.xpAtLevel(120)},k));
 }
 assert.equal(evaluate("collectionMotionUnlocked({theme:'t0-glacier',xp:xpAtLevel(120)})"),false);
});

test('one unconverted big star buys each mecha and previously equipped mecha are owned',()=>{
 const mechas=evaluate("skins.filter(k=>k.series==='mecha')");
 for(const k of mechas){
  assert.equal(k.bigStarCost,1);
  assert(!ctx.canEquip({xp:10000},k));
  assert(!ctx.canEquip({theme:k.id,xp:10000,mechaUnlocks:[]},k));
  assert(ctx.canEquip({theme:k.id,xp:0},k));
  assert(ctx.canEquip({xp:0,mechaUnlocks:[k.id]},k));
  assert.equal(ctx.collectionStage({xp:0,mechaUnlocks:[k.id]},k),3);
  assert(ctx.validMechaUnlocks([k.id]));
 }
 assert(!ctx.validMechaUnlocks(['m1-rail','m1-rail']));
 assert.equal(ctx.bigStarBalance({score:39},30),0);
 assert.equal(ctx.bigStarBalance({score:40},30),1);
 assert.equal(ctx.bigStarBalance({score:40},10),0);
 assert.equal(evaluate('collectionNext({xp:6229})'),undefined);
});
