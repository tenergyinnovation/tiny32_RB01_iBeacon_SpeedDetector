// Lightweight JS to call /api/wifi/scan and /api/wifi/save (POST JSON)
(function(){
  // helper to fetch JSON with timeout
  function fetchJson(url, opts, timeoutMs=8000){
    return new Promise((resolve,reject)=>{
      const controller = new AbortController();
      const id = setTimeout(()=>controller.abort(), timeoutMs);
      fetch(url, Object.assign({}, opts, {signal: controller.signal}))
        .then(r=>{ clearTimeout(id); if(!r.ok) return r.text().then(t=>reject(new Error(t||r.statusText))); return r.json(); })
        .then(resolve).catch(err=>{ clearTimeout(id); reject(err); });
    });
  }

  // Expose functions used by inline ap_mode.html script
  window.apWifi = {
    scan: function(){ return fetchJson('/api/wifi/scan'); },
    save: function(ssid,password){
      return fetchJson('/api/wifi/save', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ssid: ssid, password: password})}, 10000);
    }
  };

  // If page uses legacy /scan or /connect, this script is still harmless.
})();
