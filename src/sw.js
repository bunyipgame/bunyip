/* BUNYIP service worker. Bump CACHE when the app shell changes. */
var CACHE = 'bunyip-shell-v2';
var SHELL = [
  './',
  './index.html',
  './config.js',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png'
];

self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE).then(function(cache){ return cache.addAll(SHELL); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function isApiRequest(url){
  try{
    var u = new URL(url);
    if(u.hostname === 'supabase.co' || u.hostname.endsWith('.supabase.co')) return true;
    if(u.pathname.indexOf('/rest/v1/') !== -1) return true;
  }catch(e){}
  return false;
}

function isHtmlRequest(request, url){
  if(request.mode === 'navigate') return true;
  var accept = request.headers.get('accept') || '';
  if(accept.indexOf('text/html') !== -1) return true;
  var path = url.pathname;
  if(/\/index\.html$/.test(path)) return true;
  if(/\/bunyip\/?$/.test(path)) return true;
  return false;
}

function putCache(request, response){
  if(!response || !response.ok) return response;
  var copy = response.clone();
  caches.open(CACHE).then(function(cache){ cache.put(request, copy); });
  return response;
}

self.addEventListener('fetch', function(event){
  var request = event.request;
  if(request.method !== 'GET') return;
  if(isApiRequest(request.url)) return; /* never cache Supabase; let the network handle it */

  var url = new URL(request.url);
  if(url.origin !== self.location.origin) return;

  if(isHtmlRequest(request, url)){
    event.respondWith(
      fetch(request).then(function(res){ return putCache(request, res); })
        .catch(function(){
          return caches.match(request).then(function(cached){
            return cached || caches.match('./index.html');
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function(cached){
      var fetched = fetch(request).then(function(res){ return putCache(request, res); }).catch(function(){ return cached; });
      return cached || fetched;
    })
  );
});
