/* BK TRAVEL private live price connection: no public API key or quota access. */
(function(){
'use strict';
const base='https://bk-travel-live-fares.springaura6.chatgpt.site';
const pending=new Map();
const date=v=>/^\d{6}$/.test(v||'')?'20'+v.slice(0,2)+'-'+v.slice(2,4)+'-'+v.slice(4):v||'';
function air(el){
 const a=el.querySelector('a.bd-go');if(!a)return null;
 const u=new URL(a.href);const t=u.pathname.match(/\/transport\/flights\/([a-z]{3})\/([a-z]{3})\/(\d{6})\/(\d{6})/i);
 if(!t)return {kind:'flight',from:(u.pathname.match(/\/flights\/([a-z]{3})/i)||[])[1]?.toUpperCase()||'',adults:u.searchParams.get('adults')||'1'};
 return {kind:'flight',from:t[1].toUpperCase(),to:t[2].toUpperCase(),start:date(t[3]),end:date(t[4]),adults:u.searchParams.get('adults')||u.searchParams.get('adultsv2')||'1'};
}
function stay(el){
 const a=el.querySelector('a.st-go');if(!a)return null;const u=new URL(a.href);
 const sub=el.querySelector('.bd-sub')?.textContent||'';
 return {kind:'stay',place:sub.split(' · ')[0].trim()||u.searchParams.get('ss')||'',start:u.searchParams.get('checkin')||'',end:u.searchParams.get('checkout')||'',adults:u.searchParams.get('group_adults')||'1'};
}
function put(parent,tag,content,cls){const e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;parent.append(e);return e}
function card(el,q){
 if(el.dataset.bkLive==='1'||!q)return;el.dataset.bkLive='1';const head=el.querySelector('.bd-head b');if(head)head.textContent=q.kind==='flight'?'✈️ 직항 왕복 실시간 최저가':'🏨 실시간 숙소 최저가';
 const w=document.createElement('div');w.className='bk-live-card';const note=put(w,'p','실제 가격 조회 전 · 추정가는 표시하지 않습니다.','bk-live-note');
 const box=document.createElement('div');box.className='bk-live-result';w.append(box);
 const b=put(w,'button','실시간 최저가 조회','bk-live-btn');b.type='button';
 const overseas=el.closest('#bkoDeal,.bko-step2');const people=overseas?.querySelector('.bko-sub')?.textContent||'';
 const adult=people.match(/어른\s*(\d+)/);if(adult)q.adults=adult[1];
 if(/어린이\s*\d+/.test(people)){note.textContent='현재 성인 요금만 조회합니다. 어린이 요금은 결제 전 별도 확인하세요.';}
 b.onclick=()=>{const req=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();const url=new URL(base);Object.entries(q).forEach(([k,v])=>{if(v)url.searchParams.set(k,v)});url.searchParams.set('request_id',req);
 const pop=window.open(url.href,'bk-live-'+req);if(!pop){location.assign(url.href);return;}pending.set(req,{pop,box,note,q,at:Date.now()});note.textContent='비공개 조회 페이지에서 날짜와 인원을 확인하고 조회하세요.'};
 el.append(w);
}
function scan(){for(const [id,v] of pending)if(Date.now()-v.at>600000||!v.box.isConnected)pending.delete(id);
 document.querySelectorAll('.best-deal.air:not(.is-none)').forEach(el=>card(el,air(el)));document.querySelectorAll('.best-deal.stay').forEach(el=>card(el,stay(el)));
 const bko=document.getElementById('bkoDeal');if(bko){const head=bko.querySelector('.bko-h b');if(head&&head.textContent!=='✈️🏨 실시간 항공권·숙소 조회')head.textContent='✈️🏨 실시간 항공권·숙소 조회';const fine=bko.querySelector('.bko-fine');if(fine&&fine.textContent!=='실시간 조회 결과를 확인한 뒤 예약하고, 실제 예약 완료만 일정에 등록하세요.')fine.textContent='실시간 조회 결과를 확인한 뒤 예약하고, 실제 예약 완료만 일정에 등록하세요.';}
}
window.addEventListener('message',ev=>{if(ev.origin!==base||ev.data?.type!=='BK_LIVE_FARE')return;const p=pending.get(ev.data.requestId);if(!p||ev.source!==p.pop||!p.box.isConnected)return;const d=ev.data.result, q=ev.data.query;
 if(!d||typeof d.checkedAt!=='string'||!q||q.kind!==p.q.kind)return;
 if(q.kind==='flight'&&(p.q.from&&q.from!==p.q.from||p.q.to&&q.to!==p.q.to))return;
 if(p.q.start&&q.start!==p.q.start||p.q.end&&q.end!==p.q.end||p.q.adults&&String(q.adults)!==String(p.q.adults)){p.note.textContent='변경한 조건의 결과는 조회 페이지에서 확인하세요.';return;}
 p.box.replaceChildren();p.note.textContent='조회 '+new Date(d.checkedAt).toLocaleString('ko-KR')+' · '+Number(d.completed)+'/'+Number(d.attempted)+'개 검색망 응답';
 if(!d.offer||!Number.isFinite(d.offer.price)||d.offer.price<=0){put(p.box,'p','확인 가능한 금액 없음');return;}
 put(p.box,'strong',Math.round(d.offer.price).toLocaleString('ko-KR')+'원','bk-live-price');put(p.box,'p',String(d.offer.label||''));
 if(d.offer.title)put(p.box,'b',String(d.offer.title));
 for(const f of d.offer.legs||[]){put(p.box,'p',String(f.airline||'')+' '+String(f.number||'')+' · '+String(f.from||'')+' → '+String(f.to||'')+' · '+String(f.departure||''));}
 try{const url=new URL(d.offer.link);if(url.protocol==='https:'&&!url.username&&!url.password){const a=put(p.box,'a','예약 가능 여부 확인','bk-live-btn');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer'}}catch{}
 put(p.box,'small',String(d.coverage||'비교된 검색 결과 기준, 최종 결제 전 확인하세요.'));
});
let queued=false;function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;scan()})}}
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
})();
