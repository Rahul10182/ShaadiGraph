// Bundle real, fixture-only UI snapshots with the stylesheet for offline playback.
import { readFileSync, readdirSync } from "node:fs";
export function renderReplay(frames) {
  const dir = "dist/assets/";
  const css = readFileSync(
    dir + readdirSync(dir).find((f) => f.endsWith(".css")),
    "utf8",
  ).replace(
    /url\(["']?\/assets\/([^"')]+)["']?\)/g,
    (_, file) =>
      "url(data:font/woff2;base64," +
      readFileSync(dir + file).toString("base64") +
      ")",
  );
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ShaadiGraph · Recorded walkthrough</title>
 <style>${css}
 body{margin:0;overflow:hidden}#screen{overflow:hidden;height:calc(100dvh - 115px)}#screen>div{width:1240px;transform-origin:0 0}
 #bar{position:fixed;bottom:0;left:0;right:0;min-height:115px;padding:16px 4%;display:flex;align-items:center;gap:18px;background:#481229;color:white}
 #bar div{flex:1}#bar small{color:#ffdda3}#bar p{margin:6px 0 0;font-size:clamp(13px,1.6vw,22px)}#bar button{color:#481229}
 @media(max-width:700px){#bar{flex-wrap:wrap;gap:6px}#bar div{flex-basis:100%}}
 </style>
 <div id="screen" inert><div></div></div>
 <section id="bar"><div><small></small><p></p></div><button id="prev">Back</button><button id="pause">Pause</button><button id="next">Next</button></section>
 ${frames.map((f) => '<template data-focus="' + f.focus + '">' + f.html + "</template>").join("")}
 <script>
 const slides=[...document.querySelectorAll("template")],captions=${JSON.stringify(frames.map((f) => f.caption))},stage=document.querySelector("#screen>div"),bar=document.querySelector("#bar"),pause=document.querySelector("#pause")
 let i=0,playing=true,timer
 function fit(){
 const height=innerHeight-bar.offsetHeight,scale=Math.min(innerWidth/1240,height/740)
 const box=stage.querySelector(slides[i].dataset.focus)
 const y=Math.max(0,Math.min(stage.scrollHeight-height/scale,box.offsetTop-20))
 stage.style.transform='translate('+((innerWidth-1240*scale)/2)+'px,'+(-y*scale)+'px) scale('+scale+')'
 stage.parentElement.style.height=height+'px'
 }
 function draw(index){
 i=(index+slides.length)%slides.length
 stage.replaceChildren(slides[i].content.cloneNode(true))
 bar.querySelector('small').textContent='SHAADIGRAPH · OFFLINE REPLAY · '+(i+1)+' / '+slides.length
 bar.querySelector('p').textContent=captions[i]
 pause.textContent=playing?'Pause':'Play'
 fit()
 clearTimeout(timer)
 if(playing)timer=setTimeout(()=>draw(i+1),7000)
 }
 document.querySelector('#prev').onclick=()=>draw(i-1)
 document.querySelector('#next').onclick=()=>draw(i+1)
 pause.onclick=()=>{playing=!playing;draw(i)}
 window.onresize=fit
 draw(0);document.fonts.ready.then(fit)
 </script></html>`;
}
