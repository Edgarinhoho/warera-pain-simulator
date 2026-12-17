(()=>{
 const key='pain:playerHistory',nameCache=new Map(),queryCache=new Map(),instances=new WeakMap();
 function readHistory(){try{const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,10):[]}catch{return []}}
 window.painRememberPlayer=name=>{if(typeof name!=='string'||!name.trim())return;try{localStorage.setItem(key,JSON.stringify([name,...readHistory().filter(x=>x.toLowerCase()!==name.toLowerCase())].slice(0,10)))}catch{}};
 async function api(method,input,signal){
  const res=await fetch('https://api2.warera.io/trpc/'+method+'?input='+encodeURIComponent(JSON.stringify(input)),{cache:'no-store',credentials:'omit',signal});
  if(!res.ok)throw Error('HTTP '+res.status);
  const j=await res.json();if(j.error)throw Error(j.error.message||'Erreur API');
  const data=j.result?.data?.json??j.result?.data;
  if(data==null)throw Error('Réponse API vide');return data;
 }
 function attach(query){
  const button=document.getElementById(query.dataset.importButton),suggestions=document.getElementById(query.getAttribute('aria-controls'));
  if(!button||!suggestions)return;
  let selectedSuggestion=null,options=[],activeIndex=-1,searchTimer=null,searchController=null,searchVersion=0;
 function closeSuggestions(){
  suggestions.hidden=true;query.setAttribute('aria-expanded','false');query.removeAttribute('aria-activedescendant');activeIndex=-1;options=[];
 }
 function cancelSearch(){
  clearTimeout(searchTimer);searchController?.abort();searchController=null;searchVersion++;
 }
 function chooseSuggestion(item){
  cancelSearch();selectedSuggestion=item;query.value=item.name;closeSuggestions();query.focus();
 }
 function drawSuggestions(items,note=''){
  options=items;activeIndex=-1;query.removeAttribute('aria-activedescendant');suggestions.replaceChildren();
  items.forEach((item,index)=>{
   const el=document.createElement('div');el.id=query.id+'-suggestion-'+index;el.setAttribute('role','option');el.setAttribute('aria-selected','false');el.textContent=item.name;
   el.addEventListener('mousedown',event=>event.preventDefault());el.addEventListener('click',()=>chooseSuggestion(item));suggestions.append(el);
  });
  if(note){const el=document.createElement('div');el.className='pain-search-note';el.textContent=note;el.setAttribute('role','status');suggestions.append(el);}
  suggestions.hidden=!items.length&&!note;query.setAttribute('aria-expanded',String(!suggestions.hidden));
 }
 function setActive(index){
  if(!options.length)return;
  activeIndex=(index+options.length)%options.length;
  const nodes=Array.from(suggestions.querySelectorAll('[role=option]'));
  nodes.forEach((el,i)=>el.setAttribute('aria-selected',String(i===activeIndex)));
  query.setAttribute('aria-activedescendant',nodes[activeIndex].id);
  nodes[activeIndex].scrollIntoView({block:'nearest'});
 }
 function historyMatches(q){return readHistory().filter(name=>name.toLowerCase().startsWith(q.toLowerCase())).map(name=>({name,id:null})).slice(0,6);}
 async function getSuggestions(q,signal){
  const key=q.toLowerCase(),cached=queryCache.get(key);
  if(cached&&Date.now()-cached.at<120000)return cached.items;
  const ids=await api('search.searchUsers',{searchText:q},signal);
  if(!Array.isArray(ids))throw Error('Recherche invalide');
  const unique=[...new Set(ids.filter(id=>typeof id==='string'))].slice(0,6);
  const items=await Promise.all(unique.map(async id=>{
   const hit=nameCache.get(id);if(hit&&Date.now()-hit.at<120000)return {name:hit.name,id};
   const u=await api('user.getUserById',{userId:id},signal);
   if(typeof u?.username!=='string')return null;
   if(nameCache.size>=60)nameCache.delete(nameCache.keys().next().value);
   nameCache.set(id,{name:u.username,at:Date.now()});return {name:u.username,id};
  }));
  const matches=items.filter(item=>item&&item.name.toLowerCase().startsWith(key));
  if(queryCache.size>=30)queryCache.delete(queryCache.keys().next().value);
  queryCache.set(key,{items:matches,at:Date.now()});return matches;
 }
 function queueSuggestions(){
  cancelSearch();
  const q=query.value.trim(),version=searchVersion;
  if(button.disabled||/^[a-f0-9]{24}$/i.test(q)){closeSuggestions();return;}
  const recent=historyMatches(q);
  if(q.length<3){drawSuggestions(recent);return;}
  drawSuggestions(recent,'Recherche…');
  searchTimer=setTimeout(async()=>{
   searchController=new AbortController();const signal=searchController.signal;
   try{
    const found=await getSuggestions(q,signal);
    if(version!==searchVersion||signal.aborted||query.value.trim()!==q)return;
    const merged=new Map(found.map(item=>[item.name.toLowerCase(),item]));
    for(const item of recent)if(!merged.has(item.name.toLowerCase()))merged.set(item.name.toLowerCase(),item);
    const items=[...merged.values()].slice(0,6);drawSuggestions(items,items.length?'':'Aucun pseudo trouvé');
   }catch(error){if(version===searchVersion&&!signal.aborted)drawSuggestions(recent,'Recherche indisponible');}
  },500);
 }
 query.addEventListener('input',()=>{selectedSuggestion=null;queueSuggestions();});
 query.addEventListener('focus',()=>{if(!selectedSuggestion)queueSuggestions();});
 query.addEventListener('keydown',event=>{
  if(event.key==='Escape'||event.key==='Tab'){cancelSearch();closeSuggestions();return;}
  if(suggestions.hidden||!options.length)return;
  if(event.key==='ArrowDown'){event.preventDefault();setActive(activeIndex+1);}
  else if(event.key==='ArrowUp'){event.preventDefault();setActive(activeIndex<0?options.length-1:activeIndex-1);}
  else if(event.key==='Enter'&&activeIndex>=0){event.preventDefault();event.stopImmediatePropagation();chooseSuggestion(options[activeIndex]);}
 },true);
 document.addEventListener('pointerdown',event=>{if(!query.parentElement.contains(event.target)){cancelSearch();closeSuggestions();}});
 query.addEventListener('blur',event=>{if(event.relatedTarget&&!query.parentElement.contains(event.relatedTarget)){cancelSearch();closeSuggestions();}});

  instances.set(query,()=>{cancelSearch();closeSuggestions();return selectedSuggestion?.name===query.value.trim()?selectedSuggestion.id:null;});
 }
 window.painSelectedPlayerId=input=>instances.get(input)?.()??null;
 for(const query of document.querySelectorAll('[data-player-autocomplete]'))attach(query);
})();
