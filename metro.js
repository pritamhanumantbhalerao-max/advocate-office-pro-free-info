/* Cursor light is local to the hovered tile. No event interception. */
(()=>{
  const fine=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  let frame=0,item,x,y;
  function draw(){
    frame=0;
    if(!item||!item.isConnected||!fine.matches)return;
    const rect=item.getBoundingClientRect();
    item.style.setProperty('--mx-x',Math.round(x-rect.left)+'px');
    item.style.setProperty('--mx-y',Math.round(y-rect.top)+'px');
  }
  document.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||!fine.matches||!(e.target instanceof Element))return;
    item=e.target.closest('button,.button,.btn,summary,.guide-card,.case-card-top,.case-date-tile,.stat,.tile,.wallet-stats>div,.calendar-metrics>div,.topbar nav a,[role=tab]');
    if(!item)return;
    x=e.clientX;y=e.clientY;
    if(!frame)frame=requestAnimationFrame(draw);
  },{passive:true});
})();
