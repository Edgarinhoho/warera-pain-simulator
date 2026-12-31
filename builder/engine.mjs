// Pain 3000 — moteur expérimental, entièrement pur (aucun I/O).
// Les valeurs sont des hypothèses versionnées; ne pas confondre avec une validation en jeu.
export const SKILLS = {
  health:{label:"Santé",base:100,step:10,unlock:5},
  hunger:{label:"Faim",base:4,step:1,unlock:5},
  attack:{label:"Attaque",base:100,step:25,unlock:1},
  precision:{label:"Précision",base:50,step:5,unlock:1},
  criticalChance:{label:"Chance critique",base:10,step:5,unlock:5},
  criticalDamages:{label:"Dégâts critiques",base:100,step:20,unlock:10},
  armor:{label:"Armure",base:0,step:6,unlock:5},
  dodge:{label:"Esquive",base:0,step:4,unlock:10},
  lootChance:{label:"Chance de butin",base:5,step:2,unlock:10}
};
export const SLOTS=["weapons","helmet","chest","gloves","pants","boots"];
export const LABELS={weapons:"Arme",helmet:"Casque",chest:"Gilet",gloves:"Gants",pants:"Pantalon",boots:"Bottes"};
export const RARITIES=["common","uncommon","rare","epic","legendary","mythic"];
export const RARITY_LABELS=["Gris","Vert","Bleu","Violet","Jaune","Rouge"];
const WEAPONS=["knife","gun","rifle","sniper","tank","jet"];
const WEAPON_LABELS=["Couteau","Pistolet","Fusil","Sniper","Tank","Jet"];
const STAT={helmet:"criticalDamages",chest:"armor",gloves:"precision",pants:"armor",boots:"dodge"};
const SCRAP=[2,6,18,54,162,486]; // Jaune mesuré; autres estimés (Pain 3000)
const FOOD={bread:.10,steak:.15,cookedFish:.20};
const AMMO={none:0,lightAmmo:.10,ammo:.20,heavyAmmo:.40};
const MEASURED={4.9:41,4.8:43,4.6:45,4.5:48,4.3:50,4.2:55,4.1:57,4:59,3.9:62,3.8:64,3.7:67,3.6:70,3.5:73,3.3:76,3.1:84,3:92,2.9:96,2.8:101,2.7:106,2.6:111,2.5:117};
const MISSING=new Set([4.7,4.4,3.4,3.2]);
const ARMOR_TIERS=Array.from({length:40},(_,i)=>(49-i)/10).filter(d=>!MISSING.has(d)).map(d=>({d,min:MEASURED[d]??Math.floor(400/(d+.05)-40)+1,verification:Object.hasOwn(MEASURED,d)?"mesuré":"théorique"}));
export function armorDamage(total){
  if(!Number.isFinite(total)||total<0)throw Error("Armure invalide");
  let tier=null;
  for(const t of ARMOR_TIERS)if(total>=t.min)tier=t;
  return tier?{damage:tier.d,verification:tier.verification}:{damage:Math.round(400/(total+40)*10)/10,verification:"théorique"};
}
export const skillCost=n=>n*(n+1)/2;
export const spent=levels=>Object.values(levels).reduce((s,n)=>s+skillCost(n),0);
const names=Object.keys(SKILLS);
const num=(v,label,lo=0,hi=Infinity)=>{if(typeof v!=="number"||!Number.isFinite(v)||v<lo||v>hi)throw Error(label+" invalide");return v;};
const integer=(v,label,lo=0,hi=Infinity)=>{num(v,label,lo,hi);if(!Number.isInteger(v))throw Error(label+" doit être entier");return v;};
// Noyau de dégâts commun: entrée = caractéristiques FINALES affichées en jeu,
// attaque comprenant déjà arme, munition, rang et pilule/malus, mais PAS la bataille.
// Les dégâts critiques sont un bonus (+270% signifie ×3,7 sur un critique).
export function damagePerHit({attack,battle,precision,criticalChance,criticalDamages}){
  num(attack,"Attaque");num(battle,"Bonus bataille",-100);
  num(precision,"Précision",0,100);num(criticalChance,"Chance critique",0,100);
  num(criticalDamages,"Dégâts critiques");
  const effectiveAttack=attack*(1+battle/100);
  const p=precision/100,c=criticalChance/100;
  const missProbability=1-p,normalProbability=p*(1-c),criticalProbability=p*c;
  const missDamage=effectiveAttack*.5,normalDamage=effectiveAttack,criticalDamage=effectiveAttack*(1+criticalDamages/100);
  const avgDamage=effectiveAttack*((1-p)*.5+p*(1+c*criticalDamages/100));
  return {effectiveAttack,missProbability,normalProbability,criticalProbability,missDamage,normalDamage,criticalDamage,avgDamage};
}
// Les ressources stratégiques sont des bonus gratuits, par seuil de possession.
// Référentiel officiel v0.28.1-beta, 07/11/2026; confirmé par la capture du 31/12.
export function strategicBonuses(copies={}){
  const level=key=>{const n=integer(copies[key]??0,key,0);return n>=9?3:n>=4?2:n>=1?1:0;};
  return {production:3*level("rareEarths"),management:level("gold"),energy:10*level("lithium"),precision:5*level("coal"),health:10*level("diamonds"),lootChance:2*level("uranium")};
}
// Valeurs du personnage avant et après les caps, sans prix ni requête réseau.
export function reconstructCharacter({levels,gearStats=[],bonuses={},ammo="none",rank=0,phase="buff"}){
  if(!Object.hasOwn(AMMO,ammo))throw Error("Munitions invalides");
  if(!["buff","neutral","debuff"].includes(phase))throw Error("Phase pilule invalide");
  const values={};
  for(const key of names)values[key]=SKILLS[key].base+SKILLS[key].step*integer(levels[key],key,0,10)+num(bonuses[key]??0,"Bonus "+key,0);
  for(const stats of gearStats)for(const [k,v] of Object.entries(stats)){
    if(!Object.hasOwn(SKILLS,k))throw Error("Statistique inconnue : "+k);
    values[k]+=num(v,k,0);
  }
  const rankFactor=1+num(rank,"Rang",0,100)/100,ammoFactor=1+AMMO[ammo],phaseFactor=phase==="buff"?1.6:phase==="debuff"?.4:1;
  const precision=Math.min(100,values.precision),criticalChance=Math.min(100,values.criticalChance);
  const attackOverflow=Math.max(0,values.precision-100)*4,criticalOverflow=Math.max(0,values.criticalChance-100)*4;
  const criticalDamages=values.criticalDamages+criticalOverflow,rawAttack=values.attack+attackOverflow;
  // Conserver le calcul brut du prototype. Les variantes d'arrondi sont uniquement
  // diagnostiques jusqu'à confirmation de leur ordre exact sur plusieurs profils.
  const attack=rawAttack*ammoFactor*phaseFactor*rankFactor;
  const prePhase=rawAttack*ammoFactor*rankFactor;
  const rounding={finalOnly:Math.round(attack),beforePhase:Math.round(Math.round(prePhase)*phaseFactor),ammoFirst:Math.round(Math.round(Math.round(rawAttack*ammoFactor)*rankFactor)*phaseFactor),rankFirst:Math.round(Math.round(Math.round(rawAttack*rankFactor)*ammoFactor)*phaseFactor)};
  return {values,precision,criticalChance,criticalDamages,attackOverflow,criticalOverflow,rawAttack,attack,prePhase,rounding};
}
// Production quotidienne théorique : les heures de régénération sont
// comptées en régime permanent, sans ajouter deux fois la barre initiale.
export function selfWork({energyLevel=0,productionLevel=0,energyBonus=0,productionBonus=0,useFraction=1}={}){
  const maxEnergy=100+10*integer(energyLevel,"Niveau énergie",0,10)+num(energyBonus,"Bonus énergie");
  const ppPerAction=30+3*integer(productionLevel,"Niveau production",0,10)+num(productionBonus,"Bonus production");
  const regenPerHour=maxEnergy*.1;
  const actions=regenPerHour*24*num(useFraction,"Part énergie au travail",0,1)/10;
  return {maxEnergy,regenPerHour,ppPerAction,actions,pp:actions*ppPerAction};
}
export function machineProduction(level){
  return 24*integer(level,"Niveau machine",0,7);
}
// Un bénéfice net saisi est déjà complet ; une ligne détaillée part au
// contraire du bénéfice des employés et ajoute la machine une seule fois.
function companyDetails(companies,defaultMargin=0){
  if(!Array.isArray(companies)||companies.length>100)throw Error("Liste d'entreprises invalide");
  return companies.map((x,i)=>{
    const name=typeof x.name==="string"&&x.name.trim()?x.name.trim().slice(0,100):"Entreprise "+(i+1);
    const detailed=x.employeeNet!==undefined;
    const margin=detailed?num(x.ppValue,"Marge PP "+name,-Infinity):num(x.ppValue??defaultMargin,"Marge PP "+name,-Infinity);
    const machinePp=detailed?machineProduction(x.machineLevel):0;
    const machineIncome=machinePp*margin;
    const net=detailed?num(x.employeeNet,"Bénéfice employés "+name,-Infinity)+machineIncome:num(x.net,"Bénéfice entreprise "+name,-Infinity);
    return {name,net,margin,machinePp,machineIncome};
  }).sort((a,b)=>b.net-a.net);
}
function plansForFirms(firms,budget,workEnabled=false){
  integer(budget,"Budget de points",0,200);
  const profitable=firms.filter(x=>x.net>0);
  const useful=firms.filter(x=>x.net>0||(workEnabled&&x.margin>0));
  const maxLevel=Math.min(10,Math.max(0,useful.length-2)),result=[];
  for(let level=0;level<=maxLevel&&skillCost(level)<=budget;level++){
    const kept=profitable.slice(0,level+2);
    result.push({level,points:skillCost(level),limit:2+level,kept,income:kept.reduce((sum,c)=>sum+c.net,0)});
  }
  return result;
}
export function companyPlans(companies=[],budget=200){
  return plansForFirms(companyDetails(companies),budget);
}
// Si le travail est activé, la meilleure entreprise pour le travail n'est
// pas nécessairement celle qui rapporte le plus passivement. Pour chaque
// destination possible, compléter avec les meilleures entreprises passives.
// Exact pour une marge constante par PP et sans contraintes de stockage.
function bestCompanySet(firms,plan,pp){
  let best={kept:plan.kept,income:plan.income,workIncome:0,workCompany:null,workPp:0};
  if(pp>0)for(const anchor of firms){
    if(anchor.margin<=0)continue;
    const kept=[anchor,...firms.filter(f=>f!==anchor&&f.net>0).slice(0,plan.limit-1)];
    const income=kept.reduce((sum,f)=>sum+f.net,0);
    const workIncome=pp*anchor.margin;
    if(income+workIncome>best.income+best.workIncome){
      best={kept,income,workIncome,workCompany:anchor.name,workPp:pp};
    }
  }
  return best;
}
const workKeys=["energy","production"];
const workLevelsOf=c=>c.workLevels??{energy:0,production:0};
const workPointsOf=c=>spent(workLevelsOf(c));
export function normalizeSettings(input){
  const level=integer(input.level,"Niveau",10,50);
  const reserved=integer(input.reserved??0,"Points réservés",0,level*4);
  const b={},strategic=strategicBonuses(input.resources??{});
  for(const key of names)b[key]=num(input.bonuses?.[key]??0,"Bonus "+key,0,500)+(strategic[key]??0);
  const budget=level*4-reserved,companies=input.companies??[];
  const workEnabled=input.work?.enabled===true;
  const useFraction=num(input.work?.useFraction??1,"Part énergie au travail",0,1);
  const firms=companyDetails(companies,num(input.work?.defaultMargin??0,"Marge nette par PP",-Infinity));
  if(workEnabled&&!firms.some(f=>f.margin>0))throw Error("Indique au moins une entreprise et une marge PP positive pour le travail personnel");
  const plans=plansForFirms(firms,budget,workEnabled);
  // Calcul unique avant la recherche : chaque couple de niveaux reçoit le
  // meilleur ensemble d'entreprises et sa recette, sans I/O à l'évaluation.
  const workPlans=workEnabled?plans.map(plan=>Array.from({length:121},(_,i)=>{
    const energyLevel=Math.floor(i/11),productionLevel=i%11;
    const points=skillCost(energyLevel)+skillCost(productionLevel);
    if(points+plan.points>budget)return null;
    const work=selfWork({energyLevel,productionLevel,energyBonus:strategic.energy,productionBonus:strategic.production,useFraction});
    return {...bestCompanySet(firms,plan,work.pp),work,points};
  })):null;
  return {level,reserved,budget,companiesEnabled:companies.length>0,companyPlans:plans,workEnabled,workPlans,bonuses:b,rank:num(input.rank??0,"Rang",0,100),battle:num(input.battle??0,"Bataille",0,200),help:num(input.help??0,"Aide",0,500),bounty:num(input.bounty??0,"Prime",0),extraIncome:num(input.extraIncome??0,"Revenus externes",0),pillPrice:num(input.pillPrice,"Prix pilule",0),saleFactor:num(input.saleFactor??1,"Part nette reventes",0,1),minNet:num(input.minNet??0,"Bénéfice minimal",0),allowProvisional:input.allowProvisional===true};
}
function statsFor(slot,row){
  const keys=slot==="weapons"?["attack","criticalChance"]:[STAT[slot]];
  const out={};
  for(const key of keys){
    const value=row.stats?.[key]??row[key];
    if(!Number.isInteger(value)||value<0)return null;
    out[key]=value;
  }
  return out;
}
// Formats acceptés: export {weapons:{rows:[]}, ...} ou tableau de blocs {block, rows}.
export function normalizeMarket(raw,allowProvisional=false){
  const map=Array.isArray(raw)?Object.fromEntries(raw.map(b=>[b.block,b])):raw;
  const gear={},coverage={},prices={};
  for(const slot of SLOTS){
    const rows=map?.[slot]?.rows;
    if(!Array.isArray(rows))throw Error("Bloc absent : "+slot);
    const valid=[],seen=new Set();
    for(const row of rows){
      const tier=RARITIES.indexOf(row.rarity);
      if(tier<0||row.priceStale||(!allowProvisional&&row.provisional)||!Number.isFinite(row.averagePrice)||row.averagePrice<=0)continue;
      if(row.code!==(slot==="weapons"?WEAPONS[tier]:slot+(tier+1)))continue;
      const stats=statsFor(slot,row);
      if(!stats)continue;
      const key=row.code+":"+Object.values(stats).join(":");
      if(seen.has(key))throw Error("Doublon de caractéristique : "+key);
      seen.add(key);
      valid.push({code:row.code,tier,stats,price:row.averagePrice,provisional:!!row.provisional,key,label:slot==="weapons"?WEAPON_LABELS[tier]:LABELS[slot]});
    }
    gear[slot]=valid.sort((a,b)=>a.price-b.price||a.key.localeCompare(b.key));
    coverage[slot]={valid:valid.length,total:rows.length};
    if(!valid.length)throw Error("Aucun prix exploitable : "+LABELS[slot]);
  }
  for(const [block,codes] of Object.entries({food:Object.keys(FOOD),ammo:Object.keys(AMMO).filter(k=>k!=="none"),cases:["case1","case2"],materials:["scraps"]})){
    if(!Array.isArray(map?.[block]?.rows))throw Error("Bloc absent : "+block);
    for(const code of codes){
      const row=map[block].rows.find(r=>r.code===code);
      if(!row||row.priceStale||!Number.isFinite(row.averagePrice)||row.averagePrice<=0)throw Error("Prix absent ou périmé : "+code);
      prices[code]=row.averagePrice;
    }
  }
  prices.none=0;
  return {gear,prices,coverage};
}
function checkCandidate(c,m,s){
  if(!c||!c.levels||!Array.isArray(c.gear)||c.gear.length!==SLOTS.length)throw Error("Configuration invalide");
  if(Object.keys(c.levels).length!==names.length)throw Error("Compétences manquantes");
  for(const key of names)integer(c.levels[key],key,0,s.level>=SKILLS[key].unlock?10:0);
  const companyLevel=integer(c.companyLevel??0,"Niveau entreprises",0,s.companyPlans.length-1);
  const workLevels=workLevelsOf(c);
  if(Object.keys(workLevels).length!==2)throw Error("Compétences économiques invalides");
  for(const k of workKeys)integer(workLevels[k],k,0,s.workEnabled?10:0);
  if(spent(c.levels)+workPointsOf(c)+s.companyPlans[companyLevel].points>s.budget)throw Error("Budget de points dépassé");
  for(let i=0;i<SLOTS.length;i++)integer(c.gear[i],SLOTS[i],0,m.gear[SLOTS[i]].length-1);
  if(!Object.hasOwn(FOOD,c.food)||!Object.hasOwn(AMMO,c.ammo))throw Error("Consommables invalides");
  if(m.gear.weapons[c.gear[0]].code==="knife"&&c.ammo!=="none")throw Error("Le couteau n'utilise pas de munitions");
}
// Modèle en espérance d'une journée commando sous pilule, horizon 8 h.
export function evaluate(c,m,s){checkCandidate(c,m,s);return evaluateFast(c,m,s);}
function evaluateFast(c,m,s){
  const items=c.gear.map((idx,i)=>m.gear[SLOTS[i]][idx]);
  const ammo=items[0].code==="knife"?"none":c.ammo;
  const character=reconstructCharacter({levels:c.levels,gearStats:items.map(item=>item.stats),bonuses:s.bonuses,ammo,rank:s.rank});
  const {values,attack,criticalDamages:critDamage}=character;
  const precision=character.precision/100,crit=character.criticalChance/100;
  const {effectiveAttack,avgDamage}=damagePerHit({attack,battle:s.battle,precision:precision*100,criticalChance:crit*100,criticalDamages:critDamage});
  const dodge=values.dodge/(values.dodge+40);
  const hit=armorDamage(values.armor);
  const foodCount=Math.floor(values.hunger*1.8+1e-8);
  const healthyBudget=Math.max(0,values.health*1.8+s.help+foodCount*values.health*FOOD[c.food]-10);
  const hits=healthyBudget/(hit.damage*(1-dodge));
  const damage=hits*avgDamage;
  const price=m.prices;
  const wearWeapon=hits*items[0].price/100;
  const wearGear=hits*(1-dodge)*items.slice(1).reduce((a,x)=>a+x.price,0)/100;
  const ammoCost=hits*price[ammo],foodCost=foodCount*price[c.food],pillCost=s.pillPrice;
  const scrap=hits/100*price.scraps*(SCRAP[items[0].tier]+(1-dodge)*items.slice(1).reduce((a,x)=>a+SCRAP[x.tier],0))*s.saleFactor;
  const loot=Math.min(100,values.lootChance)/100;
  const cases=hits*loot*(price.case1+price.case2/100)*s.saleFactor;
  const bounty=damage/1e6*s.bounty;
  const totalCost=wearWeapon+wearGear+ammoCost+foodCost+pillCost;
  const combatIncome=scrap+cases+bounty;
  const basePlan=s.companyPlans[c.companyLevel??0],workLevels=workLevelsOf(c);
  const labor=s.workEnabled?s.workPlans[basePlan.level][workLevels.energy*11+workLevels.production]:null;
  const company=labor?{...basePlan,kept:labor.kept,income:labor.income}:basePlan;
  const workIncome=labor?.workIncome??0;
  const net=combatIncome+s.extraIncome+company.income+workIncome-totalCost;
  return {damage,avgDamage,hits,net,combatIncome,totalCost,wearWeapon,wearGear,ammoCost,foodCost,pillCost,scrap,cases,bounty,externalIncome:s.extraIncome,companyIncome:company.income,workIncome,workEnabled:s.workEnabled,work: labor?{...labor.work,ppUsed:labor.workPp,company:labor.workCompany}:null,workPoints:workPointsOf(c),companiesEnabled:s.companiesEnabled,company,foodCount,hp:values.health,hunger:values.hunger,armor:values.armor,armorHit:hit.damage,armorVerification:hit.verification,dodge:dodge*100,precision:precision*100,crit:crit*100,critDamage,effectiveAttack,loot:loot*100,initialGearCost:items.reduce((a,x)=>a+x.price,0),items,spent:spent(c.levels)+company.points+workPointsOf(c),combatSpent:spent(c.levels),provisional:items.some(i=>i.provisional)};
}
function rng(seed){let x=seed>>>0||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
const pick=(arr,r)=>arr[Math.floor(r()*arr.length)];
function skillKeys(s){return s.workEnabled?[...names,...workKeys]:names;}
function skillGroup(c,k){return workKeys.includes(k)?c.workLevels:c.levels;}
function fill(c,s,r){
  let remaining=s.budget-s.companyPlans[c.companyLevel??0].points-spent(c.levels)-workPointsOf(c);
  while(remaining>0){
    const possible=skillKeys(s).filter(k=>skillGroup(c,k)[k]<10&&(workKeys.includes(k)||s.level>=SKILLS[k].unlock)&&skillGroup(c,k)[k]+1<=remaining);
    if(!possible.length)break;
    const k=pick(possible,r);remaining-=++skillGroup(c,k)[k];
  }
}
function copy(c){return {levels:{...c.levels},workLevels:{...workLevelsOf(c)},gear:[...c.gear],food:c.food,ammo:c.ammo,companyLevel:c.companyLevel??0};}
function fixAmmo(c,m){if(m.gear.weapons[c.gear[0]].code==="knife")c.ammo="none";return c;}
function initial(m,s,r,run,companyLevel=0){
  const levels=Object.fromEntries(names.map(k=>[k,0]));
  const c={levels,workLevels:{energy:0,production:0},companyLevel};
  fill(c,s,r);
  const gear=SLOTS.map(k=>run===0?0:Math.floor(r()*m.gear[k].length*(run%3===0?.35:1)));
  return fixAmmo({...c,gear,food:pick(Object.keys(FOOD),r),ammo:pick(Object.keys(AMMO),r)},m);
}
function mutate(c,m,s,r){
  const n=copy(c),kind=r();
  if(kind<.43){
    const available=skillKeys(s).filter(k=>skillGroup(n,k)[k]>0);
    if(available.length)for(let i=0;i<1+Math.floor(r()*3);i++){const k=pick(available,r);if(skillGroup(n,k)[k]>0)skillGroup(n,k)[k]--;}
    fill(n,s,r);
  }else if(kind<.86){
    const i=Math.floor(r()*SLOTS.length),choices=m.gear[SLOTS[i]];
    // Tous les rolls sont admissibles; favoriser également les prix bas.
    n.gear[i]=Math.floor(r()*choices.length*(r()<.4?.30:1));
  }else if(kind<.94)n.food=pick(Object.keys(FOOD),r);
  else n.ammo=pick(Object.keys(AMMO),r);
  return fixAmmo(n,m);
}
export function optimize(m,s,{seed=20261231,iterations=36000,onProgress=()=>{}}={}){
  integer(iterations,"Itérations",100,500000);
  const runs=12,per=Math.floor(iterations/runs);
  let best=null,closest=null,maxDamage=null,examined=0;
  const byCompany=s.companyPlans.map(plan=>({plan,best:null,closest:null,examined:0}));
  function record(c,v){
    examined++;
    const group=byCompany[c.companyLevel??0];group.examined++;
    const entry=()=>({candidate:copy(c),result:v});
    if(v.net>=s.minNet-1e-8){
      if(!best||v.damage>best.result.damage)best=entry();
      if(!group.best||v.damage>group.best.result.damage)group.best=entry();
    }
    if(!closest||v.net>closest.result.net||(v.net===closest.result.net&&v.damage>closest.result.damage))closest=entry();
    if(!group.closest||v.net>group.closest.result.net||(v.net===group.closest.result.net&&v.damage>group.closest.result.damage))group.closest=entry();
    if(!maxDamage||v.damage>maxDamage.result.damage)maxDamage=entry();
  }
  // Multistart déterministe: pénalités différentes permettent de traverser
  // la frontière de rentabilité; aucune prétention à l'optimum exhaustif.
  // Chaque niveau économique reçoit le même budget d'évaluations; aucune
  // priorité arbitraire au nombre actuel d'entreprises.
  for(const plan of s.companyPlans){
    const r=rng(seed);
    for(let run=0;run<runs;run++){
    let c=initial(m,s,r,run,plan.level),v=evaluateFast(c,m,s);record(c,v);
    const scale=Math.max(1,v.damage),moneyScale=Math.max(50,v.totalCost,Math.abs(s.extraIncome+v.companyIncome+v.workIncome));
    const penalty=[.05,.2,.6,1.5,4,12,30,100,.4,2,8,50][run];
    const score=x=>x.damage/scale-penalty*Math.max(0,s.minNet-x.net)/moneyScale+(run%4===0?.05*x.net/moneyScale:0);
    for(let i=0;i<per;i++){
      const n=mutate(c,m,s,r),w=evaluateFast(n,m,s);record(n,w);
      const delta=score(w)-score(v),temp=.03*(1-i/per)+.0001;
      if(delta>=0||r()<Math.exp(delta/temp)){c=n;v=w;}
    }
      onProgress((plan.level*runs+run+1)/(runs*s.companyPlans.length));
    }
  }
  return {best,closest,maxDamage,examined,byCompany,seed,coverage:m.coverage,method:"recherche heuristique déterministe"};
}
// Jeu de données exclusivement fictif : aucune prétention de prix réel.
export function demoMarket(){
  const blocks={};
  const ranges={weapons:[[21,40],[51,60],[71,90],[101,130],[141,170],[221,300]],helmet:[[1,15],[16,30],[31,50],[71,90],[91,110],[121,150]],chest:[[1,5],[6,10],[11,15],[21,30],[36,50],[56,70]],pants:[[1,5],[6,10],[11,15],[21,30],[36,50],[56,70]],gloves:[[1,5],[6,10],[11,15],[21,25],[31,40],[51,60]],boots:[[1,5],[6,10],[11,15],[21,25],[31,40],[51,60]]};
  const critRange=[[1,5],[6,10],[11,15],[16,20],[26,35],[41,50]],cost=[3,8,22,55,150,650];
  for(const slot of SLOTS){
    const rows=[];
    for(let tier=0;tier<6;tier++){
      const [min,max]=ranges[slot][tier];
      for(let v=min;v<=max;v++)for(let q=slot==="weapons"?critRange[tier][0]:0;q<=(slot==="weapons"?critRange[tier][1]:0);q++){
        const quality=(v-min)/(max-min||1)+(slot==="weapons"?(q-critRange[tier][0])/(critRange[tier][1]-critRange[tier][0]||1):0);
        rows.push({code:slot==="weapons"?WEAPONS[tier]:slot+(tier+1),rarity:RARITIES[tier],stats:slot==="weapons"?{attack:v,criticalChance:q}:{[STAT[slot]]:v},averagePrice:Math.round(cost[tier]*(1+quality*.25)*1000)/1000,provisional:false});
      }
    }
    blocks[slot]={block:slot,rows};
  }
  for(const [block,values] of Object.entries({food:{bread:1.6,steak:3, cookedFish:7},ammo:{lightAmmo:.2,ammo:.4,heavyAmmo:.8},cases:{case1:3.8,case2:25},materials:{scraps:.1}}))blocks[block]={block,rows:Object.entries(values).map(([code,averagePrice])=>({code,averagePrice}))};
  return blocks;
}
