self.addEventListener('push',event=>{
  if(!event.data)return;
  const {id,shop,title}=event.data.json();
  event.waitUntil(self.registration.showNotification(shop+' · 新福利',{
    body:title+'，点此查看并领取体验券',tag:'offer-'+id,icon:'/park.svg',
    data:{url:'/visitor.html?offer='+encodeURIComponent(id)}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));
});
