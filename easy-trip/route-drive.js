/* BK TRAVEL — itinerary drive preview (not live GPS or navigation). */
(function () {
  'use strict';
  const SVG = '<svg viewBox="0 0 44 62" width="38" height="54" aria-hidden="true"><defs><linearGradient id="bkcarpaint" x2="1" y2="0"><stop stop-color="#0c4b95"/><stop offset=".5" stop-color="#42b9f5"/><stop offset="1" stop-color="#07529c"/></linearGradient></defs><rect x="6" y="9" width="32" height="49" rx="13" fill="#132c48" opacity=".3"/><g fill="#182a38"><rect x="3" y="12" width="8" height="13" rx="3"/><rect x="33" y="12" width="8" height="13" rx="3"/><rect x="3" y="39" width="8" height="13" rx="3"/><rect x="33" y="39" width="8" height="13" rx="3"/></g><rect x="7" y="3" width="30" height="54" rx="12" stroke="#07508b" stroke-width="1.5" fill="url(#bkcarpaint)"/><path d="M12 13 Q22 8 32 13 L31 23 Q22 20 13 23Z" fill="#daf0ff"/><rect x="12" y="25" width="20" height="15" rx="4" fill="#2c8ed6"/><path d="M13 43 Q22 46 31 43 L31 49 Q22 53 13 49Z" fill="#c2e6fb"/><g fill="#fff7bc"><rect x="10" y="6" width="7" height="4" rx="2"/><rect x="27" y="6" width="7" height="4" rx="2"/></g><g fill="#ff574c"><rect x="10" y="51" width="7" height="3" rx="1.5"/><rect x="27" y="51" width="7" height="3" rx="1.5"/></g></svg>';
  let run = null, lastRequest = 0;
  const cached = new Map();
  const valid = p => Array.isArray(p?.ll) && p.ll.length === 2 && p.ll.every(Number.isFinite) && Math.abs(p.ll[0]) <= 90 && Math.abs(p.ll[1]) <= 180;
  const distance = (a,b) => {const rad=Math.PI/180, y=(b[0]-a[0])*rad,x=(b[1]-a[1])*rad;const h=Math.sin(y/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(x/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(h)));};
  function routePath(json) {
    const leg = json?.routes?.[0]?.legs?.[0];
    if (json?.code !== 'Ok' || !leg || !Array.isArray(leg.steps)) throw Error('NoRoute');
    const coords = [];
    for (const step of leg.steps) for (const xy of step.geometry?.coordinates || []) {
      const p=[xy[1],xy[0]];
      if (valid({ll:p}) && (!coords.length || distance(coords.at(-1),p)>0.1)) coords.push(p);
    }
    if (coords.length < 2) throw Error('NoGeometry');
    const cum=[0]; for(let i=1;i<coords.length;i++) cum.push(cum[i-1]+distance(coords[i-1],coords[i]));
    return {coords,cum,total:cum.at(-1),duration:leg.duration};
  }
  function sample(route, fraction) {
    const d=Math.max(0,Math.min(1,fraction))*route.total;
    let lo=0,hi=route.cum.length-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(route.cum[mid]<=d)lo=mid;else hi=mid;}
    const a=route.coords[lo],b=route.coords[hi],t=Math.max(0,Math.min(1,(d-route.cum[lo])/(route.cum[hi]-route.cum[lo]||1)));
    const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const heading=Math.atan2((b[1]-a[1])*Math.cos(p[0]*Math.PI/180),b[0]-a[0])*180/Math.PI;
    return {p,heading};
  }
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  function visible(r) {const m=document.getElementById('bkoMap'),fs=document.getElementById('bkoMapFs');return run===r&&!r.stopped&&r.map.getContainer().isConnected&&((m&&!m.hidden)||(fs&&!fs.hidden));}
  async function route(a,b,r) {
    if(distance(a,b)<8) return null;
    const key=[a,b].map(p=>p.map(x=>x.toFixed(5)).join(',')).join(';');
    if(cached.has(key))return cached.get(key);
    await sleep(Math.max(0,1100-(Date.now()-lastRequest)));
    if(!visible(r))throw Error('closed');
    lastRequest=Date.now();
    const coords=[a,b].map(p=>p[1].toFixed(5)+','+p[0].toFixed(5)).join(';');
    const controller=new AbortController();r.controller=controller;
    const timer=setTimeout(()=>controller.abort(),9000);
    try {
      const res=await fetch('https://routing.openstreetmap.de/routed-car/route/v1/driving/'+coords+'?steps=true&geometries=geojson&overview=false',{signal:controller.signal,credentials:'omit'});
      if(!res.ok)throw Error('RouteUnavailable');
      const body=await res.json(),path=routePath(body);
      // Never animate a snapped route if it starts or ends far from the scheduled point.
      if(distance(path.coords[0],a)>1000||distance(path.coords.at(-1),b)>1000)throw Error('FarSnap');
      if(cached.size>=80)cached.delete(cached.keys().next().value);
      cached.set(key,path);return path;
    } finally {clearTimeout(timer);if(r.controller===controller)r.controller=null;}
  }
  function place(r,p,heading) {
    if(!r.marker)r.marker=r.L.marker(p,{interactive:false,zIndexOffset:2500,icon:r.L.divIcon({className:'bk-drive-icon',html:'<div class="bk-drive-car">'+SVG+'</div>',iconSize:[38,54],iconAnchor:[19,27]})}).addTo(r.map);
    r.marker.setLatLng(p);const car=r.marker.getElement()?.querySelector('.bk-drive-car');if(car&&Number.isFinite(heading))car.style.transform='rotate('+heading+'deg)';
  }
  function caption(r,p,index,label) {
    r.kicker.textContent=label+' · '+p.day+'일차 · '+(index+1)+'/'+r.points.length;
    r.name.textContent=p.place||p.title||'일정 장소';
    r.detail.textContent=[p.time,p.title&&p.title!==p.place?p.title:''].filter(Boolean).join(' · ');
  }
  function stop() {
    if(!run)return;const r=run;run=null;r.stopped=true;
    clearTimeout(r.launch);r.controller?.abort();r.observer?.disconnect();
    if(r.marker)try{r.map.removeLayer(r.marker);}catch{}
    r.panel.remove();
  }
  async function hold(r,ms) {let elapsed=0, prev=performance.now();while(visible(r)&&elapsed<ms){await sleep(60);const now=performance.now();if(!r.paused)elapsed+=Math.min(now-prev,150);prev=now;}}
  async function drive(r,path) {
    const duration=Math.min(9800,Math.max(2300,2000+Math.sqrt(path.total)*26));
    let elapsed=0,prev=performance.now();
    while(visible(r)&&elapsed<duration){await new Promise(requestAnimationFrame);const now=performance.now();if(!r.paused)elapsed+=Math.min(now-prev,120);prev=now;if(!visible(r))return;const {p,heading}=sample(path,elapsed/duration);place(r,p,heading);}
  }
  async function play(r) {
    if(!visible(r))return;
    for(let i=0;i<r.points.length&&visible(r);i++) {
      const p=r.points[i],prev=r.points[i-1];let routeFailed=false;
      if(i>0&&prev.day===p.day&&valid(prev)&&valid(p)){
        caption(r,p,i,'이동 중 · 도로 경로 확인');
        try {
          const path=await route(prev.ll,p.ll,r);if(!visible(r))return;
          if(path){caption(r,p,i,'🚘 이동 중');await drive(r,path);}
        }catch{
          if(!visible(r))return;
          routeFailed=true;caption(r,p,i,'도로 경로를 불러오지 못함');
          await hold(r,1200);
          // No fake straight-line driving when route service is unavailable.
        }
      }
      if(!visible(r))return;
      if(valid(p)){
        place(r,p.ll);
        if(!r.map.getBounds().contains(p.ll))r.map.panTo(p.ll,{animate:true,duration:.5});
        caption(r,p,i,routeFailed?'경로 확인 불가 · 다음 장소':i===0||prev?.day!==p.day?'출발 · 일정 시작':'도착');
      }else{
        caption(r,p,i,'위치 미확인 · 일정 장소');
      }
      await hold(r,2400);
    }
    if(visible(r)){r.kicker.textContent='일정 미리보기 완료';r.pause.disabled=true;r.pause.textContent='완료';}
  }
  function update(map,L,pts,enabled) {
    if(!enabled||!map||!Array.isArray(pts)||!pts.length||!pts.some(valid)){stop();return false;}
    const points=pts.map(p=>({ll:valid(p)?p.ll.slice():null,day:Number(p.day)||1,place:String(p.place||''),title:String(p.title||''),time:String(p.time||'')}));
    const signature=JSON.stringify(points);
    if(run&&run.map===map&&run.signature===signature&&visible(run))return true;
    stop();
    const panel=document.createElement('section');panel.className='bk-drive-panel';panel.setAttribute('aria-label','자동차 동선 미리보기');
    panel.innerHTML='<div class="bk-drive-kicker" role="status" aria-live="polite">🚘 도로 동선 준비 중</div><strong class="bk-drive-name">일정 순서대로 출발</strong><div class="bk-drive-detail"></div><div class="bk-drive-actions"><button type="button" data-drive-pause>일시정지</button><button type="button" data-drive-replay>처음부터</button><small>경로: <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener noreferrer">OSRM</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer">지도 수정</a></small></div>';
    map.getContainer().append(panel);
    L.DomEvent.disableClickPropagation(panel);L.DomEvent.disableScrollPropagation(panel);
    const r={map,L,points,signature,panel,kicker:panel.querySelector('.bk-drive-kicker'),name:panel.querySelector('.bk-drive-name'),detail:panel.querySelector('.bk-drive-detail'),pause:panel.querySelector('[data-drive-pause]'),marker:null,paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
    run=r;
    if(r.paused)r.pause.textContent='재생';
    r.pause.onclick=()=>{r.paused=!r.paused;r.pause.textContent=r.paused?'재생':'일시정지';};
    panel.querySelector('[data-drive-replay]').onclick=()=>{stop();update(map,L,points,true);};
    const close=()=>{if(!visible(r))stop();};
    r.observer=new MutationObserver(close);
    for(const id of ['bkoMap','bkoMapFs']){const e=document.getElementById(id);if(e)r.observer.observe(e,{attributes:true,attributeFilter:['hidden','class']});}
    r.launch=setTimeout(async()=>{while(visible(r)&&r.paused)await sleep(100);if(visible(r))await play(r);},850);return true;
  }
  window.BKRouteDrive={update,stop};
  if(typeof module!=='undefined')module.exports={routePath,sample,distance};
})();
