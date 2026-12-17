(()=>{'use strict';
 const el=document.getElementById('uniqueVisitors');
 if(!el)return;
 const key='pain:visitor:v1',cacheKey='pain:visitorCount:v1',maxAge=5*60*1000;
 function show(count){
  if(!Number.isSafeInteger(count)||count<0)return;
  el.textContent=count.toLocaleString('fr-FR')+' visiteur'+(count===1?' unique':'s uniques');
  el.hidden=false;
 }
 async function load(){
  try{
   let id=localStorage.getItem(key);
   if(!id){id=crypto.randomUUID();localStorage.setItem(key,id);}
   let cache=null;
   try{cache=JSON.parse(localStorage.getItem(cacheKey)||'null');}catch(e){}
   if(cache?.id===id){
    show(cache.count);
    if(Date.now()-cache.at<maxAge)return;
   }
   const response=await fetch('https://painsimulator-market.deathtroy.workers.dev/visitors',{method:'POST',headers:{'Content-Type':'text/plain'},body:id,cache:'no-store'});
   if(!response.ok)return;
   const data=await response.json();
   if(!Number.isSafeInteger(data.count)||data.count<0)return;
   show(data.count);
   localStorage.setItem(cacheKey,JSON.stringify({id,count:data.count,at:Date.now()}));
  }catch(e){/* the counter must never interfere with the tools */}
 }
 load();
})();
