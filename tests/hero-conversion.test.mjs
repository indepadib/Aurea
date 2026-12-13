import test from "node:test";
import assert from "node:assert/strict";
import {readFile, stat} from "node:fs/promises";
import {Window} from "happy-dom";
test("Auréa : CTA direct prioritaire entre deux séjours et formulation honnête sur mobile",async()=>{
 const raw=await readFile(new URL("../index.html",import.meta.url),"utf8");
 const win=new Window({url:"https://aurea-services.netlify.app/",settings:{disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableComputedStyleRendering:true}});
 win.document.write(raw);
 try{
  const hero=win.document.querySelector(".hero");
  const cta=hero.querySelectorAll(".hero-actions a");
  assert.equal(cta.length,1);
  assert.equal(new URL(cta[0].href).searchParams.get("type"),"hosts");
  assert.match(cta[0].textContent,/Demander un devis ménage Airbnb/);
  assert.match(hero.querySelector("h1").textContent,/Un départ. Une arrivée./);
  assert.match(hero.querySelector(".hero-desc").textContent,/vérifions le créneau avant devis/);
  assert.match(hero.querySelector(".hero-reassure").textContent,/Pas de paiement/);
  assert.ok(hero.querySelector('.hero-segments a[href*="type=home"]'));
  assert.ok(hero.querySelector('.hero-segments a[href*="type=syndic"]'));
  assert.ok(hero.querySelector(".hero-copy").nextElementSibling.matches(".hero-photo"));
  assert.match(hero.querySelector("figcaption").textContent,/Illustration Auréa/);
  assert.equal(hero.querySelector(".hero-photo img").getAttribute("fetchpriority"),"high");
  assert.match(raw,/@media\(max-width:980px\)[\s\S]*?\.hero-grid\{grid-template-columns:1fr;min-height:0/);
  assert.ok((await stat(new URL("../assets/hero.jpg",import.meta.url))).size<340000);
 }finally{await win.close();}
});
