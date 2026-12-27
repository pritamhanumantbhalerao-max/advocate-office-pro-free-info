// Only cache the offline reader shell on explicit request. No private responses in Cache Storage.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&new URL(event.request.url).origin===self.location.origin){
 const url=new URL(event.request.url);
 if(['/case-offline.html','/brief-vault.js'].includes(url.pathname)&&!url.search){
  event.respondWith(fetch(event.request).catch(async()=> (await caches.open('aop-brief-shell-v1')).match(event.request)));return
 }
 event.respondWith(fetch(event.request));
}});

self.addEventListener('push',event=>{event.waitUntil(self.registration.showNotification('Advocate Office PRO',{body:'A platform update is available. Open the app to view it.',icon:'/icon-192.png',badge:'/icon-192.png',tag:'advpro-platform-update',data:{path:'/office.html'}}));});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});const url=new URL('/office.html',self.location.origin).href;for(const client of all){if(client.url===url){await client.focus();return;}}await self.clients.openWindow(url);})());});
