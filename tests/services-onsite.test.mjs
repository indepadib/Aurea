import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {webcrypto} from "node:crypto";
import {Window} from "happy-dom";

const site="https://aurea-services.netlify.app";
const settings={disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableComputedStyleRendering:true};
const file=p=>readFile(new URL("../"+p,import.meta.url),"utf8");
const keys=["window","document","location","FormData","crypto","fetch"];
test("menus PC et mobile → Nos services → trois devis, retour, erreur, validation simulée",async()=>{
 const [home,html]=await Promise.all([file("index.html"),file("devis/index.html")]);
 const nav=new Window({url:site,settings});nav.document.write(home);
 const d=nav.document;
 for(const sel of [".navlinks","#drawer nav"]){
  const link=d.querySelector(sel+' a[href="#services"]');
  assert.equal(link.textContent,"Nos services");
  assert.ok(d.querySelector(new URL(link.href).hash));
 }
 const links=[...d.querySelectorAll("#services .service-segments a")];
 assert.equal(links.length,3);
 const prev=Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 let win;
 try{
  for(const [i, [type, service, campaign]] of [
   ["hosts","Préparation Airbnb / Booking","services-hosts"],
   ["home","Ménage à domicile","services-home"],
   ["syndic","Entretien de résidence / étude gardiennage","services-residence"]
  ].entries()){
   const url=new URL(links[i].href);
   assert.equal(url.pathname,"/devis/");
   assert.equal(url.searchParams.get("type"),type);
   assert.equal(url.searchParams.get("utm_campaign"),campaign);
   win=new Window({url:url.href,settings});win.document.write(html);
   for(const k of keys) Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:k==="window"?win:k==="crypto"?webcrypto:win[k]});
   let serverOK=false;
   const posts=[],metrics=[];
   globalThis.fetch=async(path,opts)=>{
    if(path==="/api/aurea-funnel"){metrics.push(JSON.parse(opts.body));return {ok:true};}
    assert.equal(path,"/");
    posts.push(new URLSearchParams(opts.body));
    return {ok:serverOK};
   };
   await import("../devis/wizard.js?onsite-services="+type);
   const id=x=>win.document.getElementById(x), group=id("quoteWizard").elements;
   assert.equal(id("step2").hidden,false);
   assert.equal(group.namedItem("service").value,service);
   id("backButton").click();
   assert.equal(id("step1").hidden,false);
   assert.equal(win.document.querySelector('[data-type="'+type+'"]').getAttribute("aria-pressed"),"true");
   id("nextButton").click();
   assert.equal(id("step2").hidden,false);
   id("nextButton").click();
   assert.match(id("wizardError").textContent,/Précisez la ville/);
   assert.equal(id("step3").hidden,true);
   group.namedItem("ville").value="Zenata test hors production";
   id("nextButton").click();
   assert.equal(id("step3").hidden,false);
   group.namedItem("nom").value="Cas local";
   group.namedItem("telephone").value="0612345678";
   const submit=()=>id("quoteWizard").dispatchEvent(new win.Event("submit",{bubbles:true,cancelable:true}));
   const flush=()=>new Promise(resolve=>setImmediate(resolve));
   submit();await flush();
   assert.equal(posts.length,0);
   assert.match(id("wizardError").textContent,/autoriser Auréa/);
   group.namedItem("consentement_contact").checked=true;
   submit();await flush();
   assert.equal(id("stepSuccess").hidden,true);
   assert.match(id("wizardError").textContent,/Envoi a échoué/i);
   serverOK=true;
   submit();await flush();
   assert.equal(posts.length,2);
   assert.equal(posts[1].get("request_id"),posts[0].get("request_id"));
   assert.equal(posts[1].get("source_campagne"),"site / "+campaign);
   assert.equal(posts[1].get("parcours"),type);
   assert.equal(id("stepSuccess").hidden,false);
   assert.equal(metrics.filter(e=>e.stage==="soumis").length,1);
   await win.close();win=undefined;
  }
 }finally{
  if(win)await win.close();
  for(const k of keys)if(prev[k])Object.defineProperty(globalThis,k,prev[k]);else delete globalThis[k];
  await nav.close();
 }
});
