import test from "node:test";
import assert from "node:assert/strict";
import {SKILLS,SLOTS,armorDamage,damagePerHit,reconstructCharacter,strategicBonuses,companyPlans,selfWork,machineProduction,skillCost,spent,normalizeSettings,normalizeMarket,evaluate,optimize,demoMarket} from "./engine.mjs";
const settings=normalizeSettings({level:30,reserved:6,pillPrice:30,rank:25,battle:60,extraIncome:200});
const raw=demoMarket(),market=normalizeMarket(raw);
const empty=()=>({levels:Object.fromEntries(Object.keys(SKILLS).map(k=>[k,0])),gear:SLOTS.map(()=>0),food:"bread",ammo:"none"});
test("Paliers observés, notamment les paliers manquants",()=>{
  for(const [total,damage] of [[40,5],[41,4.9],[43,4.8],[45,4.6],[48,4.5],[50,4.3],[55,4.2],[57,4.1],[73,3.5],[76,3.3],[80,3.3],[84,3.1],[92,3]])assert.equal(armorDamage(total).damage,damage);
  for(let total=0;total<201;total++){assert.ok(![4.7,4.4,3.4,3.2].includes(armorDamage(total).damage));if(total>0)assert.ok(armorDamage(total).damage<=armorDamage(total-1).damage);}
});
test("Coût croissant des niveaux et plafond de budget",()=>{
  assert.equal(skillCost(6),21);assert.equal(skillCost(10),55);assert.equal(settings.budget,114);
  const c=empty();c.levels=Object.fromEntries(Object.keys(SKILLS).map(k=>[k,10]));assert.throws(()=>evaluate(c,market,settings),/Budget/);
});
test("Cas simple et conservation du bilan",()=>{
  const result=evaluate(empty(),market,settings);
  const expectedHits=(180+Math.floor(4*1.8)*10-10)/(armorDamage(2).damage*(1-1/41));
  assert.ok(Math.abs(result.hits-expectedHits)<1e-8);
  assert.ok(Math.abs(result.net-(result.combatIncome+200-result.totalCost))<1e-8);
  assert.equal(result.ammoCost,0);
  assert.ok(Math.abs(result.wearWeapon-result.hits*result.items[0].price/100)<1e-8);
});
test("Précision excédentaire, critique plafonnée",()=>{
  const a=normalizeSettings({level:30,pillPrice:30,bonuses:{precision:55,criticalChance:100}}),v=evaluate(empty(),market,a);
  assert.equal(v.precision,100);assert.equal(v.crit,100);
  assert.equal(v.critDamage,145); // crit chance initiale 10+1+100, overflow +44 et casque +1
  assert.ok(v.effectiveAttack>(100+21)*1.6);
});
test("Données de prix invalides et provisoires",()=>{
  const r=demoMarket();r.weapons.rows[0].provisional=true;
  assert.equal(normalizeMarket(r).coverage.weapons.valid,market.coverage.weapons.valid-1);
  assert.equal(normalizeMarket(r,true).coverage.weapons.valid,market.coverage.weapons.valid);
  r.food.rows[0].priceStale=true;assert.throws(()=>normalizeMarket(r),/périmé/);
});
test("Recherche reproductible, conforme aux points et au seuil",()=>{
  const options={iterations:6000,seed:42};
  const a=optimize(market,settings,options),b=optimize(market,settings,options);
  assert.deepEqual(a.best,b.best);assert.ok(a.best);assert.ok(a.best.result.net>=0);assert.ok(spent(a.best.candidate.levels)<=settings.budget);
  assert.deepEqual(evaluate(a.best.candidate,market,settings),a.best.result);assert.equal(a.examined,6012);
});
test("Un seuil irréalisable ne devient pas un faux équilibre",()=>{
  const s=normalizeSettings({level:10,pillPrice:1e9});
  assert.equal(optimize(market,s,{iterations:120}).best,null);
});

test("Dégâts par frappe : comparaison avec la formule Pain 3000",()=>{
  for(const attack of [0,247,981,1019.23])for(const battle of [0,60,70,135])for(const precision of [0,55,100])for(const criticalChance of [0,55,100])for(const criticalDamages of [100,270,490]){
    const v=damagePerHit({attack,battle,precision,criticalChance,criticalDamages});
    const p=precision/100,c=criticalChance/100;
    const legacy=attack*(1+battle/100)*((1-p)*.5+p*(1+c*criticalDamages/100));
    assert.equal(v.avgDamage,legacy);
    assert.ok(Math.abs(v.avgDamage-(v.missProbability*v.missDamage+v.normalProbability*v.normalDamage+v.criticalProbability*v.criticalDamage))<1e-8);
  }
});
test("Dégâts par frappe : cas limites et refus des entrées invalides",()=>{
  const base={attack:1000,battle:70,precision:100,criticalChance:55,criticalDamages:270};
  const v=damagePerHit(base);
  assert.equal(v.normalDamage,1700);assert.equal(v.missDamage,850);assert.equal(v.criticalDamage,6290);
  assert.ok(Math.abs(v.avgDamage-4224.5)<1e-8);
  assert.equal(damagePerHit({...base,precision:0}).avgDamage,850);
  assert.equal(damagePerHit({...base,criticalChance:0}).avgDamage,1700);
  assert.equal(damagePerHit({...base,criticalChance:100}).avgDamage,6290);
  assert.throws(()=>damagePerHit({...base,precision:101}),/Précision/);
  assert.throws(()=>damagePerHit({...base,attack:NaN}),/Attaque/);
});

test("Ressources stratégiques : seuls les seuils 1, 4 et 9 comptent",()=>{
  for(const [copies,expected] of [[0,0],[1,1],[3,1],[4,2],[5,2],[8,2],[9,3],[20,3]]){
    assert.equal(strategicBonuses({coal:copies}).precision,expected*5);
    assert.equal(strategicBonuses({uranium:copies}).lootChance,expected*2);
  }
  assert.deepEqual(strategicBonuses({rareEarths:4,gold:4,lithium:4,coal:5,diamonds:6,uranium:0}),{production:6,management:2,energy:20,precision:10,health:20,lootChance:0});
  assert.equal(normalizeSettings({level:50,pillPrice:30,resources:{coal:5,diamonds:6}}).bonuses.precision,10);
});
test("Profil réel du 31/12 : compétences, équipements, overflow et variantes d'arrondi",()=>{
  const levels={health:4,hunger:5,attack:8,precision:6,criticalChance:9,criticalDamages:7,armor:4,dodge:5,lootChance:4};
  assert.equal(spent(levels),190);
  for(const [gloves,overflow,displayed] of [[10,0,258],[24,56,298],[25,60,300]]){
    const c=reconstructCharacter({levels,gearStats:[{attack:60,criticalChance:10},{criticalDamages:30},{armor:10},{armor:10},{dodge:10},{precision:gloves}],bonuses:{health:20,precision:10},ammo:"lightAmmo",rank:62.5,phase:"debuff"});
    assert.equal(c.precision,100);
    assert.equal(c.criticalChance,65);
    assert.equal(c.criticalDamages,270);
    assert.equal(c.values.armor,44);
    assert.equal(c.values.dodge,30);
    assert.equal(c.values.health,160);
    assert.equal(c.values.hunger,9);
    assert.equal(c.values.lootChance,13);
    assert.equal(c.attackOverflow,overflow);
    assert.equal(c.rounding.beforePhase,displayed); // compatible, non unique
  }
});

test("Entreprises : sélection des meilleurs bénéfices nets et points partagés",()=>{
  const firms=[{name:"A",net:20},{name:"B",net:50},{name:"C",net:40},{name:"D",net:30},{name:"E",net:10},{name:"F",net:-10}];
  const plans=companyPlans(firms,200);
  assert.deepEqual(plans.map(p=>[p.level,p.limit,p.points,p.income]),[[0,2,0,90],[1,3,1,120],[2,4,3,140],[3,5,6,150]]);
  assert.deepEqual(plans[1].kept.map(x=>x.name),["B","C","D"]);
  assert.equal(companyPlans(firms,2).length,2);
  const s=normalizeSettings({level:10,pillPrice:30,companies:firms,reserved:38});
  const c=empty();c.companyLevel=1;c.levels.attack=1;
  assert.equal(evaluate(c,market,s).spent,2);
  c.levels.precision=1;assert.throws(()=>evaluate(c,market,s),/Budget/);
});
test("Chaque limite d'entreprises reçoit sa propre recherche et partage le budget",()=>{
  const s=normalizeSettings({level:30,pillPrice:30,rank:25,battle:60,companies:[{net:70},{net:60},{net:50},{net:20}]});
  const out=optimize(market,s,{iterations:120,seed:42});
  assert.equal(out.byCompany.length,3);assert.equal(out.examined,396);
  for(const g of out.byCompany){
    assert.equal(g.examined,132);
    const v=g.best||g.closest;
    assert.equal(v.candidate.companyLevel,g.plan.level);
    assert.ok(v.result.combatSpent+g.plan.points<=s.budget);
    assert.equal(v.result.spent,v.result.combatSpent+g.plan.points);
    assert.ok(Math.abs(v.result.net-(v.result.combatIncome+s.extraIncome+g.plan.income-v.result.totalCost))<1e-8);
  }
  if(out.best)assert.equal(out.best.result.damage,Math.max(...out.byCompany.filter(g=>g.best).map(g=>g.best.result.damage)));
});

test("Séries réelles du 31/12 : 94 frappes, deux bonus de bataille",()=>{
  const levels={health:4,hunger:5,attack:8,precision:6,criticalChance:9,criticalDamages:7,armor:4,dodge:5,lootChance:4};
  const c=reconstructCharacter({levels,gearStats:[{attack:151,criticalChance:35},{criticalDamages:96},{armor:48},{armor:29},{dodge:37},{precision:35}],bonuses:{health:20,precision:10},ammo:"lightAmmo",rank:62.5,phase:"buff"});
  assert.ok(Math.abs(c.attack-1575.86)<1e-8);
  assert.equal(c.attackOverflow,100);assert.equal(c.precision,100);assert.equal(c.criticalChance,90);assert.equal(c.criticalDamages,336);
  assert.equal(c.values.armor,101);assert.equal(c.values.dodge,57);
  const series=[
    {battle:92.5,normal:[3006,3250,2830,3050,3090,3150,3150,2770,2960],
      critical:[13540,13100,13850,11950,14420,14000,12510,13370,14140,12400,13690,14200,12820,13360,12620,12980,12970,14460,13930,14140,12880,13370,14340,12560,12320,12490,12660,12650,11920,13570,12120,14000,12710,11910,13840,12710,12910,12740,14530,13210,12140,12990,13640,14500]},
    {battle:85,normal:[2990,3040,2970],
      critical:[12560,13530,12410,12040,13210,11620,11860,12090,13690,12060,12320,13860,12440,11810,13460,13620,13420,12590,12910,13240,13800,13650,11660,13600,11690,12080,12230,13800,12920,13190,13230,12740,13630,13430,11610,13350,13490,13780]}
  ];
  let count=0;
  for(const s of series){
    const v=damagePerHit({attack:c.attack,battle:s.battle,precision:c.precision,criticalChance:c.criticalChance,criticalDamages:c.criticalDamages});
    for(const kind of ["normal","critical"]){
      const expected=v[kind+"Damage"],observed=s[kind];
      count+=observed.length;
      for(const d of observed)assert.ok(d>=expected*.9&&d<=expected*1.1,`${s.battle}% ${kind}: ${d} hors ±10%`);
      const mean=observed.reduce((sum,d)=>sum+d,0)/observed.length;
      assert.ok(Math.abs(mean/expected-1)<.05);
    }
  }
  assert.equal(count,94);
});

test("Primes facultatives, butin instantané cumulé et prix nets de revente",()=>{
  const c=empty();c.levels.lootChance=4;
  const base={level:50,pillPrice:30,saleFactor:.95};
  const v=evaluate(c,market,normalizeSettings(base));
  assert.equal(v.bounty,0);
  assert.equal(v.loot,13);
  const expected=v.hits*(.13*market.prices.case1+.0013*market.prices.case2)*.95;
  assert.ok(Math.abs(v.cases-expected)<1e-8);
  for(const bounty of [22,25,30]){
    const b=evaluate(c,market,normalizeSettings({...base,bounty}));
    assert.ok(Math.abs(b.bounty-v.damage/1e6*bounty)<1e-8);
    assert.ok(Math.abs(b.net-v.net-b.bounty)<1e-8);
    assert.equal(b.cases,v.cases);
  }
  // Le texte en jeu indique un taux par frappe. Indépendance de la précision
  // retenue provisoirement ; le butin lors des ratés n'a pas été testé.
  const precise=evaluate(c,market,normalizeSettings({...base,bonuses:{precision:55}}));
  assert.equal(precise.precision,100);
  assert.equal(precise.cases,v.cases);
});

test("Énergie, Production et machine : profil réel du 31/12",()=>{
  const w=selfWork({energyLevel:1,productionLevel:2,energyBonus:20,productionBonus:6});
  assert.equal(w.maxEnergy,130);assert.equal(w.regenPerHour,13);assert.equal(w.ppPerAction,42);
  assert.ok(Math.abs(w.actions-31.2)<1e-10);assert.ok(Math.abs(w.pp-1310.4)<1e-10);
  assert.ok(Math.abs(selfWork({energyLevel:1,productionLevel:2,energyBonus:20,productionBonus:6,useFraction:.5}).pp-w.pp/2)<1e-10);
  assert.equal(selfWork().pp,720);
  for(let n=0;n<=7;n++)assert.equal(machineProduction(n),24*n);
  assert.throws(()=>machineProduction(8),/machine/);
});
test("Machine et travail : bilan exact, valeurs nettes non comptées deux fois",()=>{
  const companies=[{name:"La Far de Ber",employeeNet:26.18,machineLevel:7,ppValue:.1066}];
  const base={level:50,pillPrice:30,companies,resources:{lithium:4,rareEarths:4}};
  const c=empty();
  const passive=evaluate(c,market,normalizeSettings(base));
  assert.ok(Math.abs(passive.companyIncome-(26.18+168*.1066))<1e-10);
  assert.equal(passive.workIncome,0);
  c.workLevels={energy:1,production:2};
  const s=normalizeSettings({...base,work:{enabled:true}});
  const v=evaluate(c,market,s);
  assert.equal(v.workPoints,4);assert.equal(v.spent,4);
  assert.equal(v.companyIncome,passive.companyIncome);
  assert.ok(Math.abs(v.workIncome-1310.4*.1066)<1e-10);
  assert.ok(Math.abs(v.net-passive.net-v.workIncome)<1e-8);
  assert.equal(v.work.company,"La Far de Ber");
  assert.throws(()=>evaluate(c,market,normalizeSettings(base)),/energy/);
  const capped=normalizeSettings({...base,reserved:197,work:{enabled:true}});
  assert.throws(()=>evaluate(c,market,capped),/Budget/);
});
test("Le choix des entreprises tient compte du travail, pas seulement du passif",()=>{
  const companies=[{name:"A",net:30,ppValue:.01},{name:"B",net:20,ppValue:.02},{name:"C",net:5,ppValue:.1}];
  const s=normalizeSettings({level:30,pillPrice:30,companies,work:{enabled:true}});
  const c=empty(),v=evaluate(c,market,s);
  assert.deepEqual(v.company.kept.map(x=>x.name),["C","A"]);
  assert.equal(v.companyIncome,35);assert.equal(v.workIncome,72);
  assert.equal(v.work.company,"C");
  c.companyLevel=1;
  const more=evaluate(c,market,s);
  assert.equal(more.companyIncome,55);assert.equal(more.workIncome,72);
  const idle=evaluate(empty(),market,normalizeSettings({level:30,pillPrice:30,companies,work:{enabled:true,useFraction:0}}));
  assert.deepEqual(idle.company.kept.map(x=>x.name),["A","B"]);assert.equal(idle.workIncome,0);
});
test("Optimisation conjointe : points, revenus économiques, reproductibilité",()=>{
  const s=normalizeSettings({level:30,pillPrice:30,rank:25,battle:60,companies:[
    {name:"A",net:45,ppValue:.1},{name:"B",employeeNet:30,machineLevel:7,ppValue:.18},{name:"C",net:40,ppValue:.12},{name:"D",net:35,ppValue:.09}
  ],resources:{lithium:4,rareEarths:4},work:{enabled:true,useFraction:.8}});
  const out=optimize(market,s,{iterations:2400,seed:42});
  assert.ok(out.best);assert.equal(out.examined,7236);
  assert.deepEqual(out.best,optimize(market,s,{iterations:2400,seed:42}).best);
  for(const g of out.byCompany){
    const e=g.best||g.closest,v=e.result;
    assert.deepEqual(v,evaluate(e.candidate,market,s));
    assert.equal(v.spent,v.combatSpent+v.workPoints+g.plan.points);
    assert.ok(v.spent<=s.budget);
    assert.ok(Math.abs(v.net-v.combatIncome-s.extraIncome-v.companyIncome-v.workIncome+v.totalCost)<1e-8);
    assert.ok(v.company.kept.length<=g.plan.limit);
  }
  assert.throws(()=>normalizeSettings({level:30,pillPrice:30,work:{enabled:true}}),/marge PP/);
});
