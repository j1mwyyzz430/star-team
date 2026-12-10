'use strict';
// Local IndexedDB snapshot cache for instant startup (Stale-While-Revalidate).
// Scoped by backend URL and cleared on "forget this device's login".
let stateCacheDBPromise;
function stateCacheDB(){
 return stateCacheDBPromise??=new Promise((resolve,reject)=>{
  if(typeof indexedDB==='undefined')return reject(Error('no indexedDB'));
  const req=indexedDB.open('star-team-cache-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('snapshots',{keyPath:'url'});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
async function readStateCache(url){
 if(!url)return null;
 try{
  const db=await stateCacheDB();
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('snapshots','readonly'),r=tx.objectStore('snapshots').get(url);
   r.onsuccess=()=>resolve(r.result||null);
   r.onerror=()=>reject(r.error);
  });
 }catch{return null}
}
function writeStateCache(url,snapshot){
 if(!url||!snapshot||!snapshot.rosters)return;
 stateCacheDB().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction('snapshots','readwrite');
  tx.objectStore('snapshots').put({
   url,
   version:snapshot.version,
   rosters:snapshot.rosters,
   extras:snapshot.extras,
   capabilities:snapshot.capabilities,
   savedAt:Date.now()
  });
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error);
 })).catch(()=>{});
}
function clearStateCache(url){
 if(!url)return;
 stateCacheDB().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction('snapshots','readwrite');
  tx.objectStore('snapshots').delete(url);
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error);
 })).catch(()=>{});
}
