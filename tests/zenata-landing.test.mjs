import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {webcrypto} from "node:crypto";
import {Window} from "happy-dom";

const file=(path)=>readFile(new URL("../"+path,import.meta.url),"utf8");
const base="https://aurea-services.netlify.app";
const route="/menage-airbnb-zenata/";

test("la vitrine et le sitemap exposent la page locale sans retirer le devis direct",async()=>{
 const [landing,homepage,xml,build]=await Promise.all([file(route.slice(1)+"index.html"),file("index.html"),file("sitemap.xml"),file("scripts/build.mjs")]);
 assert.equal([...landing.matchAll(/<h1\b/g)].length,1);
 assert.match(landing,/rel="canonical" href="https:\/\/aurea-services\.netlify\.app\/menage-airbnb-zenata\/"/);
 assert.match(xml,/<loc>https:\/\/aurea-services\.netlify\.app\/menage-airbnb-zenata\/<\/loc>/);
 assert.ok(homepage.includes('href="'+route+'"'));
 assert.match(homepage,/service-hosts">Demander un ménage ponctuel/);
 assert.match(build,/"menage-airbnb-zenata"/);
 assert.doesNotMatch(landing.replace('<script src="/assets/campaign-navigation.js" defer></script>', ''),/<script|<iframe|<form/);
 const navigation=await file("assets/campaign-navigation.js");
 assert.doesNotMatch(navigation,/\b(fetch|sendBeacon|localStorage|sessionStorage|cookie)\b/);
 assert.doesNotMatch(navigation,/aurea_zenata_fin_annee/);
 assert.match(landing,/@media\(max-width:42rem\)\{\.grid\{grid-template-columns:1fr/);
});

test("CTA réel → formulaire Hosts → refus sans consentement → erreur visible → un seul envoi simulé accepté", async()=>{
 const [landing, html]=await Promise.all([file(route.slice(1)+"index.html"),file("devis/index.html")]);
 const originWindow=new Window({url:base+route,settings:{disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableComputedStyleRendering:true}});
 const windowSettings={disableJavaScriptEvaluation:true,disableCSSFileLoading:true,disableComputedStyleRendering:true};
 originWindow.document.write(landing);
 const cta=originWindow.document.querySelector("a.cta");
 assert.match(cta.textContent,/Demander un devis ménage Airbnb/);
 const url=new URL(cta.href);
 assert.equal(url.pathname,"/devis/");
 assert.equal(url.searchParams.get("type"),"hosts");
 assert.equal(url.searchParams.get("utm_campaign"),"zenata-airbnb");
 const window=new Window({url:url.href,settings:windowSettings});
 window.document.write(html);
 const keys=["window","document","location","Option","FormData","fetch","crypto"];
 const descriptors=Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const posts=[],events=[];
 let replyOk=false;
 try{
  for(const k of keys) Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:k==="window"?window:k==="crypto"?webcrypto:window[k]});
  globalThis.fetch=async (url,o)=>{
   if(url==="/api/aurea-funnel") { events.push(JSON.parse(o.body)); return {ok:true}; }
   assert.equal(url,"/","aucun réseau ou envoi réel n'est autorisé par ce test");
   posts.push(new URLSearchParams(o.body)); return {ok:replyOk};
  };
  await import("../devis/wizard.js?test-zenata");
  const id=x=>window.document.getElementById(x);
  assert.equal(id("step1").hidden,true);
  assert.equal(id("step2").hidden,false);
  assert.match(id("detailsDescription").textContent,/rotation de vos logements/);
  const form=id("quoteWizard");
  form.elements.namedItem("ville").value="Zenata Éco-Cité, résidence fictive";
  id("nextButton").click();
  assert.equal(id("step3").hidden,false);
  form.elements.namedItem("nom").value="Test local";
  form.elements.namedItem("telephone").value="0612345678";
  const submit=()=>form.dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
  const flush=()=>new Promise(r=>setImmediate(r));
  submit(); await flush();
  assert.equal(posts.length,0);
  assert.match(id("wizardError").textContent,/autoriser Auréa/);
  form.elements.namedItem("consentement_contact").checked=true;
  submit(); await flush();
  assert.equal(posts.length,1);
  assert.equal(id("stepSuccess").hidden,true);
  assert.match(id("wizardError").textContent,/Envoi a échoué/i);
  assert.equal(events.filter(e=>e.stage==="soumis").length,0);
  replyOk=true;
  submit(); submit(); await flush();
  assert.equal(posts.length,2,"deux tentatives seulement dont une refusée par le serveur simulé");
  assert.equal(posts[0].get("request_id"),posts[1].get("request_id"),"stable pendant le retry");
  assert.equal(posts[1].get("parcours"),"hosts");
  assert.equal(posts[1].get("source_campagne"),"site / zenata-airbnb");
  assert.equal(posts[1].get("consentement_contact"),"on");
  assert.equal(id("stepSuccess").hidden,false);
  assert.deepEqual(events.find(e=>e.stage==="soumis"),{stage:"soumis",segment:"HOSTS",source:"site-zenata-airbnb"});
 }finally{
  for(const k of keys) if(descriptors[k]) Object.defineProperty(globalThis,k,descriptors[k]); else delete globalThis[k];
  await window.close();
  await originWindow.close();
 }
});
