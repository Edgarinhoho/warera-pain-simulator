import test from "node:test";
import assert from "node:assert/strict";
import {SKILLS,SLOTS,armorDamage,skillCost,spent,normalizeSettings,normalizeMarket,evaluate,optimize,demoMarket} from "./engine.mjs";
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
