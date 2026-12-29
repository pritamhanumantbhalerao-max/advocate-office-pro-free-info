"use strict";
(()=>{
  // Purely visual enhancement. Never touches office data, routes, or network.
  const home=document.getElementById("dashboard");
  if(document.body.classList.contains("office-lite")||!home||typeof IntersectionObserver!=="function"||typeof MutationObserver!=="function")return;
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
  const selector=[
    ".home-hero",".home-shortcut",".home-legal-card",".home-section-head",
    ".home-fee-card",".home-collection",".home-case-kpis>div",
    ".home-hearing",".home-payment-card",".home-invoice",".home-empty",".home-backup"
  ].join(",");
  let observer=null,played=new WeakSet(),observed=new Set(),frame=0;
  const visible=()=>!home.classList.contains("hidden")&&!document.body.classList.contains("locked");
  function clear(){
    observer?.disconnect();observer=null;observed.clear();played=new WeakSet();
    for(const el of home.querySelectorAll(".home-motion-play"))el.classList.remove("home-motion-play");
  }
  function scan(){
    frame=0;
    if(reduce.matches||!visible()){clear();return}
    if(!observer)observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting||!visible()||reduce.matches)continue;
        const el=entry.target;
        if(!el.isConnected){observer?.unobserve(el);observed.delete(el);continue}
        observer?.unobserve(el);observed.delete(el);played.add(el);
        el.classList.add("home-motion-play");
      }
    },{threshold:0.03,rootMargin:"0px 0px -10px 0px"});
    for(const el of observed)if(!el.isConnected){observer.unobserve(el);observed.delete(el)}
    // Static controls and rendered dashboard rows. No work happens on other pages.
    for(const el of home.querySelectorAll(selector)){
      if(!played.has(el)&&!observed.has(el)){observed.add(el);observer.observe(el)}
    }
  }
  function queue(){if(!frame)frame=requestAnimationFrame(scan)}
  home.dataset.homeMotion="observer";
  const dom=new MutationObserver(queue);
  dom.observe(home,{childList:true,subtree:true});
  const state=new MutationObserver(queue);
  state.observe(home,{attributes:true,attributeFilter:["class"]});
  // Body lock is removed only after authentication and the initial office render.
  const lock=new MutationObserver(queue);
  lock.observe(document.body,{attributes:true,attributeFilter:["class"]});
  if(reduce.addEventListener)reduce.addEventListener("change",queue);
  else if(reduce.addListener)reduce.addListener(queue);
  home.addEventListener("animationend",e=>{
    if(e.animationName==="aopHomeCardEnter")e.target.classList.remove("home-motion-play");
  });
  queue();
})();

/* Match the content and Tools menu offsets to the visible bottom bar.
   OfficeActivity already pads the WebView for Android navigation. */
(()=>{
  const nav=document.querySelector('nav.mobile-nav');
  if(!nav)return;
  const root=document.documentElement;
  if(navigator.userAgent.includes('AdvProDailyReminder/1'))root.classList.add('office-native-insets');
  const measure=()=>{
    const h=nav.offsetHeight;
    if(h)root.style.setProperty('--office-nav-height',h+'px');
  };
  measure();
  if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(nav);
  else window.addEventListener('resize',measure);
})();
