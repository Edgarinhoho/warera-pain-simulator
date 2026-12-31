import {readFileSync,writeFileSync} from "node:fs";
const engine=readFileSync(new URL("./engine.mjs",import.meta.url),"utf8");
const template=readFileSync(new URL("./template.html",import.meta.url),"utf8");
if(/<\/script/i.test(engine))throw Error("La source contient une fermeture script");
const ranks=readFileSync(new URL("./military-ranks.json",import.meta.url),"utf8");
if(/<\/script/i.test(ranks))throw Error("Le référentiel contient une fermeture script");
writeFileSync(new URL("./index.html",import.meta.url),template.replace("__ENGINE__",()=>engine).replace("__RANKS__",()=>ranks));

const damageTemplate=readFileSync(new URL("./degats-template.html",import.meta.url),"utf8");
writeFileSync(new URL("./degats.html",import.meta.url),damageTemplate.replace("__ENGINE__",()=>engine));
