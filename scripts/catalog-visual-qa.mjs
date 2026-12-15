import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

await mkdir("qa-artifacts",{recursive:true});
const browser = await chromium.launch({ executablePath: process.env.APTUS_CHROME || undefined });
const comparisons=[];
const differences=[];
const groups=[
 ["header",".site-header",".aptus-header",["borderRadius","backgroundImage","boxShadow","backdropFilter","minHeight","paddingTop","paddingRight"]],
 ["cover",".cover-section",".catalog-home .cover-section",["borderRadius","minHeight","boxShadow"]],
 ["cover-copy",".cover-copy",".catalog-home .cover-copy",["width","paddingTop","paddingBottom","paddingLeft","paddingRight"]],
 ["cover-vignette",".cover-hero",".catalog-home .cover-hero",["backgroundImage","filter","backdropFilter","inset"],"::before"],
 ["cover-image-effects",".cover-visual",".catalog-home .cover-visual",["backgroundImage","filter","backdropFilter","maskImage","display"],"::after"],
 ["cover-title",".cover-hero h1",".catalog-home .cover-hero h1",["fontWeight","color","textShadow"]],
 ["cover-emphasis",".cover-hero h1 em",".catalog-home .cover-hero h1 em",["fontWeight","color"]],
 ["cover-english",".cover-en--side",".catalog-home .cover-en--side",["fontSize","fontWeight","lineHeight","color","textShadow"]],
 ["about-intro",".about-intro",".catalog-home .about-intro",["gridTemplateColumns","gap","paddingTop","borderRadius","backgroundImage"]],
 ["about-title",".about-section h2",".catalog-home .about-section h2",["fontSize","fontWeight","lineHeight"]],
 ["about-intro-title",".about-intro-text h3",".catalog-home .about-intro-text h3",["fontSize","fontWeight","lineHeight"]],
 ["about-badge",".about-badge",".catalog-home .about-badge",["width","height","backgroundImage","borderRadius"]],
 ["about-badge-plus",".about-badge sup",".catalog-home .about-badge sup",["fontSize","lineHeight","position","top","verticalAlign"]],
 ["mission-grid",".mission-grid",".catalog-home .mission-grid",["gridTemplateColumns","gap"]],
 ["mission-card",".mission-card",".catalog-home .mission-card",["paddingTop","borderRadius","boxShadow","backgroundColor"]],
 ["mission-heading",".mission-card h4",".catalog-home .mission-card h4",["fontSize","fontWeight","lineHeight"]],
 ["about-philosophy",".about-philosophy",".catalog-home .about-philosophy",["gridTemplateColumns","gap"]],
 ["about-slogan",".about-slogan",".catalog-home .about-slogan",["paddingTop","borderRadius","backgroundImage"]],
 ["about-goals",".goal-list",".catalog-home .goal-list",["borderRadius","paddingTop","paddingRight"]],
 ["system-grid",".system-grid",".catalog-home .system-grid",["gridTemplateColumns","gap","alignItems"]],
 ["system-copy",".system-copy",".catalog-home .system-copy",["borderRadius","backgroundImage","boxShadow","paddingTop","paddingRight"]],
 ["system-picture",".system-picture",".catalog-home .system-picture",["borderRadius","minHeight","paddingTop","gap"]],
 ["system-cad",".system-cad",".catalog-home .system-cad",["aspectRatio","backgroundColor"]],
 ["parts-frame",".model-frame",".catalog-home .model-frame",["aspectRatio","width"]],
 ["parts-pin",".pin",".catalog-home .pin",["borderRadius","backgroundColor","width","height"]],
 ["footer",".site-footer",".aptus-footer",["borderRadius","backgroundColor","boxShadow"]],
];
async function styles(page,selector,keys,pseudo=null){
  return page.locator(selector).first().evaluate((el,{names,pseudo})=>{
    const css=getComputedStyle(el,pseudo);
    const canonical=value=>String(value).replaceAll("to left","270deg").replaceAll("to right","90deg").replaceAll("to bottom","180deg").replaceAll("to top","0deg");
    return Object.fromEntries(names.map(key=>[key,canonical(css[key])]));
  },{names:keys,pseudo});
}
async function capture(page,name,selector){
  if(selector) await page.locator(selector).first().evaluate(el=>window.scrollTo({top:scrollY+el.getBoundingClientRect().top-116,behavior:"instant"}));
  else await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await page.screenshot({type:"jpeg",quality:80,path:"qa-artifacts/"+name+".jpg"});
}
try{
 for(const [name,width,height] of [["desktop",1440,1000],["mobile",390,844]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:name==="desktop"?0.667:1});
  const reference=await context.newPage();
  const website=await context.newPage();
  const aboutPage=await context.newPage();
  await reference.goto("http://127.0.0.1:3001/",{waitUntil:"networkidle"});
  await website.goto("http://127.0.0.1:3000/",{waitUntil:"networkidle"});
  await aboutPage.goto("http://127.0.0.1:3000/about",{waitUntil:"networkidle"});
  await reference.evaluate(()=>document.fonts.ready);
  await website.evaluate(()=>document.fonts.ready);
  // This fixture uses the catalog's real shared card classes and original stylesheet cascade.
  await reference.evaluate(()=>{
    const el=document.createElement("article");el.className="part-card qa-card";
    el.style.cssText="position:absolute;left:-9999px;top:0;width:320px";
    el.innerHTML='<div class="part-image"></div><div class="part-caption"><h3>APTUS</h3><p class="preview-excerpt">APTUS</p><a class="card-more">APTUS</a></div>';
    document.body.append(el);
  });
  for(const [component,refSelector,siteSelector,keys,pseudo]of groups){
    const expected=await styles(reference,refSelector,keys,pseudo);
    const actual=await styles(/^(about|mission)/.test(component)?aboutPage:website,siteSelector,keys,pseudo);
    const mismatch=keys.filter(key=>expected[key]!==actual[key]);
    comparisons.push({viewport:name,component,expected,actual,mismatch});
    for(const key of mismatch) differences.push(name+" "+component+" "+key+": "+actual[key]+" != "+expected[key]);
  }
  await reference.evaluate(()=>document.querySelector(".qa-card").remove());
  await capture(reference,name+"-catalog-cover",null,name==="desktop");
  await capture(website,name+"-website-cover",null,true);
  const fontSize = page => page.locator(".cover-hero h1").evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  const ratio = (await fontSize(website)) / (await fontSize(reference));
  // The website hero is intentionally more compact than the catalog (roughly 79%).
  assert.ok(ratio >= .77 && ratio <= .81, "Persian title should retain the approved compact scale: " + ratio);
  assert.equal(await website.locator(".cover-hero h1").innerHTML(),await reference.locator(".cover-hero h1").innerHTML(),"Catalog title text and emphasis");
  assert.deepEqual(await website.locator(".system-copy p").allTextContents(),await reference.locator(".system-copy p").allTextContents(),"Catalog AIPS paragraphs");
  const aboutText="#about .about-intro-text h3, #about .about-intro-text p, #about .mission-card h4, #about .mission-card p, #about .about-slogan strong, #about .about-slogan p, #about .goal-list li span";
  assert.deepEqual(await aboutPage.locator(aboutText).allTextContents(),await reference.locator(aboutText).allTextContents(),"Catalog About content");
  await capture(reference,name+"-catalog-about","#about",true);
  await capture(aboutPage,name+"-website-about","#about");
  if(name==="desktop"){
    await capture(reference,"catalog-applications",".applications-grid",true);
    await capture(website,"website-types-showcase",".home-showcase");
    await capture(website,"website-product-grid",".catalog-home .model-frame",true);
    await capture(reference,"catalog-system",".system-grid");
    await capture(website,"website-system",".catalog-home .system-grid",true);
    await capture(website,"website-footer",".aptus-footer",true);
  }
  await context.close();
 }
 await writeFile("qa-artifacts/catalog-style-comparison.json",JSON.stringify(comparisons,null,2));
 console.log("Catalog visual comparison:",JSON.stringify(comparisons));
 if(differences.length){
  const diagnostic=await browser.newPage();
  await diagnostic.goto("http://127.0.0.1:3000/",{waitUntil:"networkidle"});
  console.log("Backdrop CSS diagnostic:",await diagnostic.evaluate(async()=>{
    const texts=await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(async link=>await (await fetch(link.href)).text()));
    return {supports:CSS.supports("backdrop-filter","blur(18px)"),rules:texts.flatMap(css=>(css.match(/[^{}]*aptus-(?:header|content-card|applications)[^{}]*\\{[^}]*\\}/g)||[]).filter(rule=>rule.includes("backdrop")))};
  }));
  await diagnostic.close();
 }
 assert.deepEqual(differences,[],"Shared components must match the actual catalog's computed styles.");
 console.log("PASS: catalog cover text, emphasis, effects, component diagram and AIPS introduction match at desktop and mobile sizes; website navigation retained.");
}finally{await browser.close();}

