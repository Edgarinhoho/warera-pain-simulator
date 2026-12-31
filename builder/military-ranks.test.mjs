import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {ranks,status}=JSON.parse(readFileSync(new URL("./military-ranks.json",import.meta.url),"utf8"));
test("Les 120 grades se suivent et les seuils/bonus augmentent",()=>{
  assert.equal(ranks.length,120);
  assert.equal(status,"displayed-thresholds-unverified-exact");
  for(let i=0;i<ranks.length;i++){
    assert.equal(ranks[i].rank,i+1);
    assert.ok(Number.isSafeInteger(ranks[i].threshold));
    if(i>0){assert.ok(ranks[i].threshold>ranks[i-1].threshold);assert.ok(ranks[i].bonus>ranks[i-1].bonus);}
  }
  assert.deepEqual([ranks[0].threshold,ranks[0].bonus],[0,0]);
  assert.deepEqual([ranks[119].threshold,ranks[119].bonus],[10000000000,75]);
});
test("Les rangs 99 à 104 concordent avec la capture du 31/12/2026",()=>{
  assert.deepEqual(ranks.slice(98,104).map(({rank,threshold,bonus})=>[rank,threshold,bonus]),[
    [99,254000000,61],[100,327000000,61.5],[101,400000000,62.5],
    [102,445000000,63],[103,489000000,63.5],[104,577000000,64]
  ]);
});
