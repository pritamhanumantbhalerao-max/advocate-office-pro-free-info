/* Invoice client picker: in-flow suggestions; native datalist deliberately not used. */
(function(root){
 "use strict";
 const normalize=v=>String(v??"").normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("en-IN");
 const phoneKey=v=>String(v??"").replace(/\D/g,"");
 function matches(clients,query,limit=8){
  const q=normalize(query);if(!q||!Array.isArray(clients))return [];
  const digits=/^[+\d\s()-]+$/.test(q)?phoneKey(q):"";
  const found=[];
  for(const c of clients){if(!c||typeof c.name!=="string"||!c.name.trim())continue;const name=normalize(c.name),phone=phoneKey(c.phone);const score=name===q?0:name.startsWith(q)?1:name.includes(q)?2:digits&&phone.includes(digits)?3:99;if(score<99)found.push({c,score})}
  return found.sort((a,b)=>a.score-b.score||a.c.name.localeCompare(b.c.name,"en-IN")).slice(0,limit).map(x=>x.c);
 }
 function uniqueExact(clients,name){const q=normalize(name);if(!q)return null;const a=(clients||[]).filter(c=>normalize(c?.name)===q);return a.length===1?a[0]:null}
 function mount({input,list,status,getClients,onSelect,onTyped}){
  if(!input||!list||!status)return null;
  const doc=input.ownerDocument;let items=[],active=-1,typed=false,composing=false,lastSelected=null,dismissed=false,pointerSelecting=false,blurTimer=null;
  function close(){list.hidden=true;list.replaceChildren();items=[];active=-1;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");status.textContent=""}
  function select(c){if(!c)return;pointerSelecting=false;if(blurTimer!==null){clearTimeout(blurTimer);blurTimer=null;}input.value=c.name;typed=false;lastSelected=c;dismissed=true;close();onSelect(c);if(doc.activeElement!==input)input.focus({preventScroll:true});}
  function setActive(i){if(!items.length)return;active=(i+items.length)%items.length;Array.from(list.children).forEach((el,k)=>el.setAttribute("aria-selected",String(k===active)));const el=list.children[active];input.setAttribute("aria-activedescendant",el.id);if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop;else if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight;}
  function refresh(){if(composing||dismissed||doc.activeElement!==input){close();return}items=matches(getClients(),input.value);active=-1;list.replaceChildren();input.removeAttribute("aria-activedescendant");if(!items.length){list.hidden=true;input.setAttribute("aria-expanded","false");status.textContent=input.value.trim()?"No saved match. You can enter a new client. / नवीन नाव टाइप करा.":"";return}
   items.forEach((c,i)=>{const option=doc.createElement("li");option.id=list.id+"-"+i;option.setAttribute("role","option");option.setAttribute("aria-selected","false");const strong=doc.createElement("strong");strong.textContent=c.name;option.append(strong);const meta=[c.phone,c.caseNo,c.court].filter(Boolean).map(String).join(" · ");if(meta){const small=doc.createElement("small");small.textContent=meta;option.append(small)}option.addEventListener("pointerdown",e=>{pointerSelecting=true;if(e.pointerType!=="touch")e.preventDefault()});option.addEventListener("mousedown",e=>e.preventDefault());option.addEventListener("click",()=>select(c));list.append(option)});
   list.scrollTop=0;list.hidden=false;input.setAttribute("aria-expanded","true");status.textContent=items.length+" saved client suggestions / जतन केलेले पक्षकार";
  }
  input.addEventListener("compositionstart",()=>{composing=true;close()});
  input.addEventListener("compositionend",()=>{composing=false;typed=true;dismissed=false;if(lastSelected&&normalize(input.value)!==normalize(lastSelected.name)){onTyped?.(lastSelected);lastSelected=null}refresh()});
  input.addEventListener("input",e=>{typed=true;dismissed=false;if(lastSelected&&normalize(input.value)!==normalize(lastSelected.name)){onTyped?.(lastSelected);lastSelected=null}if(!composing&&!e.isComposing)refresh()});
  input.addEventListener("focus",()=>{dismissed=false;if(typed)refresh()});
  input.addEventListener("keydown",e=>{if(composing||e.isComposing)return;if(e.key==="ArrowDown"||e.key==="ArrowUp"){if(list.hidden){dismissed=false;refresh()}if(items.length){e.preventDefault();setActive(active<0?(e.key==="ArrowDown"?0:items.length-1):active+(e.key==="ArrowDown"?1:-1))}}else if(e.key==="Enter"&&!list.hidden&&active>=0){e.preventDefault();select(items[active])}else if(e.key==="Escape"){if(!list.hidden){e.preventDefault();dismissed=true;close()}}});
  // A tap on a suggestion may blur the input before click on mobile; allow the click first.
  input.addEventListener("focus",()=>{if(blurTimer!==null){clearTimeout(blurTimer);blurTimer=null}});
  function finishTyping(){if(typed){const c=uniqueExact(getClients(),input.value);if(c){lastSelected=c;onSelect(c)}typed=false}}
  // Native change fires before a Save click, so exact unique names fill in time.
  input.addEventListener("change",()=>{if(!composing&&!pointerSelecting)finishTyping()});
  function finishBlur(){blurTimer=null;if(doc.activeElement===input||pointerSelecting)return;finishTyping();dismissed=true;close()}
  input.addEventListener("blur",()=>{if(blurTimer!==null)clearTimeout(blurTimer);blurTimer=setTimeout(finishBlur,180)});
  function endPointer(){if(!pointerSelecting)return;pointerSelecting=false;if(doc.activeElement!==input){if(blurTimer!==null)clearTimeout(blurTimer);blurTimer=setTimeout(finishBlur,400)}}
  doc.addEventListener("pointerup",endPointer);doc.addEventListener("pointercancel",endPointer);
  return {close(){dismissed=true;close()},reset(){if(blurTimer!==null){clearTimeout(blurTimer);blurTimer=null}typed=false;lastSelected=null;pointerSelecting=false;dismissed=true;close()},refresh(){if(!list.hidden)refresh()}};
 }
 root.AOPInvoiceClientPicker={matches,uniqueExact,mount};
})(typeof globalThis!=="undefined"?globalThis:window);
