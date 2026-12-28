(()=>{
 'use strict';
 const hero=document.querySelector('.auth-page .auth-brand');
 if(!hero || hero.querySelector('.lp-tide'))return;
 const svg=(host,cls,box)=>{
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
  s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');s.setAttribute('class',cls);
  s.setAttribute('viewBox',box);s.setAttribute('fill','none');host.prepend(s);return s;
 };
 function line(s,d){
  const p=document.createElementNS(s.namespaceURI,'path');
  p.setAttribute('d',d);p.setAttribute('pathLength','1');p.setAttribute('stroke','currentColor');
  p.setAttribute('stroke-linejoin','round');p.setAttribute('stroke-linecap','round');s.append(p);
 }
 const overview=hero.querySelector('.auth-logo-wrap');
 if(overview){
  const mark=svg(overview,'lp-emblem','0 0 110 68');
  mark.setAttribute('stroke-width','1.45');
  line(mark,'M7 23L55 3L103 23Z M12 27H98 M4 64H106 M9 60H101');
  line(mark,'M15 31H29M18 31V56H26V31 M81 31H95M84 31V56H92V31 M55 30V55M47 55H63');
  line(mark,'M38 35H72 M40 35L33 47H47Z M70 35L63 47H77Z M33 47Q40 56 47 47 M63 47Q70 56 77 47');
 }
 const waves=svg(hero,'lp-tide','0 0 1200 200'),sky=svg(hero,'lp-sky','0 0 1200 600');
 for(const s of [waves,sky])s.setAttribute('preserveAspectRatio','none');
 for(let i=0;i<13;i++)line(waves,'M0 '+(122+i*4)+' C400 '+(280-i*9)+' 680 '+(-130+i*13)+' 1200 '+(82+i*4));
 const back=waves.cloneNode(true);
 back.classList.add('lp-back');hero.prepend(back);
 for(const n of [2,7,11])waves.children[n].classList.add('lp-comet');
 for(let i=0;i<60;i++){
  const dot=document.createElementNS(sky.namespaceURI,'circle');
  dot.setAttribute('cx',(i*347+47)%1200);dot.setAttribute('cy',(i*193+25)%600);
  dot.setAttribute('r',.65+i%4*.32);dot.setAttribute('fill','currentColor');dot.style.setProperty('--phase',-(i%17)*.32+'s');sky.append(dot);
 }
 // These decorative layers never receive input or alter form fields.
 function decorate(host,kind,count){
  if(!host)return;
  const layer=document.createElement('div');
  layer.className='gold-scene '+kind;
  layer.setAttribute('aria-hidden','true');
  const stars=sky.cloneNode(false);
  for(let i=0;i<count;i++)stars.append(sky.children[i].cloneNode(true));
  layer.append(stars, waves.cloneNode(true), back.cloneNode(true));
  host.prepend(layer);
 }
 decorate(document.body,'gold-horizon',48);
 decorate(document.querySelector('.login-form-pane'),'gold-paper',22);
})();
