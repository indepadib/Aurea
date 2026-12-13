import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {Window} from "happy-dom";

const base="https://aurea-services.netlify.app";
const mobileSettings={disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableComputedStyleRendering:true};
const read=(file)=>readFile(new URL("../"+file,import.meta.url),"utf8");

test("CTA précis sur la vitrine et liens sociaux préouvrent le besoin Home, sans prix inventé ni envoi",async()=>{
 const [landing,form]=await Promise.all([read("index.html"),read("devis/index.html")]);
 const homepage=new Window({url:base,settings:mobileSettings});homepage.document.write(landing);
 const cta=[...homepage.document.querySelectorAll("a")].find(a=>a.textContent.includes("Demander un devis ménage à domicile"));
 assert.ok(cta);
 const link=new URL(cta.href);
 assert.equal(link.pathname,"/devis/");
 assert.equal(link.searchParams.get("type"),"home");
 assert.equal(link.searchParams.get("utm_source"),"site");
 assert.equal(link.searchParams.get("utm_campaign"),"hero-home");
 const keys=["window","document","location","fetch"];
 const before=Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 try{
  for(const [i,url] of [link, ...["instagram","facebook","tiktok","youtube"].map(source=>new URL("/devis/?type=home&utm_source="+source+"&utm_medium=organic_social&utm_campaign=menage_zenata_home",base))].entries()){
   const window=new Window({url:url.href,settings:mobileSettings});window.document.write(form);
   for(const k of keys) Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:k==="window"?window:window[k]});
   const metrics=[];
   globalThis.fetch=async(path,o)=>{assert.equal(path,"/api/aurea-funnel");metrics.push(JSON.parse(o.body));return {ok:true};};
   await import("../devis/wizard.js?home-inbound-case="+i);
   const id=x=>window.document.getElementById(x);
   assert.equal(id("step1").hidden,true);
   assert.equal(id("step2").hidden,false);
   assert.equal(id("wizardTitle").textContent,"Votre devis ménage à domicile");
   assert.equal(id("zenataHomeOffer").hidden,true,"ne pas réactiver une autre campagne ni étendre un prix");
   assert.equal(id("quoteWizard").elements.namedItem("source_campagne").value,url.searchParams.get("utm_source")+" / "+url.searchParams.get("utm_campaign"));
   assert.deepEqual(metrics.find(x=>x.stage==="vue"),{stage:"vue",segment:"HOME",source:url.searchParams.get("utm_source")+"-"+url.searchParams.get("utm_campaign")});
   id("backButton").click();
   assert.equal(id("wizardTitle").textContent,"Parlons de votre besoin.");
   await window.close();
  }
 }finally{
  for(const k of keys) if(before[k]) Object.defineProperty(globalThis,k,before[k]); else delete globalThis[k];
  await homepage.close();
 }
});
