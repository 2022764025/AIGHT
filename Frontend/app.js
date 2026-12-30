
// AIGHT_RM_HOTELS_20261230
var hmOpen=false, hmItems=null, hmFound=[], hmMessage='', hmQuery='', hmBusy=false;
async function hmRequest(path,body){
 const r=await fetch('/api/apify/rm-hotels'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const j=await r.json(); if(!r.ok||j.ok===false)throw Error(typeof j.detail==='string'?j.detail:j.message||'요청 실패'); return j;
}
async function hmLoad(){try{hmItems=(await hmRequest('')).hotels; if(document.querySelector('[data-aight-rm-view]'))render();}catch(e){hmMessage=e.message;}}
function hmUI(){return `<section class="panel"><h3>호텔 관리</h3><form id="hmSearch" style="display:flex;gap:8px"><input class="field" id="hmQuery" placeholder="호텔명 또는 지역명 검색" value="${esc(hmQuery)}" required><button class="primary" ${hmBusy?'disabled':''}>검색</button></form><p class="small" role="status">${esc(hmMessage)}</p>${hmFound.map((h,i)=>`<div class="aight-rm-archive-row"><div><strong>${esc(h.name)}</strong><p class="small">${esc(h.address||'주소 미제공')} · ${esc(String(h.grade||'등급 미제공'))}</p>${h.coordinates?.latitude?`<a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${encodeURIComponent(h.coordinates.latitude+','+h.coordinates.longitude)}">지도 확인</a>`:''}</div><button data-hm-add="${i}" ${hmBusy?'disabled':''}>추가</button></div>`).join('')}<h3>등록 호텔 (${hmItems?.length||0}개)</h3>${(hmItems||[]).map(h=>`<div class="aight-rm-archive-row"><div><strong>${esc(h.name)}</strong><p class="small">${esc(h.address||(!h.token?'기존 등록 호텔 · 주소 미확인':'주소 미제공'))}</p></div>${h.fixed?'비교 기준':`<button class="danger" data-hm-delete="${esc(h.id)}" ${hmBusy?'disabled':''}>삭제</button>`}</div>`).join('')}</section>`;}
function hmBind(){
 const form=document.getElementById('hmSearch'); if(!form)return;
 const run=async(fn)=>{if(hmBusy)return;hmBusy=true;hmMessage='처리 중';render();try{await fn();hmMessage='완료';}catch(e){hmMessage=e.message;}finally{hmBusy=false;render();}};
 form.onsubmit=e=>{e.preventDefault();hmQuery=document.getElementById('hmQuery').value.trim();run(async()=>{hmFound=(await hmRequest('/search',{query:hmQuery})).hotels;});};
 document.querySelectorAll('[data-hm-add]').forEach(b=>b.onclick=()=>run(async()=>{hmItems=(await hmRequest('/add',{id:hmFound[Number(b.dataset.hmAdd)].id})).hotels;}));
 document.querySelectorAll('[data-hm-delete]').forEach(b=>b.onclick=()=>{if(confirm('비교 대상에서 삭제할까요?'))run(async()=>{hmItems=(await hmRequest('/delete',{id:b.dataset.hmDelete})).hotels;});});
}
function hmLowest(groupRows,archive){
 const names=archive? [...new Set(groupRows.map(r=>r.호텔명))] : (hmItems?hmItems.map(h=>h.name):aightV9Lowest(groupRows).map(x=>x.hotel));
 return names.map(hotel=>{const valid=groupRows.filter(r=>r.호텔명===hotel&&Number(r['1박요금'])>0).sort((a,b)=>Number(a['1박요금'])-Number(b['1박요금']));return {hotel,price:valid.length?Number(valid[0]['1박요금']):null,room:valid[0]?.객실명||''};});
}

const holidayCountries = [['KR', '한국', '🇰🇷', '#087f92'], ['CN', '중국', '🇨🇳', '#a76b21'], ['TW', '대만', '🇹🇼', '#388064'], ['JP', '일본', '🇯🇵', '#b35370'], ['US', '미국', '🇺🇸', '#7656a0'], ['RU', '러시아', '🇷🇺', '#466b9e']];
const holidayToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const holidayKey = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
let holidaySelected = holidayToday(), holidayYear = +holidaySelected.slice(0, 4), holidayMonth = +holidaySelected.slice(5, 7), holidayFilter = new Set(holidayCountries.map(c => c[0]));
const holidayCache = new Map();
let holidayError = '', holidayRequest = 0;
const holidayTranslations = { 'New Year\'s Day': '신정', 'Christmas Day': '성탄절', 'Constitution Day': '제헌절', 'National Day': '국경절', 'Independence Day': '독립기념일', 'Children\'s Day': '어린이날', 'Labor Day': '노동절', 'Labour Day': '노동절', 'National Foundation Day': '건국기념일', 'Coming of Age Day': '성년의 날', 'Emperor\'s Birthday': '천황 탄생일', 'Lunar New Year': '설날', 'Spring Festival': '춘절', 'Mid-Autumn Festival': '중추절', 'Chuseok': '추석', 'Victory Day': '승리의 날' };
function holidayName(name) { return holidayTranslations[name] || name; }
function holidayPage() {
    const rows = holidayCache.get(holidayYear) || [], visible = rows.filter(r => holidayFilter.has(r.country)), start = new Date(holidayYear, holidayMonth - 1, 1).getDay(), count = new Date(holidayYear, holidayMonth, 0).getDate();
    const cells = Array.from({ length: Math.ceil((start + count) / 7) * 7 }, (_, i) => { const d = i - start + 1; if (d < 1 || d > count) return '<div class="holiday-cell blank"></div>'; const date = holidayKey(holidayYear, holidayMonth, d); return `<button class="holiday-cell ${date === holidaySelected ? 'selected' : ''} ${date === holidayToday() ? 'today' : ''}" data-hday="${date}"><span class="holiday-number">${d}</span>${visible.filter(r => r.date === date).map(r => { const c = holidayCountries.find(c => c[0] === r.country); return `<span class="holiday-event" style="--event-color:${c[3]}" title="${esc(c[1] + ' ' + r.name)}">${c[2]} ${esc(holidayName(r.name))}</span>` }).join('')}</button>` }).join('');
    const detail = visible.filter(r => r.date === holidaySelected);
    return `<h1>국가별 공휴일</h1><section class="panel holiday-filter"><h3>국가 선택</h3><div class="holiday-options"><button class="extra-choice ${holidayFilter.size === holidayCountries.length ? 'chosen' : ''}" data-hcountry="all">전체</button>${holidayCountries.map(c => `<button class="extra-choice ${holidayFilter.has(c[0]) ? 'chosen' : ''}" aria-pressed="${holidayFilter.has(c[0])}" data-hcountry="${c[0]}">${c[2]} ${c[1]}</button>`).join('')}</div></section><div class="holiday-layout"><section class="panel holiday-calendar"><h3>공휴일 달력</h3><p class="small">국가별 공휴일과 연휴 일정을 확인하세요.</p><div class="holiday-toolbar"><button class="extra-choice" data-hmove="-1" aria-label="이전 달">‹</button><strong>${holidayYear}년 ${holidayMonth}월</strong><button class="extra-choice" data-hmove="1" aria-label="다음 달">›</button><button class="extra-choice" id="holidayToday">오늘</button></div><div class="holiday-grid">${['일', '월', '화', '수', '목', '금', '토'].map(x => `<div class="holiday-weekday">${x}</div>`).join('')}${cells}</div><div class="holiday-legend">${holidayCountries.map(c => `<span><i style="background:${c[3]}"></i>${c[1]}</span>`).join('')}</div><p class="small">${holidayError ? esc(holidayError) : holidayCache.has(holidayYear) ? '공휴일 데이터: python-holidays · 일부 명칭은 영어로 표시됩니다.' : '공휴일 데이터를 불러오는 중…'}</p>${holidayError ? '<button class="extra-choice" id="holidayRetry">다시 시도</button>' : ''}</section><div class="holiday-side"><section class="panel"><h3>선택한 날짜 정보</h3><div class="holiday-date">${esc(holidaySelected)}</div>${detail.length ? detail.map(r => `<div class="holiday-detail"><b>${esc(r.country_name)}</b><span>${esc(holidayName(r.name))}</span></div>`).join('') : `<p class="small">${holidayCache.has(holidayYear) ? '선택한 국가의 등록된 공휴일이 없습니다.' : '데이터 조회 대기 중'}</p>`}</section><section class="panel"><h3>마케팅 활용 방안</h3>${detail.length ? `<p class="small">${esc([...new Set(detail.map(r => r.country_name))].join(', '))} 고객을 대상으로 공휴일 전 숙박 프로모션과 부산 여행 콘텐츠를 검토하세요.</p><button class="primary wide" id="holidayPrompt">프롬프트 제작 바로가기</button>` : '<p class="small">공휴일이 있는 날짜를 선택하세요.</p>'}</section></div></div>`;
}
async function loadHolidayYear() { if (holidayCache.has(holidayYear)) return; const y = holidayYear, token = ++holidayRequest; try { const result = await api('/api/holidays/' + y); holidayCache.set(y, result.holidays); if (token === holidayRequest) { holidayError = ''; if (page === 'holiday') render(); } } catch (e) { if (token === holidayRequest) { holidayError = '공휴일 조회 실패: ' + e.message; if (page === 'holiday') render(); } } }
function bindHoliday() {
    document.querySelectorAll('[data-hcountry]').forEach(b => b.onclick = () => { const c = b.dataset.hcountry; if (c === 'all') holidayFilter = new Set(holidayCountries.map(c => c[0])); else if (holidayFilter.size === holidayCountries.length) holidayFilter = new Set([c]); else if (holidayFilter.has(c)) holidayFilter.delete(c); else holidayFilter.add(c); render(); });
    document.querySelectorAll('[data-hday]').forEach(b => b.onclick = () => { holidaySelected = b.dataset.hday; render(); });
    document.querySelectorAll('[data-hmove]').forEach(b => b.onclick = () => { const d = new Date(holidayYear, holidayMonth - 1 + Number(b.dataset.hmove), 1); if (d.getFullYear() < 2000 || d.getFullYear() > 2100) return; holidayYear = d.getFullYear(); holidayMonth = d.getMonth() + 1; holidaySelected = holidayKey(holidayYear, holidayMonth, 1); holidayError = ''; render(); });
    document.getElementById('holidayToday').onclick = () => { holidaySelected = holidayToday(); holidayYear = +holidaySelected.slice(0, 4); holidayMonth = +holidaySelected.slice(5, 7); holidayError = ''; render(); };
    const retry = document.getElementById('holidayRetry'); if (retry) retry.onclick = () => { holidayError = ''; render(); };
    const prompt = document.getElementById('holidayPrompt'); if (prompt) prompt.onclick = async () => { const r = holidayCache.get(holidayYear).find(r => r.date === holidaySelected && holidayFilter.has(r.country)); await go('prompt'); form.country = r.country === 'US' ? '영어권' : r.country_name; form.language = countryLang[form.country]; form.keywords = holidaySelected + ' ' + holidayName(r.name) + ' 부산 여행 및 숙박 프로모션'; render(); };
    if (!holidayError && !holidayCache.has(holidayYear) && holidayPendingYear !== holidayYear) { holidayPendingYear = holidayYear; loadHolidayYear().finally(() => { if (holidayPendingYear === holidayYear) holidayPendingYear = null; }); }
}
let holidayPendingYear = null;

const app = document.querySelector('#app');
const icons = { rm: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 15l4-5 3 3 3-5M14 8h3v3M7 18h10"/>', search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>', table: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18 M9 3v18"/>', home: '<path d="m3 10 9-7 9 7v11H3z M9 21v-8h6v8"/>', review: '<path d="M3 3v18h18 M7 17V9h3v8 M13 17V4h3v13 M19 17v-6"/>', prompt: '<path d="M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h8"/>', character: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 18 7-7 4 4 3-3 4 4"/>', settings: '<path d="M12 2h2l.7 2.5 2 .9 2.3-1.2 1.8 1.8-1.2 2.3.9 2L23 11v2l-2.5.7-.9 2 1.2 2.3-1.8 1.8-2.3-1.2-2 .9L14 22h-4l-.7-2.5-2-.9L5 19.8 3.2 18l1.2-2.3-.9-2L1 13v-2l2.5-.7.9-2L3.2 6 5 4.2l2.3 1.2 2-.9L10 2z"/><circle cx="12" cy="12" r="3.5"/>', upload: '<path d="M12 16V3 M7 8l5-5 5 5 M3 16v5h18v-5"/>', check: '<path d="m5 12 4 4 10-10"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 6v7 M12 16v1"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>' };
icons['api-admin'] = '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 10l-2 2 2 2M17 10l2 2-2 2M13 8l-2 8"/>';
icons.holiday = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>';
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k] || icons.prompt}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const menus = [['home', '메인', []], ['review', '리뷰 분석', [['review-collect', '리뷰 수집'], ['review', '리뷰 분석'], ['insight', '리뷰 분석 인사이트']]], ['rm', '요금 비교', []], ['prompt', '콘텐츠 생성', [['prompt', '프롬프트 제작'], ['prompt-library', '프롬프트 보관함']]], ['character', '이미지 생성', [['character', '프롬프트 제작', [['ari', '아리'], ['ru', '루'], ['both', '아리 & 루']]], ['character-library', '프롬프트 보관함']]], ['holiday', '공휴일', []], ['api-admin', 'API 관리', [['api-vault', 'API 키 보관함'], ['api-history', '접속 기록 보관함']]]];
let v2Period = '직접 선택', v2Start = '', v2End = '', v2Epoch = 0, v2Busy = false, v2Message = '';
function v2Payload() {
    const args = { keys: keys.slice(), language: lang, platform: platform || platforms[0] };
    if (v2Period === '전체') return args;
    if (v2Period === '직접 선택' || (page === 'review' && v2Start && v2End)) { if (!v2Start || !v2End || v2Start > v2End) throw Error('시작일과 종료일을 확인하세요.'); return { ...args, start_date: v2Start, end_date: v2End }; }
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = k => today.find(x => x.type === k).value; const end = part('year') + '-' + part('month') + '-' + part('day');
    const d = new Date(end + 'T00:00:00Z'); if (v2Period === '최근 1년') { const m = d.getUTCMonth(); d.setUTCFullYear(d.getUTCFullYear() - 1); if (d.getUTCMonth() !== m) d.setUTCDate(0); } else d.setUTCDate(d.getUTCDate() - (v2Period === '최근 30일' ? 29 : 89));
    return { ...args, start_date: d.toISOString().slice(0, 10), end_date: end };
}
function v2Representatives() { return `<div class="two">${reviewCard('가장 호의적인 리뷰', summary.positive, false)}${reviewCard('가장 비판적인 리뷰', summary.negative, true)}</div>`; }
function v4ReviewTabs() { return aightV5Tabs([['review-collect', '리뷰 수집'], ['review', '리뷰 분석'], ['insight', '리뷰 분석 인사이트']], page).replace('aight-v2-prompt-tabs', 'aight-v6-review-tabs'); }
function aightV5TrimLogo() {
    const img = document.querySelector('.aight-main-logo'), box = img?.parentElement;
    if (!img || !box) return;
    const trim = () => {
        try {
            if (!img.naturalWidth || !img.naturalHeight) return;
            const c = document.createElement('canvas'), scale = Math.min(1, 400 / img.naturalWidth, 400 / img.naturalHeight);
            c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, c.width, c.height);
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            let l = c.width, r = -1, t = c.height, b = -1;
            for (let y = 0; y < c.height; y++)for (let x = 0; x < c.width; x++) {
                const i = 4 * (y * c.width + x);
                if (d[i + 3] > 80 && Math.min(d[i], d[i + 1], d[i + 2]) < 210) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
            }
            if (r < l || b < t) return;
            l = Math.max(0, l - 3); r = Math.min(c.width - 1, r + 3); t = Math.max(0, t - 3); b = Math.min(c.height - 1, b + 3);
            const w = r - l + 1, h = b - t + 1;
            box.style.aspectRatio = w + '/' + h; box.classList.add('aight-v5-trimmed');
            img.style.width = (100 * c.width / w) + '%'; img.style.left = (-100 * l / w) + '%'; img.style.top = (-100 * t / h) + '%';
        } catch (_) {/* 크롭할 수 없는 파일이면 원본 이미지 표시 */ }
    };
    if (img.complete) trim(); else img.addEventListener('load', trim, { once: true });
}
function aightV5Tabs(items, current) {
    return `<div class="aight-v2-prompt-tabs">${items.map(([k, t]) => `<button type="button" class="extra-choice ${current === k ? 'chosen' : ''}" data-go="${k}" aria-current="${current === k ? 'page' : 'false'}">${t}</button>`).join('')}</div>`;
}
function aightV5ImageTabs() {
    return aightV5Tabs([['character', '프롬프트 제작'], ['character-library', '프롬프트 보관함']], page === 'character-library' ? 'character-library' : 'character');
}
function aightV5CharacterTabs() {
    return aightV5Tabs([['ari', '아리'], ['ru', '루'], ['both', '아리와 루']], page === 'character' ? 'ari' : page).replace('aight-v2-prompt-tabs', 'aight-v5-character-tabs');
}
function aightV5Reference() {
    const name = page === 'ru' ? 'Lu' : page === 'both' ? 'Ari_and_Lu' : 'Ari';
    const style = characterForm.imageStyle === '3D' ? '3D' : '2D';
    return 'assets/' + name + '_' + style + '.png';
}
const langs = ['전체 언어', '중국어 간체', '중국어 번체', '영어', '러시아어', '일본어', '한국어', '기타']; const platforms = ['전체 플랫폼', 'Google Maps', 'Trip.com', 'Tripadvisor'];
let page = 'home', files = [], keys = [], selected = [], confirmed = [], lang = langs[0], insLang = langs[0], platform = '', pending = [], summary = {}, insight = null, search = '', seq = 0;
async function api(url, body) { let r = await fetch(url, body === undefined ? {} : body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); let j = await r.json(); if (!r.ok) throw Error(typeof j.detail === 'string' ? j.detail : '요청 실패'); return j }
function group() { return menus.find(([k, t, sub]) => k === page || sub.some(([a, b, children]) => a === page || children?.some(([x]) => x === page)))?.[0] || 'home' }
function fly(items) { return `<div class="fly">${items.map(([k, t, children]) => `<div class="sub-item"><button ${children ? `data-toggle="${k}" aria-expanded="false"` : `data-go="${k}"`}>${t}${children ? ' <span class="chev-sub">›</span>' : ''}</button>${children ? fly(children) : ''}</div>`).join('')}</div>` }
function sidebar() {
    // AIGHT_DESIGN_REFINE_20261230
    return `<aside class="sidebar"><div class="brand aight-sidebar-brand"><img class="aight-sidebar-logo" src="assets/aight_logo.png" alt="AIGHT"></div><div class="brand-sub">ARBAN HOTEL MARKETING AGENT</div>${aightV7Profile()}<nav class="nav" aria-label="메인 메뉴">${[menus[0], menus.find(m => m[0] === 'api-admin'), ...menus.filter(m => !['home', 'api-admin'].includes(m[0]))].map(([k, t]) => `<div class="nav-item" data-group="${k}"><button type="button" class="nav-button ${group() === k ? 'active' : ''}" data-go="${k === 'review' ? 'review-collect' : k}" aria-current="${group() === k ? 'page' : 'false'}">${icon(k)}<span class="nav-text">${t}</span></button></div>`).join('')}</nav></aside>`;
}
function aightV9HomeIcon(k) {
    const paths = {
        'api-admin': '<path d="m8 6-5 6 5 6m8-12 5 6-5 6m-2-13-4 14"/>',
        review: '<g fill="currentColor" stroke="none"><rect x="2" y="9" width="5" height="12" rx="1.5"/><rect x="9.5" y="2" width="5" height="19" rx="1.5"/><rect x="17" y="6" width="5" height="15" rx="1.5"/></g>',
        rm: '<path d="M3 21v-4m4 4v-7m5 7v-5m5 5V10m4 11V7M2 13l7-7 5 4 8-9"/>',
        prompt: '<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M8 10h6 M8 14h4"/>',
        character: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="15" cy="8" r="2"/><path d="m3 16 5-5 10 10"/>'
    };
    return paths[k] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[k]}</svg>` : icon(k);
}
function home() {
    // AIGHT_HOME_DESIGN_20261230
    const descriptions = {
        'api-admin': 'API 연결 및 관리',
        review: '고객 리뷰 및 인사이트',
        rm: '호텔별 요금 비교',
        prompt: '마케팅 프롬프트 생성',
        character: '이미지용 프롬프트 생성',
        holiday: '국가별 공휴일 확인'
    };
    return `<main class="home aight-home-modern">
        <div class="hero"><div>
            <div class="date" id="date"></div>
            <div class="clock" id="clock"></div>
            <div class="aight-home-logo-frame">
                <div class="hero-logo"><img class="aight-main-logo" src="assets/aight_logo.png" alt="AIGHT"></div>
                <span class="aight-home-sparkle" aria-hidden="true"></span>
            </div>
            <div class="hero-sub">ARBAN HOTEL MARKETING AGENT</div>
        </div></div>
        <div class="workspace"><svg class="aight-workspace-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>WORKSPACE</span></div>
        <div class="home-cards">${[menus.find(m => m[0] === 'api-admin'), ...menus.filter(m => !['home', 'api-admin'].includes(m[0]))].map(([k, t]) => `<div class="home-nav-item"><button type="button" class="home-card" data-go="${k === 'review' ? 'review-collect' : k}"><span class="badge-icon">${aightV9HomeIcon(k)}</span><span class="aight-home-card-copy"><h3>${t}</h3>${descriptions[k] ? `<span class="aight-home-card-description">${descriptions[k]}</span>` : ''}</span><span class="aight-home-chevron" aria-hidden="true"></span></button></div>`).join('')}</div>
    </main>`;
}
function select(id, opts, val) { return `<select class="field" id="${id}">${val === '' ? '<option value="" disabled selected>선택하세요</option>' : ''}${opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` }
function reviewCard(title, r, bad) { return `<div class="review-card"><h3><span class="dot ${bad ? 'bad' : ''}"></span>${title}</h3>${r ? `<div class="small">${esc(r['작성일'])} / ${esc(r['출처'])} / ${esc(r['평점'])}점</div><div class="review-text">${aightReviewTextHTML(r['리뷰 원문'])}</div>${r['리뷰 번역문'] ? `<div class="review-text">번역: ${aightReviewTextHTML(r['리뷰 번역문'])}</div>` : ''}` : `<div class="small">${bad ? '부정적인' : '긍정적인'} 대표 리뷰 원문 및 번역<br>작성일 / 플랫폼 / 평점</div>`}</div>` }
function review() {
    const isInsight = page === 'insight';
    const controls = `<section class="panel white aight-v2-review-filter"><div class="aight-v5-filter-row with-action">
   <div class="aight-v5-platform-field"><label>플랫폼</label><div class="aight-v2-platforms">${['전체 플랫폼', 'Google Maps', 'Tripadvisor', 'Trip.com'].map(p => `<button type="button" class="extra-choice ${(platform || platforms[0]) === p ? 'chosen' : ''}" data-v2-platform="${p}" aria-pressed="${(platform || platforms[0]) === p}">${p === '전체 플랫폼' ? '전체' : p}</button>`).join('')}</div></div>
   ${isInsight ? '' : `<div class="aight-review-period-field"><label id="aightReviewPeriodLabel">분석 기간</label><div class="aight-v2-platforms" role="group" aria-labelledby="aightReviewPeriodLabel">${[['최근 30일', '1개월'], ['최근 90일', '3개월'], ['최근 1년', '1년'], ['전체', '전체']].map(([value, label]) => `<button type="button" class="extra-choice ${v2Period === value ? 'chosen' : ''}" data-aight-review-period="${value}" aria-pressed="${v2Period === value}">${label}</button>`).join('')}</div></div>`}
   <div class="aight-v5-date-field"><label for="v2Start">시작일</label><input class="field" type="date" id="v2Start" value="${esc(v2Start)}"></div>
   <div class="aight-v5-date-field"><label for="v2End">종료일</label><input class="field" type="date" id="v2End" value="${esc(v2End)}"></div>
   <div class="aight-v5-lang-field"><label for="lang">언어</label>${select('lang', langs, lang)}</div>
   ${isInsight ? `<button class="primary" id="v2Analyze" ${v2Busy ? 'disabled' : ''}>${v2Busy ? '분석 중…' : '인사이트 분석'}</button>` : `<button type="button" class="primary" id="v2ReviewAnalyze" ${v2Busy ? 'disabled' : ''}>${v2Busy ? '분석 중…' : '리뷰 분석'}</button>`}
 </div><p class="message" id="v2Message" role="status">${esc(v2Message)}</p></section>`;
    return `<h1>${isInsight ? '리뷰 분석 인사이트' : '리뷰 분석'}</h1>${v4ReviewTabs()}${controls}<div id="summary">${summaryHTML()}</div>${isInsight ? `<div class="section-head"><h2>인사이트 결과</h2></div><div class="aight-v18-insights" id="insights">${insightHTML()}</div>` : ''}${isInsight ? '' : `<div class="section-head"><h2>대표 리뷰</h2></div><div id="v2Representatives">${v2Representatives()}</div>`}`;
}
function summaryHTML() { const count = `<div class="metric"><p class="small">분석 리뷰 수</p><strong>${summary.count == null ? '—' : summary.count.toLocaleString('ko-KR')}</strong></div>`; return page === 'insight' ? count : `<div class="two"><div class="metric"><p class="small">평균 평점</p><strong>${summary.average == null ? '—' : summary.average.toFixed(2)} / 5.0</strong></div>${count}</div>`; }
function rows() { return files.filter(f => (f.name + ' ' + f.platform).toLowerCase().includes(search.toLowerCase())).map(f => `<label class="file-row"><input type="checkbox" data-file="${esc(f.key)}" ${selected.includes(f.key) ? 'checked' : ''}><span class="file-icon">${icon('table')}</span><span class="file-name">${esc(f.name)}<br><span class="small">${esc(f.platform)} / 리뷰 ${f.count}개</span></span><span class="status">분석 완료</span></label>`).join('') || '<p class="small">분석된 파일이 없습니다.</p>' }
// AIGHT_INSIGHT_CLEANUP_20261230
function aightReviewTextHTML(value) {
    // 줄바꿈 이외의 HTML은 기존과 동일하게 이스케이프하여 화면에만 표시한다.
    const plain = String(value ?? '')
        .replace(/(?:<|&lt;|&amp;lt;)\s*br\s*\/?\s*(?:>|&gt;|&amp;gt;)/gi, '\n');
    return esc(plain).replace(/\r\n|\r|\n/g, '<br>');
}
function insightHTML() { return `<div class="three">${[['strengths', '주요 강점', 'check'], ['improvements', '개선 사항', 'alert'], ['marketing', '마케팅 활용 방안', 'target']].map(([k, t, i]) => `<section class="panel insight-card"><h3><span class="badge-icon">${icon(i)}</span>${t}</h3>${insight?.result?.[k]?.map(x => `<article><b>${esc(x.title)}</b><p class="small">${esc(x.detail)}</p><details><summary>근거 리뷰 ${(x.ids || []).length}개</summary>${(x.ids || []).map(id => `<p>${aightReviewTextHTML(insight.evidence[id]?.original || insight.evidence[id]?.translation)}</p>`).join('')}</details></article>`).join('') || '<p class="small">분석 결과 없음</p>'}</section>`).join('')}</div>` }
function insightPage() { return review(); }
function clock() { let d = new Date(); let a = document.querySelector('#date'); if (a) { a.textContent = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full', timeZone: 'Asia/Seoul' }).format(d); document.querySelector('#clock').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(d) } } setInterval(clock, 1000);
function aightRenderOriginal() { app.innerHTML = page === 'home' ? home() : `<div class="layout">${sidebar()}<main class="content">${page === 'review-collect' ? aightV6ReviewCollectPage() : page === 'review' ? review() : page === 'insight' ? insightPage() : page === 'rm' ? rmPage() : page === 'holiday' ? holidayPage() : extraPage()}</main></div>`; clock(); bind(); bindExtra(); if (page === 'rm') bindRM(); if (page === 'holiday') bindHoliday() }
async function refresh() { files = await api('/api/files'); selected = selected.filter(k => files.some(f => f.key === k)); }
async function updateSummary(manual = false) { if (page === 'review' && !manual) return; const n = ++seq; if (v2Period !== '전체' && (!v2Start || !v2End)) { summary = {}; const e = document.getElementById("summary"), r = document.getElementById("v2Representatives"); if (e) e.innerHTML = summaryHTML(); if (r) r.innerHTML = v2Representatives(); return; } try { const args = v2Payload(); const s = args.keys.length ? await api('/api/summary', args) : { count: 0 }; if (n !== seq || !['review', 'insight'].includes(page)) return; summary = s; const e = document.getElementById('summary'), r = document.getElementById('v2Representatives'); if (e) e.innerHTML = summaryHTML(); if (r) r.innerHTML = v2Representatives(); } catch (e) { if (n === seq && ['review', 'insight'].includes(page)) { summary = {}; const m = document.getElementById('v2Message'); if (m) m.textContent = e.message; } } }
async function go(p) { if (p !== page && page === 'review') v2Period = '직접 선택'; if (p !== page) { ++seq; v2Epoch++; v2Busy = false; v2Message = ''; summary = {}; } if (['settings', 'delete-prompt', 'delete-file', 'reset'].includes(p)) p = 'home'; if (p !== page) { aightV18Edit = null; aightV18InsightCount = null; aightV18InsightPlatform = '전체 플랫폼'; insight = null; if (!(['prompt', 'prompt-library'].includes(page) && ['prompt', 'prompt-library'].includes(p))) { draftPrompt = ''; form = { channel: '', country: '', language: '', purpose: '', keywords: '' }; } promptEpoch++; promptId = null; promptSearch = ''; promptFilter = ''; characterForm = { source: '', type: '', text: '', ratio: '', transparent: false, imageStyle: ['character', 'ari', 'ru', 'both'].includes(page) && ['ari', 'ru', 'both'].includes(p) ? (characterForm.imageStyle || '2D') : '2D' }; characterFilter = ''; characterSelected = ''; if (!(['review-collect', 'review', 'insight'].includes(page) && ['review-collect', 'review', 'insight'].includes(p))) { platform = ''; lang = langs[0]; insLang = langs[0]; v2Period = '직접 선택'; v2Start = ''; v2End = ''; } } deleteSelection.clear(); deleteSearch = ''; deleteFilter = ''; page = p; render(); if (['review', 'insight'].includes(p)) updateSummary(); aightV6OnNavigation(p); }
function bind() { document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => { const item = b.parentElement, open = !item.classList.contains('menu-open'); for (const other of document.querySelectorAll('.menu-open')) { if (other !== item && !other.contains(item)) { other.classList.remove('menu-open'); other.querySelector(':scope > [data-toggle]')?.setAttribute('aria-expanded', 'false'); } } item.classList.toggle('menu-open', open); b.setAttribute('aria-expanded', String(open)); }); document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { b.blur(); go(b.dataset.go) }); let q = id => document.getElementById(id); if (page === 'review-collect') aightV19BindReview(); if (page === 'review' || page === 'insight') aightV18BindReview(); if (['api-admin', 'api-vault', 'api-history'].includes(page)) aightV6Bind(); }
// AIGHT prompt storage v2 — keep the existing storage key and format.
const AIGHT_PROMPT_KEY = 'aight-prompts';
const AIGHT_STORAGE_BUDGET = 4 * 1024 * 1024; // Conservative application budget, not browser quota.
let aightPromptReadError = false;
function aightReadPrompts() {
    try {
        if (aightV20MigrationError) throw Error('프롬프트 분리 실패');
        const raw = localStorage.getItem(AIGHT_PROMPT_KEY);
        const value = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(value)) throw new Error('Invalid storage format');
        aightPromptReadError = false;
        return value.filter(p => !aightV20IsImage(p));
    } catch (e) {
        aightPromptReadError = true;
        return [];
    }
}
function aightBytes(s) { return String(s || '').length * 2; }
function aightOriginBytes() {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k !== null) total += aightBytes(k) + aightBytes(localStorage.getItem(k));
    }
    return total;
}
function aightFormatBytes(n) {
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MiB';
    if (n >= 1024) return (n / 1024).toFixed(1) + ' KiB';
    return n + ' B';
}
function aightStorageInfo(list = savedPrompts) {
    const used = aightBytes(JSON.stringify(list));
    try {
        const origin = aightOriginBytes();
        const remaining = Math.max(0, AIGHT_STORAGE_BUDGET - origin);
        const average = list.length ? Math.ceil(Math.max(1, used - 4) / list.length) + 2 : 0;
        return { used, origin, remaining, average, extra: average ? Math.floor(remaining / average) : null };
    } catch { return { used, origin: null, remaining: null, extra: null }; }
}
function aightStoragePanel(list = savedPrompts, readError = aightPromptReadError) {
    const s = aightStorageInfo(list);
    const available = s.remaining === null ? '확인 불가' : aightFormatBytes(s.remaining);
    const percent = s.origin === null ? 0 : Math.min(100, s.origin / AIGHT_STORAGE_BUDGET * 100);
    return `<section class="panel white aight-storage-panel" aria-label="프롬프트 저장 현황"><div class="aight-storage-head"><div><h3>프롬프트 저장 현황</h3></div><button type="button" class="extra-choice" id="aightPromptBackup" ${list.length ? '' : 'disabled'}>JSON 백업</button></div><div class="aight-storage-metrics"><div><small>저장된 프롬프트</small><strong>${list.length.toLocaleString('ko-KR')}개</strong></div><div><small>프롬프트 사용 용량</small><strong>${aightFormatBytes(s.used)}</strong></div><div><small>관리 기준 남은 용량</small><strong>${available}</strong></div><div><small>추가 저장 예상 개수</small><strong>${s.extra === null ? '산정 전' : s.extra.toLocaleString('ko-KR') + '개'}</strong></div></div><div class="aight-storage-caption"><span>전체 사용량 (관리 기준)</span><b>${s.origin === null ? '확인 불가' : aightFormatBytes(s.origin)} / 4 MiB</b></div><div class="aight-storage-track" role="progressbar" aria-label="관리 기준 사용 비율" aria-valuenow="${Math.round(percent)}" aria-valuemin="0" aria-valuemax="100"><div style="width:${percent}%"></div></div>${readError ? '<p class="message">기존 저장 데이터를 읽지 못했습니다. 원본 보호를 위해 저장을 중단합니다.</p>' : ''}</section>`;
}
function aightPersistPrompts(next = savedPrompts) {
    if (aightPromptReadError) throw new Error('기존 데이터를 읽지 못했습니다. 원본 보호를 위해 저장을 중단합니다.');
    try {
        const value = JSON.stringify(next);
        const previous = localStorage.getItem(AIGHT_PROMPT_KEY);
        const before = previous === null ? 0 : aightBytes(AIGHT_PROMPT_KEY) + aightBytes(previous);
        const after = aightBytes(AIGHT_PROMPT_KEY) + aightBytes(value);
        const total = aightOriginBytes() - before + after;
        if (after > before && total > AIGHT_STORAGE_BUDGET) throw new Error('관리 기준 저장 용량을 초과했습니다. 보관함에서 백업 후 불필요한 데이터를 삭제하세요.');
        localStorage.setItem(AIGHT_PROMPT_KEY, value);
        savedPrompts = next;
    } catch (e) {
        savedPrompts = aightReadPrompts();
        if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') throw new Error('브라우저 저장 공간이 부족합니다. 기존 프롬프트를 백업하고 불필요한 데이터를 삭제하세요.');
        if (e.name === 'SecurityError') throw new Error('브라우저 저장소 접근이 차단되어 있습니다.');
        throw e;
    }
}
function aightExportPrompts(list = savedPrompts, kind = 'prompts') {
    if (!Array.isArray(list)) list = savedPrompts;
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AIGHT_' + kind + '_' + new Date().toLocaleDateString('sv-SE') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const AIGHT_IMAGE_PROMPT_KEY = 'aight-image-prompts';
let aightV20MigrationError = false;
let aightV20ImageReadError = false;
function aightV20IsImage(p) { return p?.channel === '캐릭터' || p?.imageStyle === '2D' || p?.imageStyle === '3D'; }
function aightV20RawRead(key) {
    const raw = localStorage.getItem(key), data = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(data) || data.some(p => !p || typeof p !== 'object' || typeof p.id !== 'string')) throw Error('저장 데이터 형식 오류');
    return data;
}
function aightV20Migrate() {
    try {
        const all = aightV20RawRead(AIGHT_PROMPT_KEY), image = aightV20RawRead(AIGHT_IMAGE_PROMPT_KEY);
        const oldImages = all.filter(aightV20IsImage);
        if (!oldImages.length) return;
        const merged = image.slice();
        for (const p of oldImages) {
            const found = merged.find(x => x.id === p.id);
            if (found && JSON.stringify(found) !== JSON.stringify(p)) throw Error('프롬프트 ID 충돌');
            if (!found) merged.push(p);
        }
        // Destination first: never remove a source record until it is safely stored.
        const prior = localStorage.getItem(AIGHT_IMAGE_PROMPT_KEY);
        localStorage.setItem(AIGHT_IMAGE_PROMPT_KEY, JSON.stringify(merged));
        try { localStorage.setItem(AIGHT_PROMPT_KEY, JSON.stringify(all.filter(p => !aightV20IsImage(p)))); }
        catch (e) {
            if (prior === null) localStorage.removeItem(AIGHT_IMAGE_PROMPT_KEY);
            else localStorage.setItem(AIGHT_IMAGE_PROMPT_KEY, prior);
            throw e;
        }
    } catch (e) { aightV20MigrationError = true; }
}
function aightV20ReadImagePrompts() {
    try {
        const data = aightV20RawRead(AIGHT_IMAGE_PROMPT_KEY);
        aightV20ImageReadError = aightV20MigrationError;
        return data;
    } catch (e) { aightV20ImageReadError = true; return []; }
}
function aightV20WriteImagePrompts(next) {
    if (aightV20MigrationError || aightV20ImageReadError) throw Error('기존 저장 데이터를 읽지 못했습니다. 원본 보호를 위해 저장을 중단합니다.');
    const value = JSON.stringify(next), previous = localStorage.getItem(AIGHT_IMAGE_PROMPT_KEY);
    const before = previous === null ? 0 : aightBytes(AIGHT_IMAGE_PROMPT_KEY) + aightBytes(previous);
    const after = aightBytes(AIGHT_IMAGE_PROMPT_KEY) + aightBytes(value);
    if (after > before && aightOriginBytes() - before + after > AIGHT_STORAGE_BUDGET) throw Error('저장 용량을 초과했습니다.');
    localStorage.setItem(AIGHT_IMAGE_PROMPT_KEY, value);
    aightImagePrompts = next;
}
aightV20Migrate();
let aightImagePrompts = aightV20ReadImagePrompts();
function aightV20ImageLibrary() { return page === 'character-library'; }
function aightV20LibraryItems() { return aightV20ImageLibrary() ? aightImagePrompts : savedPrompts; }
function aightV20LibraryRead() {
    const arr = aightV20ImageLibrary() ? aightV20ReadImagePrompts() : aightReadPrompts();
    if (aightV20MigrationError || (aightV20ImageLibrary() ? aightV20ImageReadError : aightPromptReadError)) throw Error('저장 데이터를 읽지 못했습니다.');
    return arr;
}
function aightV20LibraryWrite(arr) { if (aightV20ImageLibrary()) aightV20WriteImagePrompts(arr); else aightPersistPrompts(arr); }
function aightV20Filtered() {
    return aightV20LibraryItems().filter(p => (!promptFilter || promptFilter === '전체' || (aightV20ImageLibrary() ? p.country : p.channel) === promptFilter) && `${p.title} ${p.keywords} ${p.text}`.toLowerCase().includes(promptSearch.toLowerCase()));
}

let savedPrompts = aightReadPrompts();
let promptEpoch = 0; let draftPrompt = '', promptFilter = '', promptSearch = '', promptId = null, deleteFilter = '', deleteSearch = '', deleteSelection = new Set();
let form = { channel: '', country: '', language: '', purpose: '', keywords: '' };
let characterForm = { source: '', type: '', text: '', ratio: '', transparent: false };
const countries = ['중국', '대만', '영어권', '러시아', '일본', '한국', '기타'];
const countryLang = { '중국': '중국어 간체', '대만': '중국어 번체', '영어권': '영어', '러시아': '러시아어', '일본': '일본어', '한국': '한국어', '기타': '기타' };
const channelsExtra = ['인스타그램', '메일', '뉴스레터'];
function persist(next = savedPrompts) { aightPersistPrompts(next) }
function choices(name, options, value, cls = '') { return `<div class="extra-choices ${cls}">${options.map(x => `<button type="button" class="extra-choice ${x === value ? 'chosen' : ''}" data-choice="${name}" data-value="${esc(x)}">${esc(x)}</button>`).join('')}</div>` }
function extraTabs(items) { return `<div class="extra-tabs ${page === 'prompt' || page === 'prompt-library' ? 'prompt-tabs-flat' : ''}">${items.map(([k, t]) => `<button class="extra-choice ${page === k ? 'chosen' : ''}" data-go="${k}">${t}</button>`).join('')}</div>` }
const promptIcons = { '인스타그램': '<rect x="1" y="1" width="22" height="22" rx="6"/><circle cx="12" cy="12" r="5"/><circle cx="18" cy="6" r="1"/>', '메일': '<rect x="1" y="4" width="22" height="17" rx="3"/><path d="m1 6 11 8 11-8"/>', '뉴스레터': '<rect x="2" y="1" width="20" height="22" rx="2"/><path d="M6 6h12M6 10h12M6 14h5m3 0h4M6 18h5m3 0h4"/>' };
const promptSvg = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${body}</svg>`;
function promptPage() { return `<div class="prompt-screen"><h1>프롬프트 제작</h1>${aightPromptV1Tabs()}<div class="two prompt-columns"><section class="panel prompt-panel"><h3>프롬프트 설정</h3><div class="prompt-form"><div class="prompt-channel"><label>콘텐츠 유형</label><div class="extra-choices">${channelsExtra.map(x => `<button type="button" class="extra-choice prompt-channel-button ${x === form.channel ? 'chosen' : ''}" data-choice="channel" data-value="${esc(x)}">${promptSvg(promptIcons[x])}<span>${esc(x)}</span></button>`).join('')}</div></div><div class="two compact prompt-target"><div><label>타깃 국가</label>${select('country', countries, form.country)}</div></div><div class="prompt-purpose"><label>홍보 목적</label>${choices('purpose', ['호텔 홍보', '이벤트', '굿즈 출시'], form.purpose)}</div><div class="prompt-keywords"><label>핵심 키워드</label><textarea id="keywords" placeholder="홍보에 포함할 핵심 키워드를 입력하세요.&#10;예: 서면, 부산 여행, 객실, 교통 편의성">${esc(form.keywords)}</textarea></div></div><button class="primary wide" id="makePrompt">프롬프트 생성</button></section><section class="panel prompt-panel"><div class="prompt-head"><h3>생성된 프롬프트</h3><div class="prompt-tools"><button id="regeneratePrompt" aria-label="다시 생성" title="다시 생성" ${draftPrompt ? '' : 'disabled'}>${promptSvg('<path d="M18 4v6h-6M3 16v-6h6M4 7a8 8 0 0 1 14-2M17 14a8 8 0 0 1-14 2"/>')}</button><button id="copyPromptTop" aria-label="복사" title="복사" ${draftPrompt ? '' : 'disabled'}>${promptSvg('<rect x="5" y="5" width="15" height="15" rx="2"/><path d="M16 5V1H1v15h4"/>')}</button></div></div><div class="extra-preview prompt-preview ${draftPrompt ? 'has-content' : ''}">${draftPrompt ? esc(draftPrompt) : `<div>${promptSvg('<rect x="3" y="1" width="18" height="22" rx="2"/><path d="M7 8h10M7 12h10M7 16h7"/>')}<span>생성된 프롬프트가 표시됩니다.</span></div>`}</div><div class="two compact prompt-actions"><button class="extra-choice" id="copyPrompt" ${draftPrompt ? '' : 'disabled'}>프롬프트 복사</button><button class="primary" id="savePrompt" ${draftPrompt ? '' : 'disabled'}>프롬프트 저장</button></div><div id="extraMsg" class="message prompt-message" role="status"></div></section></div></div>` }
function filteredPrompts() { return savedPrompts.filter(p => (!promptFilter || promptFilter === '전체' || p.channel === promptFilter) && `${p.title} ${p.keywords} ${p.text}`.toLowerCase().includes(promptSearch.toLowerCase())) }
function libraryPage() { return aightV18Library().replace(/<\/h1>/, "</h1>" + aightPromptV1Tabs()); }
function characterPage() { return aightV8CharacterPage(); }
function deletionItems() { let p = page === 'delete-prompt'; let all = p ? savedPrompts.map(x => ({ id: x.id, title: x.title, sub: `${x.channel} / ${x.country} / ${x.purpose}`, kind: x.channel, date: x.date })) : files.map(x => ({ id: x.key, title: x.name, sub: `CSV / ${x.platform} / 리뷰 ${x.count}개`, kind: 'CSV 파일', date: '저장 완료' })); return all.filter(x => (!deleteFilter || ['전체', '전체 파일'].includes(deleteFilter) || x.kind === deleteFilter) && `${x.title} ${x.sub}`.toLowerCase().includes(deleteSearch.toLowerCase())) }
function deletionPage() { let p = page === 'delete-prompt', list = deletionItems(), noun = p ? '프롬프트' : '파일'; return `<h1>${noun} 삭제</h1><section class="panel extra-manage"><h3>저장된 ${noun}</h3><p class="small">삭제할 ${noun}을 선택하세요.</p><div class="search-wrap extra-search">${icon('search')}<input id="deleteSearch" class="field" placeholder="${p ? '프롬프트 이름 또는 키워드' : '파일명'} 검색" value="${esc(deleteSearch)}"></div>${choices('deleteFilter', p ? ['전체', ...channelsExtra, '캐릭터'] : ['전체 파일', 'CSV 파일', '캐릭터 이미지'], deleteFilter)}<div class="file-actions"><label class="extra-check"><input type="checkbox" id="deleteAll" ${list.length && list.every(x => deleteSelection.has(x.id)) ? 'checked' : ''}>전체 선택</label><span class="small">저장된 ${noun} ${list.length}개</span></div><div class="extra-list manage-list">${list.map(x => `<label class="extra-record ${deleteSelection.has(x.id) ? 'chosen' : ''}"><input type="checkbox" data-delete="${esc(x.id)}" ${deleteSelection.has(x.id) ? 'checked' : ''}><span class="badge-icon">${icon(p ? 'prompt' : 'table')}</span><span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><span class="record-date">${esc(x.date)}</span></label>`).join('') || `<p class="small">저장된 ${noun}이 없습니다.</p>`}</div><div class="file-actions"><span class="small">${deleteSelection.size}개 ${noun} 선택됨</span><button class="danger" id="deleteNow" ${deleteSelection.size ? '' : 'disabled'}>선택 ${p ? '항목' : '파일'} 삭제</button></div><div class="message" id="extraMsg"></div></section>` }
function aightV6OriginalResetPage() { let items = [['review', '리뷰 데이터', '업로드한 CSV 파일 및 리뷰 분석 결과'], ['prompt', '프롬프트 데이터', '저장된 홍보 및 캐릭터 프롬프트'], ['character', '캐릭터 데이터', '생성 및 저장된 캐릭터 이미지']]; return `<h1>데이터 초기화</h1><section class="panel extra-manage reset-panel"><h3>데이터 관리</h3><p class="small">초기화할 데이터 항목을 선택하세요.</p><div class="extra-list">${items.map(([id, t, s]) => `<label class="extra-record"><input type="checkbox" data-reset="${id}" ${deleteSelection.has(id) ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div><div class="file-actions"><label class="extra-check"><input id="resetAll" type="checkbox" ${deleteSelection.size === 3 ? 'checked' : ''}>전체 데이터 선택</label><button class="danger" id="resetNow" ${deleteSelection.size ? '' : 'disabled'}>선택 데이터 초기화</button></div><div class="message" id="extraMsg"></div></section><section class="panel white reset-notice"><h3>ⓘ 초기화 전 확인 사항</h3><p class="small">초기화된 데이터는 복구할 수 없습니다. 필요한 데이터는 미리 다운로드하세요.<br>기본 시스템 설정 및 원본 캐릭터 이미지는 유지됩니다.</p></section>` }
function settingsPage() { return `<h1>설정</h1><section class="panel white settings-overview"><h3>서비스 환경 및 데이터 관리</h3><p class="small">관리할 항목을 선택하세요.</p>${[['delete-prompt', '프롬프트 삭제', '저장한 프롬프트를 선택하여 삭제'], ['delete-file', '파일 삭제', '저장된 리뷰 분석 파일 관리'], ['reset', '데이터 초기화', '선택한 데이터 초기화']].map(([id, title, desc]) => `<button class="extra-record" data-go="${id}"><span class="badge-icon">${icon(id === 'delete-prompt' ? 'prompt' : id === 'delete-file' ? 'table' : 'settings')}</span><span><b>${title}</b><small>${desc}</small></span><span class="record-date">›</span></button>`).join('')}</section>` }

function aightPromptV1Tabs() { return aightV5Tabs([['prompt', '프롬프트 제작'], ['prompt-library', '프롬프트 보관함']], page); }
function aightPromptV1Guide(f) { const markets = { "중국": "20~30대 여성 친구 2~3인, 쇼핑 여행. 슈페리어·디럭스 트윈, 3인 프리미어 트윈을 후보로 고려. 침대 분리, 짐 공간, 서면 쇼핑 동선. 闺蜜三人房, 双床房 등 간체 표현. 춘절 얼리버드, 치킨 쿠폰 또는 레이트 체크아웃은 제안 단계. 중국 본토 리뷰 근거 부족에 유의.", "대만": "20~40대 친구·연인 및 부산 재방문객. 프리미어 트윈(보고서 38㎡)·디럭스 트윈, 캐리어 3개 공간, 서면 생활 동선. 飯店, CP值, 姊妹淘 등 대만식 번체 사용. 3인 패키지·재방문 쿠폰은 제안 단계.", "일본": "20~30대 여성 친구(女子旅), 모녀, 推し活 및 졸업여행. 슈페리어·모던 디럭스 트윈, 프리미어 트윈, 욕조 있는 트윈 및 시네마룸 후보. 분리 침대, 욕실 문·욕조·콘센트, 2박 3일 동선. 졸업여행 특가는 제안 단계.", "러시아": "의료관광·장기 체류객과 동반자, 중앙아시아 가족. 창문 있는 디럭스 더블·모던 디럭스, 가족용 프리미어 트윈, 주니어 스위트 후보. 결제 방법, 클리닉 거리, 세탁·전자레인지 안내. 7박 요금·현금 보증금·세탁 쿠폰은 제안 단계. 창문 전망 확인. VK·Yandex 직접 광고는 법무 검토 전 보류.", "영어권": "커플, 친구 2인, K콘텐츠 팬. 디럭스 더블·모던 디럭스 더블, 시네마룸 후보. 킹베드, 밝은 객실, 서면 접근성, 야간 문화. 개방형 욕실·창문 없음·소음 등 실제 조건을 투명하게 안내. 조용한 방 보장 및 3박 할인은 제안 단계." }; const channels = { "인스타그램": "첫 문장 후킹, 짧은 캡션, CTA, 해시태그 3~5개, 사진 또는 릴스 구성 제안.", "메일": "제목, 미리보기 문구, 인사말, 개인화 가능한 본문, 단일 예약·문의 CTA, 마무리 인사.", "뉴스레터": "제목, 도입부, 핵심 소식, 객실 또는 여행 정보, 확인된 프로모션, 예약 안내를 구획별 작성." }; return '\n\n# 채널별 세부 지침\n' + (channels[f.channel] || '') + '\n\n# 마케팅 전략\n' + (markets[f.country] || '해당 국가의 PDF 별도 전략 없음. 입력 정보와 기존 일반 규칙을 활용.') + '\n' + "마케팅방안 PDF 기반 참고 전략이다. 고급화보다 친근한 MZ 톤. 입력 키워드와 목적에 관련된 내용만 선택한다. 객실명·면적·침대·창문·욕조·욕실 문·최대 인원·운영 정책은 확인 전 확정 사실로 쓰지 않는다. 할인·쿠폰·패키지는 제안이며 실제 혜택으로 홍보하지 않는다. 미확인 정보는 [확인 필요]로 표시하고 가격·예약 링크·행사 날짜를 창작하지 않는다. 국가별 선호는 보고서의 추론이며 개인에게 일반화하지 않는다."; }

function detailedPrompt(f) {
    const rules = { '인스타그램': '첫 문장에 핵심 혜택을 담고, 짧은 문단 2~3개와 자연스러운 행동 유도 문구, 관련 해시태그 3~5개를 작성하세요.', '메일': '제목, 미리보기 문구, 인사말, 본문, 예약 또는 문의 행동 유도, 마무리 인사 순서로 작성하세요.', '뉴스레터': '제목, 도입부, 핵심 소식, 고객에게 유용한 정보, 예약 또는 문의 안내로 구성하세요.' }; const goals = { '호텔 홍보': '고객이 객실을 선택할 이유와 실제 투숙 경험의 장점을 중심으로 작성하세요.', '이벤트': '참여 대상, 일정, 혜택, 참여 방법을 구분하고 미확인 사항은 확인 필요로 표시하세요.', '굿즈 출시': '굿즈 특징, 활용 상황, 구매 안내를 중심으로 작성하고 가격과 재고는 확인된 정보만 사용하세요.' }; return `# 역할
아르반 호텔의 현지화 마케팅 콘텐츠 담당자입니다.

# 제작 목표
${f.purpose} / ${f.channel}
대상 시장: ${f.country}
작성 언어: ${f.language}
핵심 소재: ${f.keywords.trim()}
${goals[f.purpose]}

# 작성 지침
- ${rules[f.channel]}
- 핵심 소재를 중심으로 고객의 실제 이용 상황과 기대 혜택을 구체적으로 연결하세요.
- 대상 시장에서 자연스러운 어휘와 존칭을 사용하되 국적에 따른 고정관념은 피하세요.
- 객실 가격, 시설, 위치, 혜택 등 제공되지 않은 사실은 창작하지 마세요. 필요한 정보는 [확인 필요]로 표시하세요.
- 과장 표현, 반복 문장, 부자연스러운 직역을 피하세요.

# 출력 형식
1. ${f.language}로 작성한 게시용 완성 문안
2. 한국어 검토용 번역
3. 핵심 홍보 포인트 및 추가 확인이 필요한 정보`}
function extraPage() { switch (page) { case 'api-admin': case 'api-vault': case 'api-history': return aightV6ApiPage(); case 'prompt': return promptPage(); case 'prompt-library': return libraryPage(); case 'character-library': return aightV18Library().replace('</h1>', '</h1>' + aightV5ImageTabs()); case 'character': case 'ari': case 'ru': case 'both': return characterPage(); case 'delete-prompt': case 'delete-file': return deletionPage(); case 'reset': return resetPage(); default: return '<div class="empty"></div>' } }
function aightV6OriginalBindExtra() { if (page === 'character-library') bindCharacterLibrary(); let q = id => document.getElementById(id); let on = (id, event, fn) => { if (q(id)) q(id)[event] = fn }; let msg = t => { if (q('extraMsg')) q('extraMsg').textContent = t }; document.querySelectorAll('[data-choice]').forEach(b => b.onclick = () => { let k = b.dataset.choice, v = b.dataset.value; if (k === 'promptFilter') promptFilter = v; else if (k === 'deleteFilter') { deleteFilter = v; deleteSelection.clear() } else if (k in form) { form[k] = v; draftPrompt = ''; promptEpoch++ } else characterForm[k] = v; render() }); on('country', 'onchange', e => { form.country = e.target.value; form.language = ''; draftPrompt = ''; promptEpoch++; render() }); on('keywords', 'oninput', e => { form.keywords = e.target.value; draftPrompt = ''; promptEpoch++; let preview = document.querySelector('.extra-preview'); if (preview) { preview.classList.remove('has-content'); preview.textContent = '생성된 프롬프트가 표시됩니다.'; } if (q('savePrompt')) q('savePrompt').disabled = true; if (q('copyPrompt')) q('copyPrompt').disabled = true; if (q('copyPromptTop')) q('copyPromptTop').disabled = true; if (q('regeneratePrompt')) q('regeneratePrompt').disabled = true }); on('makePrompt', 'onclick', async () => { if (!form.channel || !form.country || !form.language || !form.purpose) return msg('콘텐츠 유형, 타깃 국가 및 언어, 홍보 목적을 선택하세요.'); if (!form.keywords.trim()) return msg('핵심 키워드를 입력하세요.'); let epoch = ++promptEpoch, f = { ...form }; let btn = q('makePrompt'); btn.disabled = true; btn.textContent = '프롬프트 생성 중…'; try { let result = await api('/api/prompt/generate', f); if (epoch !== promptEpoch || page !== 'prompt') return; draftPrompt = result.text; render(); msg('AI 프롬프트 생성 완료') } catch (e) { if (epoch !== promptEpoch || page !== 'prompt') return; draftPrompt = detailedPrompt(f); render(); msg('AI 미연결 또는 호출 실패 · 상세 규칙 기반 프롬프트') } finally { if (epoch === promptEpoch && q('makePrompt')) { q('makePrompt').disabled = false; q('makePrompt').textContent = '프롬프트 생성' } } }); on('regeneratePrompt', 'onclick', () => q('makePrompt').click()); on('copyPromptTop', 'onclick', () => q('copyPrompt').click()); on('copyPrompt', 'onclick', async () => { try { await navigator.clipboard.writeText(draftPrompt); msg('복사 완료') } catch { msg('복사할 수 없습니다.') } }); on('savePrompt', 'onclick', () => { let title = window.prompt('프롬프트 이름', `${form.country} 고객 대상 ${form.purpose}`); if (!title?.trim()) return; try { const current = aightReadPrompts(); if (aightPromptReadError) throw new Error('기존 저장 데이터를 읽지 못했습니다.'); const next = [{ ...form, title: title.trim(), text: draftPrompt, id: crypto.randomUUID(), date: new Date().toLocaleDateString('sv-SE') }, ...current]; persist(next); msg('저장 완료 · 총 ' + savedPrompts.length + '개') } catch (e) { msg(e.message || '저장하지 못했습니다.') } }); on('promptSearch', 'oninput', e => { promptSearch = e.target.value; let pos = e.target.selectionStart; render(); q('promptSearch').focus(); q('promptSearch').setSelectionRange(pos, pos) }); document.querySelectorAll('[data-prompt-id]').forEach(b => b.onclick = () => { promptId = b.dataset.promptId; render() }); on('aightPromptBackup', 'onclick', aightExportPrompts); on('copySaved', 'onclick', () => navigator.clipboard.writeText(savedPrompts.find(p => p.id === promptId)?.text || '')); on('charText', 'oninput', e => { characterForm.text = e.target.value; q('charCount').textContent = `${characterForm.text.length} / 1000` }); on('charSaved', 'onchange', e => { characterForm.text = (savedPrompts.find(p => p.id === e.target.value)?.text || '').slice(0, 1000); render() }); on('transparent', 'onchange', e => characterForm.transparent = e.target.checked); on('deleteSearch', 'oninput', e => { deleteSearch = e.target.value; let pos = e.target.selectionStart; render(); q('deleteSearch').focus(); q('deleteSearch').setSelectionRange(pos, pos) }); document.querySelectorAll('[data-delete],[data-reset]').forEach(b => b.onchange = () => { let id = b.dataset.delete || b.dataset.reset; b.checked ? deleteSelection.add(id) : deleteSelection.delete(id); render() }); on('deleteAll', 'onchange', e => { deletionItems().forEach(x => e.target.checked ? deleteSelection.add(x.id) : deleteSelection.delete(x.id)); render() }); on('resetAll', 'onchange', e => { deleteSelection = new Set(e.target.checked ? ['review', 'prompt', 'character'] : []); render() }); on('deleteNow', 'onclick', async () => { if (!confirm('선택한 항목을 삭제할까요? 복구할 수 없습니다.')) return; try { if (page === 'delete-prompt') { savedPrompts = savedPrompts.filter(x => !deleteSelection.has(x.id)); persist() } else { await api('/api/manage/delete-reviews', { keys: [...deleteSelection] }); await refresh(); keys = keys.filter(k => files.some(f => f.key === k)); confirmed = []; summary = {}; insight = null } deleteSelection.clear(); render(); msg('삭제 완료') } catch (e) { msg(e.message) } }); on('resetNow', 'onclick', async () => { if (!confirm('선택한 데이터를 초기화할까요? 복구할 수 없습니다.')) return; try { if (deleteSelection.has('review')) { await refresh(); await api('/api/manage/delete-reviews', { keys: files.map(f => f.key) }); await refresh(); keys = []; selected = []; confirmed = []; summary = {}; insight = null; pending = [] } if (deleteSelection.has('prompt')) { savedPrompts = []; persist(); draftPrompt = ''; promptId = null } if (deleteSelection.has('character')) characterForm = { source: '', type: '', text: '', ratio: '', transparent: false }; deleteSelection.clear(); render(); msg('초기화 완료') } catch (e) { msg(e.message) } }) }


const rmHotels = ['아르반호텔', '라이온호텔', '하운드호텔', '레니스호텔', '덴바스타호텔', '부산비즈니스호텔']; let rmData = null, rmBusy = false; const rmMoney = n => Number(n).toLocaleString('ko-KR') + '원';
function rmPage() { return aightV19RMPage(); }
function normalizePlatform(name) {
    const value = String(name ?? '').trim();
    const aliases = {
        'hoteles.com': 'Hotels.com', 'hotels.com': 'Hotels.com',
        'expedia.co.kr': 'Expedia', 'expedia.com': 'Expedia', 'expedia': 'Expedia',
        'agoda': 'Agoda', 'booking.com': 'Booking.com', 'trip.com': 'Trip.com'
    };
    return Object.prototype.hasOwnProperty.call(aliases, value.toLowerCase()) ? aliases[value.toLowerCase()] : value;
}
function rmNormalizedRows(rows) {
    return rows.map(x => ({ ...x, '예약플랫폼': normalizePlatform(x['예약플랫폼']) }));
}
function rmResults() { return aightV13RMResults(); }
function rmProduct(x) { return /패키지|package|쿠폰|coupon|막걸리|casino|카지노|late check|늦은 체크인/i.test(x['객실명'] + ' ' + x['포함사항']) ? '특수 상품' : '일반 상품 추정' }
function rmGrade(n) { return [['스위트', /suite|스위트/i], ['프리미어', /premier|프리미어/i], ['디럭스', /deluxe|디럭스/i], ['슈페리어', /superior|슈페리어/i], ['스탠다드', /standard|스탠다드/i], ['스튜디오', /studio|스튜디오/i]].find(x => x[1].test(n))?.[0] || '' }
function rmIncludes(x) { try { let v = JSON.parse(x || '[]'); return Array.isArray(v) ? [...new Set(v.map(String))].filter(Boolean) : [String(v)] } catch { return x ? [String(x)] : [] } }
function rmClean(rows) { let m = new Map(); for (let x of rows) { let k = JSON.stringify([x['호텔명'], x['객실명'], x['예약플랫폼'], x['1박요금'], x['세금조건'], x['체크인'], x['체크아웃'], x['투숙인원']]); if (!m.has(k)) m.set(k, []); m.get(k).push(x) } return [...m.values()].flatMap(g => { let detailed = g.filter(x => x['데이터구분'] === '객실별 상품' && rmIncludes(x['포함사항']).length); let pool = detailed.length ? detailed : g; let seen = new Set(); return pool.filter(x => { let k = JSON.stringify([rmIncludes(x['포함사항']).sort(), x['침대정보'], x['객실수용인원']]); if (seen.has(k)) return false; seen.add(k); return true }) }) }
// Keep original platform records; aggregate only display rows with identical recorded conditions.
function rmCondition(x) { return JSON.stringify([x['호텔명'], x['객실명'], x['객실유형'], x['체크인'], x['체크아웃'], x['투숙인원'], x['세금조건'], rmIncludes(x['포함사항']).map(v => v.trim()).sort(), rmIncludes(x['침대정보']).sort(), x['객실수용인원'] ?? null]) }
function rmMergePlatforms(rows) { let map = new Map(); for (let x of rows) { let k = JSON.stringify([rmCondition(x), Number(x['1박요금'])]); if (!map.has(k)) map.set(k, { ...x, platforms: new Set() }); map.get(k).platforms.add(x['예약플랫폼'] || '미확인') } return [...map.values()].map(x => ({ ...x, platforms: [...x.platforms].sort() })) }
function rmPlatformGroups(rows) { let map = new Map(); for (let x of rows) { let k = rmCondition(x); if (!map.has(k)) map.set(k, { sample: x, prices: new Map() }); let g = map.get(k), name = x['예약플랫폼']; if (name && (!g.prices.has(name) || g.prices.get(name) > Number(x['1박요금']))) g.prices.set(name, Number(x['1박요금'])) } return [...map.values()].filter(g => g.prices.size > 1) }
function aightOriginalRmTable() {
    let q = id => document.getElementById(id); if (!q('rmRows') || !rmData) return; let all = rmClean(rmNormalizedRows(rmData.rows).filter(x => ['객실별 요금', '객실별 상품'].includes(x['데이터구분']) && x['객실명'] && x['객실명'] !== '객실명 미제공')); let base = all.filter(x => (q('rmHotelFilter').value === '전체 호텔' || x['호텔명'] === q('rmHotelFilter').value) && (q('rmTypeFilter').value === '전체 객실' || x['객실유형'] === q('rmTypeFilter').value)); let filtered = base.filter(x => !q('rmPlatformFilter').value || x['예약플랫폼'] === q('rmPlatformFilter').value); let rows = rmMergePlatforms(filtered); const countNode = q('aightRmFilterCount'); if (countNode) countNode.textContent = '표시 중인 요금 조건 ' + rows.length.toLocaleString('ko-KR') + '개 / 전체 ' + rmMergePlatforms(all).length.toLocaleString('ko-KR') + '개'; const reset = q('aightRmResetFilters'); if (reset) reset.onclick = () => { ['rmHotelFilter', 'rmTypeFilter', 'rmPlatformFilter'].forEach(id => q(id).selectedIndex = 0); rmTable() }; let hotels = [...new Set(rows.map(x => x['호텔명']))].sort((a, b) => a === '아르반호텔' ? -1 : b === '아르반호텔' ? 1 : a.localeCompare(b, 'ko')); q('rmRows').innerHTML = hotels.map(h => { let group = rows.filter(x => x['호텔명'] === h).sort((a, b) => a['객실명'].localeCompare(b['객실명'], 'ko') || a['1박요금'] - b['1박요금']); return `<tr class="rm-group"><td colspan="6">${esc(h)} <small>${group.length}개 요금 조건</small></td></tr>` + group.map((x, i) => `<tr><td>${i === 0 ? esc(h) : ''}</td><td>${i === 0 || group[i - 1]['객실명'] !== x['객실명'] ? `<b>${esc(x['객실명'])}</b>` : ''}</td><td><div class="rm-platform-list">${x.platforms.map(t => `<span>${esc(t)}</span>`).join('')}</div></td><td class="rm-price">${rmMoney(x['1박요금'])}</td><td>${esc(x['세금조건'] === '세금 여부 미확인' ? '미확인' : x['세금조건'])}</td><td>${esc(rmIncludes(x['포함사항']).join(' · ') || '정보 미제공')}</td></tr>`).join('') }).join('') || '<tr><td colspan="6">조건에 맞는 객실이 없습니다.</td></tr>';
    let pg = rmPlatformGroups(base).filter(g => !q('rmPlatformFilter').value || g.prices.has(q('rmPlatformFilter').value)); q('rmPlatformCompare').innerHTML = pg.length ? `<div class="rm-scroll"><table class="rm-table rm-platform-table"><thead><tr><th>호텔 / 객실</th><th>예약 조건</th><th>플랫폼별 1박 최저 요금</th><th>최고–최저 차이</th></tr></thead><tbody>${pg.map(g => { let x = g.sample, ps = [...g.prices.entries()].sort((a, b) => a[1] - b[1]); return `<tr><td><small>${esc(x['호텔명'])}</small><br><b>${esc(x['객실명'])}</b></td><td>${esc(rmIncludes(x['포함사항']).join(' · ') || '정보 미제공')}<small class="rm-room-label">${esc(x['세금조건'] || '세금 미확인')}</small></td><td>${ps.map(([n, p]) => `<div class="rm-platform-price"><span>${esc(n)}</span><b>${rmMoney(p)}</b></div>`).join('')}</td><td class="rm-price">${rmMoney(ps.at(-1)[1] - ps[0][1])}</td></tr>` }).join('')}</tbody></table></div>` : '<p class="small">동일 조건으로 비교할 수 있는 복수 플랫폼 데이터가 없습니다.</p>';
    let eligible = all.filter(x => x['객실유형'] && x['객실유형'] !== '미확인'); let groups = new Map(); for (let x of eligible.filter(x => x['호텔명'] === '아르반호텔')) { let k = JSON.stringify([x['객실명'], x['체크인'], x['체크아웃'], x['투숙인원']]); if (!groups.has(k) || groups.get(k)['1박요금'] > x['1박요금']) groups.set(k, x) } let tips = []; for (let x of groups.values()) { let same = eligible.filter(y => y['호텔명'] !== '아르반호텔' && y['객실유형'] === x['객실유형'] && y['체크인'] === x['체크인'] && y['체크아웃'] === x['체크아웃'] && y['투숙인원'] === x['투숙인원'] && !(x['세금조건'] !== '세금 여부 미확인' && y['세금조건'] !== '세금 여부 미확인' && x['세금조건'] !== y['세금조건'])); let grade = rmGrade(x['객실명']); let exact = same.filter(y => grade && rmGrade(y['객실명']) === grade); let m = exact.length ? exact : same; let prices = new Map(); for (let y of m) { let h = y['호텔명']; if (!prices.has(h) || prices.get(h)['1박요금'] > y['1박요금']) prices.set(h, y) } let candidates = [...prices.values()]; if (!candidates.length) { tips.push(`<article class="rm-advice-card"><h3>${esc(x['객실명'])}</h3><p>아르반 ${rmMoney(x['1박요금'])} · 비교 후보 없음</p><small>같은 객실 유형의 추가 요금 확보 필요</small></article>`); continue } let avg = candidates.reduce((a, y) => a + y['1박요금'], 0) / candidates.length; let diff = x['1박요금'] - avg, pct = diff / avg * 100; let sign = n => n > 0 ? '+' : ''; let tax = [x, ...candidates].some(y => y['세금조건'] === '세금 여부 미확인'); tips.push(`<article class="rm-advice-card"><div class="rm-advice-head"><h3>${esc(x['객실명'])}</h3><span class="rm-tag">${exact.length ? '등급·유형 일치' : '유형만 일치'}</span></div><div class="rm-advice-metrics"><div><small>아르반 요금</small><b>${rmMoney(x['1박요금'])}</b></div><div><small>경쟁 ${candidates.length}곳 평균</small><b>${rmMoney(Math.round(avg))}</b></div><div><small>평균 대비</small><b>${sign(diff)}${rmMoney(Math.round(diff))} (${sign(pct)}${pct.toFixed(1)}%)</b></div></div><div class="rm-candidates">${candidates.map(y => `<div><span>${esc(y['호텔명'])} · ${esc(y['객실명'])}</span><b>${rmMoney(y['1박요금'])}</b></div>`).join('')}</div><p><b>조정 검토:</b> ${pct > 10 ? '경쟁 요금보다 높음. 시설 차별점과 예약률을 확인하고 수요가 낮다면 할인 또는 혜택 추가 검토.' : pct < -10 ? '경쟁 요금보다 낮음. 점유율이 높고 수요가 충분할 경우 단계적 인상 검토.' : '경쟁 평균과 유사. 현재 요금을 유지하며 예약률과 경쟁 요금 변동 확인.'}</p><small>참고용 비교 · ${tax ? '세금 조건 미확인 포함 · ' : ''}객실 면적, 조식 및 취소 조건 별도 확인 필요</small></article>`) } q('rmAdvice').innerHTML = '<p class="small">아르반 객실별 최저 수집 요금과 경쟁 호텔별 유사 객실 최저 수집 요금의 평균을 비교합니다. 동일 등급 우선, 없으면 동일 유형을 참고합니다. ±10%는 검토 기준이며 실제 권장 판매가는 아닙니다.</p>' + (tips.join('') || '<p>비교 가능한 아르반 객실 요금이 없습니다.</p>')
}
function bindRM() { return aightV19BindRM(); }


let characterLibrary = [];
try { characterLibrary = JSON.parse(localStorage.getItem('aight-characters') || '[]'); } catch { }
let characterFilter = '', characterSelected = '';
function characterLibraryPage() {
    const list = characterLibrary.filter(x => !characterFilter || characterFilter === '전체' || x.kind === characterFilter);
    const item = list.find(x => x.id === characterSelected);
    return `<h1>캐릭터 보관함</h1><div class="two extra-columns"><section class="panel extra-panel"><h3>저장된 캐릭터</h3><div class="extra-choices">${['전체', '아리', '루', '아리 & 루'].map(k => `<button class="extra-choice ${k === characterFilter ? 'chosen' : ''}" data-character-filter="${esc(k)}">${esc(k)}</button>`).join('')}</div><div class="file-actions"><span class="small">저장된 이미지 ${list.length}개</span></div><div class="character-grid">${list.map(x => `<button class="character-tile ${x.id === characterSelected ? 'chosen' : ''}" data-character-id="${esc(x.id)}"><img src="${esc(x.src)}" alt="${esc(x.name)}"><b>${esc(x.name)}</b><small>${esc(x.kind)}</small></button>`).join('') || '<p class="small">저장된 캐릭터 이미지가 없습니다.</p>'}</div><div class="character-import"><label>캐릭터 분류 ${select('characterImportKind', ['아리', '루', '아리 & 루'], '아리')}</label><label class="extra-choice character-upload">이미지 등록<input id="characterImport" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="small" id="characterMessage">기존 이미지 파일을 등록할 수 있습니다.</p></div></section><section class="panel extra-panel"><h3>캐릭터 상세</h3><div class="extra-preview character-preview">${item ? `<img src="${esc(item.src)}" alt="${esc(item.name)}">` : '<div>캐릭터 이미지를 선택하세요.</div>'}</div>${item ? `<p>${esc(item.name)} / ${esc(item.kind)}</p><div class="two compact"><button class="extra-choice" id="characterDownload">이미지 다운로드</button><button class="danger" id="characterDelete">이미지 삭제</button></div>` : '<button class="extra-choice" disabled>이미지 다운로드</button>'}</section></div>`;
}
function bindCharacterLibrary() {
    const q = id => document.getElementById(id);
    document.querySelectorAll('[data-character-filter]').forEach(b => b.onclick = () => { characterFilter = b.dataset.characterFilter; characterSelected = ''; render(); });
    document.querySelectorAll('[data-character-id]').forEach(b => b.onclick = () => { characterSelected = b.dataset.characterId; render(); });
    q('characterImport').onchange = e => {
        const f = e.target.files[0], kind = q('characterImportKind').value;
        if (!f) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { q('characterMessage').textContent = 'PNG, JPG, WEBP 파일만 등록할 수 있습니다.'; return; }
        const reader = new FileReader();
        reader.onload = () => {
            const item = { id: crypto.randomUUID(), name: f.name, kind, src: reader.result };
            const next = [item, ...characterLibrary];
            try { localStorage.setItem('aight-characters', JSON.stringify(next)); } catch { if (q('characterMessage')) q('characterMessage').textContent = '브라우저 저장 공간이 부족합니다.'; return; }
            characterLibrary = next; characterFilter = ''; characterSelected = item.id; if (page === 'character-library') render();
        };
        reader.readAsDataURL(f);
    };
    if (q('characterDownload')) q('characterDownload').onclick = () => { const x = characterLibrary.find(x => x.id === characterSelected); if (!x) return; const a = document.createElement('a'); a.href = x.src; a.download = x.name; a.click(); };
    if (q('characterDelete')) q('characterDelete').onclick = () => { if (!confirm('선택한 이미지를 삭제할까요?')) return; const next = characterLibrary.filter(x => x.id !== characterSelected); localStorage.setItem('aight-characters', JSON.stringify(next)); characterLibrary = next; characterSelected = ''; render(); };
}

render();

// AIGHT update event handler
document.addEventListener('click', event => {
    const btn = event.target.closest('[data-aight-rm-jump]');
    if (btn) document.getElementById(btn.dataset.aightRmJump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
window.addEventListener('storage', event => {
    if (event.key === AIGHT_IMAGE_PROMPT_KEY || event.key === null) { aightImagePrompts = aightV20ReadImagePrompts(); if (page === 'character-library') render(); }
    if (event.key === AIGHT_PROMPT_KEY || event.key === null) {
        savedPrompts = aightReadPrompts();
        if (page === 'prompt-library' || page === 'delete-prompt') render();
    }
});


function aightNativeCountries() {
    return [['KR', '한국', '🇰🇷', '#e0f1f3', '#076b80'], ['CN', '중국', '🇨🇳', '#f7ead8', '#8b5116'], ['TW', '대만', '🇹🇼', '#e1efe7', '#286b52'], ['JP', '일본', '🇯🇵', '#f6e3ea', '#963b5a'], ['US', '미국', '🇺🇸', '#ece5f5', '#63438d'], ['RU', '러시아', '🇷🇺', '#e3ebf6', '#385b89']];
}
function aightCalToday() {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function aightCalState() {
    if (!aightCalState.value) {
        const today = aightCalToday();
        aightCalState.value = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)), day: today, country: 'ALL', events: [], cache: new Map(), request: 0, loading: false, error: '' };
    }
    return aightCalState.value;
}
function aightIsCalendar() {
    const match = (entries) => Array.isArray(entries) && entries.some(entry => Array.isArray(entry) && ((entry[0] === page && /공휴일|달력|캘린더|holiday|calendar/i.test(String(entry[0]) + ' ' + String(entry[1]))) || match(entry[2])));
    return /holiday|calendar/i.test(String(page)) || match(menus);
}
function aightCalColor(c) { return aightNativeCountries().find(x => x[0] === c); }
function aightCalDate(y, m, d) { return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
function aightCalEvent(e, detail = false) { return aightV18CalendarEvent(e, detail); }
function aightCalPaint() {
    const root = document.querySelector('#aightNativeCalendar'); if (!root || !aightIsCalendar()) return;
    const s = aightCalState(), cs = aightNativeCountries(), today = aightCalToday(), first = new Date(s.year, s.month - 1, 1).getDay(), days = new Date(s.year, s.month, 0).getDate();
    const filtered = s.events.filter(e => s.country === 'ALL' || e.country === s.country);
    const cells = Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => {
        const d = i - first + 1; if (d < 1 || d > days) return '<div class="aight-holiday-cell outside" aria-hidden="true"></div>';
        const date = aightCalDate(s.year, s.month, d), list = filtered.filter(e => e.date === date);
        return `<button type="button" class="aight-holiday-cell ${s.day === date ? 'selected' : ''} ${date === today ? 'today' : ''} ${i % 7 === 0 ? 'sun' : i % 7 === 6 ? 'sat' : ''}" data-aight-cal-day="${date}" aria-pressed="${s.day === date}"><span class="aight-holiday-number">${d}</span><span class="aight-holiday-items">${list.slice(0, list.length > 3 ? 2 : 3).map(e => aightCalEvent(e)).join('') + (list.length > 3 ? `<span class="aight-holiday-more">+${list.length - 2}개</span>` : '')}</span></button>`;
    }).join('');
    const detail = filtered.filter(e => e.date === s.day);
    root.innerHTML = `<h1>국가별 공휴일</h1><div class="aight-holiday-filters" aria-label="국가 선택"><button type="button" class="aight-holiday-filter all ${s.country === 'ALL' ? 'active' : ''}" data-aight-cal-country="ALL" aria-pressed="${s.country === 'ALL'}">전체</button>${cs.map(c => `<button type="button" class="aight-holiday-filter ${s.country === c[0] ? 'active' : ''}" data-aight-cal-country="${c[0]}" aria-pressed="${s.country === c[0]}" style="--holiday-bg:${c[3]};--holiday-ink:${c[4]}">${c[2]} ${c[1]}</button>`).join('')}</div>${aightV16CalendarControls(s)}<section class="panel aight-holiday-panel"><div class="aight-holiday-toolbar"><button type="button" class="aight-holiday-arrow" data-aight-cal-nav="-1" aria-label="이전 달" ${s.year === 1900 && s.month === 1 ? 'disabled' : ''}>‹</button><h2>${s.year}년 ${s.month}월</h2><button type="button" class="aight-holiday-arrow" data-aight-cal-nav="1" aria-label="다음 달" ${s.year === 2100 && s.month === 12 ? 'disabled' : ''}>›</button><button type="button" class="aight-holiday-today" data-aight-cal-nav="today">오늘</button></div>${s.error ? `<p class="message" role="alert">${esc(s.error)} <button type="button" data-aight-cal-nav="retry">다시 시도</button></p>` : ''}<div class="aight-v17-calendar-scroll"><div class="aight-holiday-grid" aria-busy="${s.loading}">${['일', '월', '화', '수', '목', '금', '토'].map((v, i) => `<div class="aight-holiday-week ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${v}</div>`).join('')}${cells}</div></div></section><section class="panel aight-holiday-detail"><div class="aight-holiday-detail-head"><h3>선택한 날짜</h3><b>${esc(s.day)}</b></div>${s.loading ? '<p class="small" role="status">불러오는 중…</p>' : s.error ? '' : detail.length ? detail.map(e => aightCalEvent(e, true)).join('') : '<p class="small">공휴일 또는 대체근무일 없음</p>'}</section>`;
    root.onchange = event => { if (event.target.id === "aightUSState") { s.usState = event.target.value; aightCalLoad(); } };
    root.onclick = event => {
        const b = event.target.closest('button'); if (!b) return;
        if (b.dataset.aightCalCountry) { s.country = b.dataset.aightCalCountry; if (s.country !== 'US' && s.usState) { s.usState = ''; aightCalLoad(); } else aightCalPaint(); return; }
        if (b.dataset.aightCalDay) { s.day = b.dataset.aightCalDay; aightCalPaint(); return; }
        const nav = b.dataset.aightCalNav; if (!nav) return;
        if (nav === 'retry') { aightCalLoad(true); return; }
        if (nav === 'today') { const d = aightCalToday(); s.year = Number(d.slice(0, 4)); s.month = Number(d.slice(5, 7)); s.day = d; }
        else { const d = new Date(s.year, s.month - 1 + Number(nav), 1); if (d.getFullYear() < 1900 || d.getFullYear() > 2100) return; s.year = d.getFullYear(); s.month = d.getMonth() + 1; s.day = aightCalDate(s.year, s.month, 1); }
        aightCalLoad();
    };
}
async function aightCalLoad(force = false) {
    const s = aightCalState(), key = `${s.year}-${s.month}-${s.usState || ''}`, id = ++s.request;
    s.error = '';
    if (!force && s.cache.has(key)) { s.events = s.cache.get(key); s.loading = false; aightCalPaint(); return; }
    s.events = []; s.loading = true; aightCalPaint();
    try {
        const response = await fetch(`/api/aight/native-holidays?year=${s.year}&month=${s.month}&us_state=${encodeURIComponent(s.usState || '')}`);
        if (!response.ok) throw new Error('공휴일을 불러오지 못했습니다.');
        const data = await response.json(); if (!Array.isArray(data.events)) throw new Error('공휴일 데이터 오류');
        if (id !== s.request) return; s.events = data.events; s.cache.set(key, data.events);
    } catch (e) { if (id !== s.request) return; s.error = e.message || '공휴일을 불러오지 못했습니다.'; }
    finally { if (id === s.request) { s.loading = false; aightCalPaint(); } }
}
function aightRenderCalendar() {
    app.innerHTML = `<div class="layout">${sidebar()}<main class="content" id="aightNativeCalendar"></main></div>`;
    // Keep the existing sidebar navigation and hover styling without calling the old holiday renderer.
    document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { b.blur(); go(b.dataset.go); });
    aightCalLoad();
}
function aightV6OriginalRender() {
    if (aightIsCalendar()) return aightRenderCalendar();
    const result = aightRenderOriginal(); aightV4Cleanup();
    if (page === 'rm') aightSetupRM();
    return result;
}
function aightRmTabList() { return [['rmLowest', '호텔별 최저가'], ['rmDetail', '객실별 비교'], ['rmPlatformSection', '플랫폼별 비교'], ['rmAdviceSection', '가격 경쟁력']]; }
function aightSetupRM() {
    if (page !== 'rm') return;
    const root = document.querySelector('#rmResults'); if (!root) return;
    const sections = aightRmTabList().map(([id, label]) => [document.getElementById(id), id, label]).filter(([el]) => el);
    if (!sections.length) return;
    const activeIds = sections.map(x => x[1]);
    if (!activeIds.includes(aightSetupRM.selected)) aightSetupRM.selected = activeIds[0];
    // Move existing filter controls, preserving their event handlers and values.
    let filters = root.querySelector('.aight-rm-shared-filters');
    if (!filters) { const f = root.querySelector('.rm-detail-filters'); if (f) { filters = document.createElement('div'); filters.className = 'aight-rm-shared-filters'; const meta = root.querySelector('.aight-rm-filter-meta'); filters.append(f); if (meta) filters.append(meta); sections[0][0].before(filters); } }
    let tabbar = root.querySelector('.aight-rm-tabs-v3');
    if (!tabbar) { tabbar = document.createElement('nav'); tabbar.className = 'aight-rm-tabs-v3'; tabbar.setAttribute('aria-label', '요금 비교 결과'); (filters || sections[0][0]).before(tabbar); }
    const old = root.querySelector('.aight-rm-jump'); if (old) old.remove();
    tabbar.innerHTML = sections.map(([, id, label]) => `<button type="button" data-aight-rm-tab="${id}" aria-pressed="${id === aightSetupRM.selected}" class="${id === aightSetupRM.selected ? 'active' : ''}">${label}</button>`).join('');
    for (const [el, id] of sections) { el.hidden = id !== aightSetupRM.selected; }
    if (filters) filters.hidden = !['rmDetail', 'rmPlatformSection'].includes(aightSetupRM.selected);
    tabbar.onclick = e => { const b = e.target.closest('[data-aight-rm-tab]'); if (b) { aightSetupRM.selected = b.dataset.aightRmTab; aightSetupRM(); tabbar.querySelector(`[data-aight-rm-tab="${aightSetupRM.selected}"]`)?.focus(); } };
    // Display the loaded CSV's actual stay conditions in the existing read-only fields.
    const row = rmData?.rows?.[0];
    if (rmData && Array.isArray(rmData.rows)) {
        const rows = rmNormalizedRows(rmData.rows), names = [...new Set(rows.map(x => x['호텔명']))], mins = new Map();
        for (const x of rows) { const p = Number(x['1박요금']); if (x['데이터구분'] === '호텔 최저가' && Number.isFinite(p) && p > 0 && (!mins.has(x['호텔명']) || p < mins.get(x['호텔명']))) mins.set(x['호텔명'], p); }
        const own = mins.get('아르반호텔'), other = [...mins].filter(([h]) => h !== '아르반호텔').map(([, p]) => p), avg = other.length ? other.reduce((a, b) => a + b, 0) / other.length : null;
        const metrics = root.querySelector('.three');
        if (metrics) { metrics.innerHTML = [['수집 호텔', names.length + '개'], ['아르반 최저가', own == null ? '—' : rmMoney(own)], ['경쟁 호텔 최저가 평균', avg == null ? '—' : rmMoney(Math.round(avg))]].map(([label, value]) => `<div class="metric"><p class="small">${label}</p><strong>${value}</strong></div>`).join(''); }
        let counts = root.querySelector('.aight-rm-subcounts'); if (!counts) { counts = document.createElement('p'); counts.className = 'aight-rm-subcounts'; metrics?.after(counts); }
        const rooms = rows.filter(x => ['객실별 요금', '객실별 상품'].includes(x['데이터구분']) && x['객실명'] && x['객실명'] !== '객실명 미제공');
        counts.textContent = `객실 ${new Set(rooms.map(x => x['호텔명'] + '|' + x['객실명'])).size.toLocaleString('ko-KR')}개 · 요금 데이터 ${rows.length.toLocaleString('ko-KR')}개 · 평균 산출 경쟁 호텔 ${other.length}개`;
    }

}


function aightCompareGroups(rows) {
    const groups = new Map();
    for (const x of rows) {
        const price = Number(x['1박요금']);
        if (!Number.isFinite(price) || price <= 0 || !x['호텔명']) continue;
        const grade = rmGrade(x['객실명'] || '');
        const type = x['객실유형'] || '미확인';
        // Unknown types must not be silently matched with other hotels.
        const unknown = /미확인|기타|미분류/.test(type);
        const key = JSON.stringify([type, grade, x['체크인'], x['체크아웃'], x['투숙인원'], unknown ? x['호텔명'] + ' ' + x['객실명'] : '']);
        if (!groups.has(key)) groups.set(key, { type, grade, rows: [] });
        groups.get(key).rows.push(x);
    }
    return [...groups.values()].sort((a, b) => Number(!a.rows.some(x => x['호텔명'] === '아르반호텔')) - Number(!b.rows.some(x => x['호텔명'] === '아르반호텔')) || a.type.localeCompare(b.type, 'ko') || a.grade.localeCompare(b.grade, 'ko'));
}
function aightOfferCategory(x) {
    const info = rmIncludes(x['포함사항']).join(' ');
    if (/조식\s*(불포함|미포함)|without breakfast|breakfast not included/i.test(info)) return '조식 불포함';
    if (/조식\s*포함|breakfast included|free breakfast|조식 제공/i.test(info)) return '조식 포함';
    return '조식 미표기';
}
function aightBest(rows) { return rows.length ? Math.min(...rows.map(x => Number(x['1박요금']))) : null; }
function aightLegacyHotelMatrixV7(g, hotels, platformMode = false) {
    const byHotel = hotels.map(h => g.rows.filter(x => x['호텔명'] === h));
    const best = byHotel.map(aightBest);
    const priceCell = p => p == null ? '—' : `<strong class="aight-matrix-price">${rmMoney(p)}</strong>`;
    const row = (title, cells) => `<tr><th scope="row">${title}</th>${cells.map((v, i) => `<td class="${hotels[i] === '아르반호텔' ? 'own' : ''}">${v}</td>`).join('')}</tr>`;
    const list = (rows, key) => [...new Set(rows.map(x => x[key]).filter(Boolean))].map(esc).join('<br>') || '—';
    const platformRows = [...new Set(g.rows.map(x => x['예약플랫폼']).filter(Boolean))].sort();
    const cats = ['조식 미표기', '조식 불포함', '조식 포함'].filter(c => g.rows.some(x => aightOfferCategory(x) === c));
    return `<section class="aight-matrix-card"><h3>${esc([g.grade, g.type].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · '))}</h3><table class="aight-matrix"><colgroup><col style="width:14%">${hotels.map(() => '<col>').join('')}</colgroup><thead><tr><th>비교 항목</th>${hotels.map(h => `<th scope="col" class="${h === '아르반호텔' ? 'own' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${row('객실명', byHotel.map(rs => list(rs, '객실명')))}${row('1박 최저가', best.map(priceCell))}${platformMode ? platformRows.map(p => row(esc(p), byHotel.map(rs => priceCell(aightBest(rs.filter(x => x['예약플랫폼'] === p)))))).join('') : cats.map(c => row(c, byHotel.map(rs => priceCell(aightBest(rs.filter(x => aightOfferCategory(x) === c)))))).join('')}${row('최저가 플랫폼', byHotel.map((rs, i) => list(rs.filter(x => Number(x['1박요금']) === best[i]), '예약플랫폼')))}${row('세금 조건', byHotel.map((rs, i) => list(rs.filter(x => Number(x['1박요금']) === best[i]), '세금조건')))}${row('아르반 최저가 대비', best.map((p, i) => { const a = best[hotels.indexOf('아르반호텔')]; return p == null || a == null ? '—' : hotels[i] === '아르반호텔' ? '기준' : `${p > a ? '+' : p < a ? '−' : ''}${rmMoney(Math.abs(p - a))}`; }))}${row('예약 상세', byHotel.map(rs => rs.length ? `<details><summary>${rs.length}개 상품</summary>${rmMergePlatforms(rs).sort((a, b) => a['1박요금'] - b['1박요금']).map(x => `<div class="aight-offer"><b>${esc(x['객실명'])}</b><br>${esc(x.platforms.join(' · '))}<br><strong>${rmMoney(x['1박요금'])}</strong><br>${esc(x['세금조건'] || '미확인')}<br>${esc(rmIncludes(x['포함사항']).join(' · ') || '—')}</div>`).join('')}</details>` : '—'))}</tbody></table></section>`;
}
function aightRenderMatrices() {
    if (page !== 'rm' || !rmData) return;
    const q = id => document.getElementById(id);
    const hf = q('rmHotelFilter'), tf = q('rmTypeFilter'), pl = q('rmPlatformFilter');
    if (!hf || !tf || !pl) return;
    const raw = rmClean(rmNormalizedRows(rmData.rows).filter(x => ['객실별 요금', '객실별 상품'].includes(x['데이터구분']) && x['객실명'] && x['객실명'] !== '객실명 미제공'));
    const rows = raw.filter(x => (hf.value === '전체 호텔' || x['호텔명'] === hf.value || x['호텔명'] === '아르반호텔') && (tf.value === '전체 객실' || x['객실유형'] === tf.value) && (!pl.value || x['예약플랫폼'] === pl.value));
    const hotels = ['아르반호텔', ...new Set(raw.map(x => x['호텔명']).filter(h => h !== '아르반호텔'))];
    const groups = aightCompareGroups(rows);
    let dest = q('aightHotelMatrices');
    if (!dest) { dest = document.createElement('div'); dest.id = 'aightHotelMatrices'; const old = q('rmRows')?.closest('.rm-scroll'); if (old) { old.hidden = true; old.after(dest); } else q('rmDetail')?.append(dest); }
    if (dest) dest.innerHTML = groups.map(g => aightHotelMatrix(g, hotels)).join('') || '<p class="small">비교 가능한 객실이 없습니다.</p>';
    const plat = q('rmPlatformCompare'); if (plat) plat.innerHTML = groups.map(g => aightHotelMatrix(g, hotels, true)).join('') || '<p class="small">비교 가능한 객실이 없습니다.</p>';
    const count = q('aightRmFilterCount'); if (count) count.textContent = `객실 유형 ${groups.length}개`;
}
function aightV4Cleanup() {
    const root = document.querySelector('.content'); if (!root) return;
    const remove = /^(?:4 MiB는 AIGHT|현재 브라우저에 저장된 데이터 기준|선택한 CSV의 투숙 조건|객실명과 세금 조건이 다를 수 있어|동일 객실과 예약 조건 기준|동일하게 기록된 예약 조건 기준|아르반호텔 전체 객실 기준|아르반 객실별 최저 수집 요금과|서비스 환경 및 데이터 관리$|관리할 항목을 선택하세요|삭제할 (?:프롬프트|파일)을 선택하세요|초기화할 데이터 항목을 선택하세요|기존 이미지 파일을 등록할 수 있습니다|참고용 비교 ·)/;
    root.querySelectorAll('p.small').forEach(el => { if (remove.test(el.textContent.trim()) && el.id !== 'characterMessage') el.remove(); });
    // Keep live status targets, error messages, and destructive-action warnings.
    const cm = root.querySelector('#characterMessage'); if (cm?.textContent.trim() === '기존 이미지 파일을 등록할 수 있습니다.') cm.textContent = '';
    root.querySelectorAll('.extra-preview:not(.has-content) small').forEach(el => el.remove());
    if (page === 'rm') aightRenderMatrices();
}

function rmTable() { aightOriginalRmTable(); aightV4Cleanup(); }



function aightV6Language(country) {
    const map = { '중국': '중국어 간체', '대만': '중국어 번체', '영어권': '영어', '미국': '영어', '러시아': '러시아어', '일본': '일본어', '한국': '한국어', '기타': '한국어' };
    return map[country] || (typeof countryLang !== 'undefined' ? countryLang[country] : '') || '';
}
function aightV6Sidebar() {
    const nav = document.querySelector('.sidebar .nav');
    if (!nav) return;
    // Align flyouts and keep their hit area attached to the parent menu.
    nav.querySelectorAll('.nav-item').forEach(item => {
        const btn = item.querySelector(':scope > .nav-button');
        if (!btn) return;
        let arrow = btn.querySelector('.chev');
        if (!arrow) {
            arrow = document.createElement('span');
            arrow.className = 'chev';
            arrow.textContent = '›';
            btn.append(arrow);
        }
        arrow.setAttribute('aria-hidden', 'true');
        if (btn.classList.contains('active')) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
    });
    // Mouse clicks should never leave a focus-driven menu open.
    nav.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse') return;
        const button = e.target.closest('button');
        if (button) button.addEventListener('pointerup', () => button.blur(), { once: true });
    });
    nav.querySelectorAll('.fly').forEach(fly => {
        const parent = fly.parentElement;
        const position = () => {
            fly.style.top = ''; fly.style.left = ''; fly.style.right = '';
            if (!fly.getClientRects().length) return;
            const rect = fly.getBoundingClientRect();
            const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
            const bottom = Math.max(0, rect.bottom - window.innerHeight + 8);
            if (bottom) fly.style.top = `${(parent.classList.contains('sub-item') ? -.35 * rootPx : 0) - bottom}px`;
            if (rect.right > window.innerWidth - 8) {
                fly.style.left = 'auto'; fly.style.right = 'calc(100% + .5rem)';
                if (fly.getBoundingClientRect().left < 8) { fly.style.right = 'auto'; fly.style.left = `${Math.max(8, parent.getBoundingClientRect().left) - parent.getBoundingClientRect().left}px`; }
            }
        };
        parent.addEventListener('pointerenter', position);
        parent.addEventListener('focusin', position);
    });
}
function aightV6BindPrompt() {
    if (page !== 'prompt') return;
    const q = id => document.getElementById(id), button = q('makePrompt');
    if (!button) return;
    const country = q('country');
    if (country && country.value) form.country = country.value;
    form.language = aightV6Language(form.country);
    if (country) country.onchange = e => {
        form.country = e.target.value;
        form.language = aightV6Language(form.country);
        draftPrompt = ''; promptEpoch++; render();
    };
    // Replace the old validation, which required a removed language selector.
    button.onclick = async () => {
        const message = t => { const node = q('extraMsg'); if (node) node.textContent = t; };
        const chosen = (key) => document.querySelector(`[data-choice="${key}"].chosen`)?.dataset.value;
        const f = { ...form, channel: chosen('channel') || form.channel, country: country?.value || form.country, purpose: chosen('purpose') || form.purpose, keywords: q('keywords')?.value ?? form.keywords };
        f.language = aightV6Language(f.country);
        f.keywords = String(f.keywords || '').trim();
        if (!f.channel || !f.country || !f.language || !f.purpose) return message('콘텐츠 유형, 타깃 국가, 홍보 목적을 선택하세요.');
        if (!f.keywords) return message('핵심 키워드를 입력하세요.');
        Object.assign(form, f);
        const epoch = ++promptEpoch;
        button.disabled = true; button.textContent = '프롬프트 생성 중…'; message('');
        let text = '', fallback = false;
        try {
            const result = await api('/api/prompt/generate', f);
            if (typeof result?.text !== 'string' || !result.text.trim()) throw Error('빈 생성 결과');
            const supplement = aightMarketingSupplementV2(result.text);
            text = aightMarketingPromptV2(f, supplement);
            fallback = !supplement;
        } catch (e) {
            try { text = aightMarketingPromptV2(f); fallback = true; }
            catch (err) { if (epoch === promptEpoch && page === 'prompt') message('프롬프트 생성 실패: ' + (err.message || '오류')); }
        } finally {
            if (epoch === promptEpoch && page === 'prompt') {
                if (text) { draftPrompt = text; render(); message(fallback ? '규칙 기반 프롬프트 생성 완료' : '프롬프트 생성 완료'); }
                const b = q('makePrompt'); if (b) { b.disabled = false; b.textContent = '프롬프트 생성'; }
            }
        }
    };
    if (q('regeneratePrompt')) q('regeneratePrompt').onclick = () => q('makePrompt')?.click();
}
function aightV6ResetItems() { return [['review', '리뷰 데이터', '리뷰 CSV 파일 및 분석 결과'], ['rm', '호텔 요금 데이터', '요금 CSV, 원본 JSON 및 분석 결과'], ['prompt', '프롬프트 데이터', '저장된 프롬프트'], ['character', '캐릭터 데이터', '저장된 캐릭터 이미지']]; }
function aightV6ResetPage() {
    const items = aightV6ResetItems();
    return `<h1>데이터 초기화</h1><section class="panel extra-manage reset-panel"><h3>데이터 관리</h3><div class="extra-list">${items.map(([id, title, desc]) => `<label class="extra-record"><input type="checkbox" data-reset="${id}" ${deleteSelection.has(id) ? 'checked' : ''}><span><b>${title}</b><small>${desc}</small></span></label>`).join('')}</div><div class="file-actions"><label class="extra-check"><input id="resetAll" type="checkbox" ${items.every(x => deleteSelection.has(x[0])) ? 'checked' : ''}>전체 데이터 선택</label><button class="danger" id="resetNow" ${deleteSelection.size ? '' : 'disabled'}>선택 데이터 초기화</button></div><div class="message" id="extraMsg" role="status"></div></section><section class="panel white reset-notice"><h3>초기화 전 확인 사항</h3><p class="small">선택한 파일과 저장 데이터는 삭제 후 복구할 수 없습니다.<br>기본 캐릭터 이미지와 시스템 설정은 유지됩니다.</p></section>`;
}
function aightV6BindReset() {
    if (page !== 'reset') return;
    const q = id => document.getElementById(id), all = q('resetAll'), button = q('resetNow');
    const items = aightV6ResetItems(), ids = items.map(x => x[0]);
    if (!button || !all) return;
    all.onchange = e => { deleteSelection = new Set(e.target.checked ? ids : []); render(); };
    document.querySelectorAll('[data-reset]').forEach(b => b.onchange = () => { b.checked ? deleteSelection.add(b.dataset.reset) : deleteSelection.delete(b.dataset.reset); render(); });
    button.onclick = async () => {
        if (aightV6BindReset.busy) return;
        const chosen = ids.filter(id => deleteSelection.has(id));
        if (!chosen.length) return;
        const labels = chosen.map(id => items.find(x => x[0] === id)[1]);
        if (!confirm(labels.join(', ') + '을(를) 삭제할까요? 삭제한 파일과 데이터는 복구할 수 없습니다.')) return;
        aightV6BindReset.busy = true; button.disabled = true;
        document.querySelectorAll('[data-reset],#resetAll').forEach(e => e.disabled = true);
        const msg = q('extraMsg'); if (msg) msg.textContent = '초기화 중…';
        const done = [], failed = [];
        const addFailure = (id, error) => failed.push(`${items.find(x => x[0] === id)[1]}: ${error}`);
        try {
            const server = chosen.filter(id => id === 'review' || id === 'rm');
            if (server.length) {
                try {
                    const response = await api('/api/manage/reset-data', { categories: server });
                    for (const id of server) {
                        const result = response?.results?.[id];
                        if (result?.ok) { done.push(id); }
                        else addFailure(id, result ? `남은 파일 ${result.remaining ?? '?'}개` : '서버 응답 오류');
                    }
                    if (server.includes('review')) {
                        seq++; keys = []; selected = []; confirmed = []; summary = {}; insight = null; pending = []; files = [];
                        try { await refresh(); } catch (e) { if (done.includes('review')) { failed.push('리뷰 목록 갱신 실패'); } }
                    }
                    if (server.includes('rm')) {
                        rmData = null; bindRM.source = null; bindRM.conditions = null; aightSetupRM.selected = 'rmLowest';
                    }
                } catch (e) { for (const id of server) addFailure(id, e.message || '서버 연결 실패'); }
            }
            if (chosen.includes('prompt')) {
                try {
                    localStorage.removeItem('aight-prompts');
                    if (localStorage.getItem('aight-prompts') !== null) throw Error('저장소 삭제 실패');
                    savedPrompts = []; aightPromptReadError = false; draftPrompt = ''; promptId = null; promptEpoch++;
                    done.push('prompt');
                } catch (e) { addFailure('prompt', e.message || '저장소 삭제 실패'); }
            }
            if (chosen.includes('character')) {
                try {
                    localStorage.removeItem('aight-characters');
                    if (localStorage.getItem('aight-characters') !== null) throw Error('저장소 삭제 실패');
                    characterLibrary = []; characterSelected = ''; characterFilter = '전체';
                    characterForm = { source: '새 프롬프트 작성', type: '엽서 제작', text: '', ratio: '1 : 1', transparent: false };
                    done.push('character');
                } catch (e) { addFailure('character', e.message || '저장소 삭제 실패'); }
            }
            for (const id of done) deleteSelection.delete(id);
        } finally {
            aightV6BindReset.busy = false;
            if (page === 'reset') {
                render(); const output = q('extraMsg');
                if (output) output.textContent = failed.length ? (done.length ? '일부 초기화 완료\n' : '초기화 실패\n') + failed.join('\n') : '초기화 완료';
            }
        }
    };
}
function bindExtra() {
    if (page === 'prompt-library' || page === 'character-library') { aightV18BindLibrary(); return; }
    if (['character', 'ari', 'ru', 'both'].includes(page)) { aightV8BindCharacter(); return; }
    aightV6OriginalBindExtra();
    aightV6BindPrompt();
    aightV6BindReset();
}
function resetPage() { return aightV6ResetPage(); }
function render() {
    const result = aightV6OriginalRender();
    if (page === 'home') aightV5TrimLogo();
    return result;
}



function aightHotelCardsV7(g, hotels, platformMode = false) {
    const title = [g.grade, g.type].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · ');
    const byHotel = hotels.map(h => g.rows.filter(x => x['호텔명'] === h));
    const best = byHotel.map(aightBest), base = best[hotels.indexOf('아르반호텔')];
    const difference = p => p == null || base == null ? '—' : `${p > base ? '+' : p < base ? '−' : ''}${rmMoney(Math.abs(p - base))}`;
    return `<section class="aight-v7-group"><h3>${esc(title)}</h3><div class="aight-v7-grid">${hotels.map((h, i) => {
        const rs = byHotel[i], p = best[i], own = h === '아르반호텔';
        const offers = rmMergePlatforms(rs).sort((a, b) => Number(a['1박요금']) - Number(b['1박요금']));
        const taxes = rs.filter(x => Number(x['1박요금']) === p).map(x => x['세금조건'] || '미확인');
        const baseTaxes = (byHotel[hotels.indexOf('아르반호텔')] || []).filter(x => Number(x['1박요금']) === base).map(x => x['세금조건'] || '미확인');
        const differentTax = !own && p != null && base != null && !taxes.some(t => baseTaxes.includes(t)) && taxes.some(t => /포함|별도/.test(t)) && baseTaxes.some(t => /포함|별도/.test(t));
        return `<article class="aight-v7-hotel ${own ? 'own' : ''}"><h4>${esc(h)}</h4><div class="aight-v7-price"><span>1박 최저가</span><strong>${p == null ? '—' : rmMoney(p)}</strong></div><div class="aight-v7-diff"><span>${own ? '기준 호텔' : '아르반 대비'}</span><b class="${!own && p != null && base != null ? p < base ? 'lower' : p > base ? 'higher' : '' : ''}">${own ? (p == null ? '—' : '비교 기준') : difference(p)}${differentTax ? '<sup title="세금 조건이 다른 요금입니다">*</sup>' : ''}</b></div>${rs.length ? `<details class="aight-v7-detail"><summary>상세보기</summary><div class="aight-v7-offers">${offers.map(x => `<div class="aight-v7-offer"><b>${esc(x['객실명'])}</b><strong>${rmMoney(x['1박요금'])}</strong><span>${esc(x.platforms.join(' · '))}</span>${x['세금조건'] ? `<small>${esc(x['세금조건'])}</small>` : ''}${rmIncludes(x['포함사항']).length ? `<small>${esc(rmIncludes(x['포함사항']).join(' · '))}</small>` : ''}</div>`).join('')}</div></details>` : '<div class="aight-v7-empty">데이터 없음</div>'}</article>`;
    }).join('')}</div>${platformMode ? `<div class="aight-v7-platforms">${[...new Set(g.rows.map(x => x['예약플랫폼']).filter(Boolean))].sort().map(p => `<div class="aight-v7-platform"><b>${esc(p)}</b><div class="aight-v7-grid">${hotels.map((h, i) => { const n = aightBest(byHotel[i].filter(x => x['예약플랫폼'] === p)); return `<div><span>${esc(h)}</span><strong>${n == null ? '—' : rmMoney(n)}</strong></div>`; }).join('')}</div></div>`).join('')}</div>` : ''}</section>`;
}

function aightHotelMatrix(g, hotels, platformMode = false) { return aightHotelCardsV7(g, hotels, platformMode); }


function aightV8Kind() { return page === 'ru' ? '루' : page === 'both' ? '아리 & 루' : '아리'; }
function aightV8CharacterPage() {
    const f = characterForm, kind = aightV8Kind(), draft = f.imageDraft || '';
    const fields = [['outfit', '의상', '예: 한복, 크리스마스 의상'], ['pose', '포즈', '예: 손을 흔드는 모습'], ['background', '배경', '예: 아르반호텔 로비'], ['mood', '분위기', '예: 따뜻하고 밝은 분위기']];
    return `<div class="aight-v8-image"><h1>이미지 생성</h1>${aightV5ImageTabs()}
    <div class="two extra-columns"><section class="panel extra-panel">
    <div class="aight-v8-reference"><img class="aight-v13-reference" src="${aightV5Reference()}" alt="${esc(kind)} ${f.imageStyle === '3D' ? '3D' : '2D'} 원본"></div>${aightV5CharacterTabs()}
    <div class="extra-form"><label>이미지 스타일</label>${choices('imageStyle', ['2D', '3D'], f.imageStyle || '2D')}<label>제작 유형</label>${choices('type', ['엽서 제작', '포스터 제작', '홍보물 제작', '굿즈 제작'], f.type || '홍보물 제작')}
    <div class="aight-v8-fields">${fields.map(([k, l, h]) => `<label>${l}<input class="field" data-v8-field="${k}" maxlength="300" value="${esc(f[k] || '')}" placeholder="${h}"></label>`).join('')}</div>
    <label for="v8Details">추가 요청</label><textarea id="v8Details" maxlength="1500" rows="4" placeholder="추가할 세부 조건을 입력하세요.">${esc(f.text || '')}</textarea>
    <label for="v8Saved">저장된 프롬프트 불러오기</label><select class="field" id="v8Saved"><option value="">선택</option>${aightImagePrompts.filter(p => p.country === kind).map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select>
    <label>이미지 비율</label>${choices('ratio', ['1 : 1', '3 : 4', '4 : 3', '9 : 16'], f.ratio || '1 : 1')}
    <label class="extra-check"><input type="checkbox" id="v8Transparent" ${f.transparent ? 'checked' : ''}>배경 제거</label>
    </div><div class="aight-v8-action-row extra-bottom"><button type="button" class="primary" id="v8Make" ${f.imageBusy ? 'disabled' : ''}>${f.imageBusy ? '프롬프트 제작 중…' : '프롬프트 제작'}</button><button type="button" class="extra-choice" id="v8Reset">초기화</button></div></section>
    <section class="panel extra-panel"><h3>이미지 생성 프롬프트</h3>
    <textarea id="v8Result" class="aight-v8-result" readonly placeholder="제작된 프롬프트가 표시됩니다.">${esc(draft)}</textarea>
    <section class="aight-v11-summary" id="v11Summary" ${draft && f.imageSummary ? '' : 'hidden'}><h4>한국어 해석</h4><p id="v11SummaryText">${esc(f.imageSummary || '')}</p></section>
    <div class="two compact"><button class="extra-choice" id="v8Copy" ${draft ? '' : 'disabled'}>프롬프트 복사</button><button class="primary" id="v8Save" ${draft ? '' : 'disabled'}>프롬프트 저장</button></div>
    <div id="extraMsg" class="message" role="status">${esc(f.imageMessage || '')}</div></section></div></div>`;
}


// AIGHT_PROMPT_RULES_V2
const aightArtworkRulesV2 = {
    '엽서 제작': [
        'Postcard: create a collectible travel or seasonal scene with a clear emotional focus, naturally interacting mascots and a balanced relationship between setting and figures. Use a restrained palette, a clean edge margin and a coherent destination or seasonal motif. No mandatory greeting, caption or text.',
        '엽서: 여행지·계절 중심의 감성적인 장면, 캐릭터와 배경의 자연스러운 조화, 소장 가치, 가장자리 여백. 인사말 강제 생성 금지.'
    ],
    '포스터 제작': [
        'Poster: design a professional campaign key visual with one immediately readable focal point, strong visual hierarchy, clear silhouettes and intentional contrast. Compose at the selected aspect ratio; reserve generous clean negative space suitable for later typography, without rendering any text unless requested. Avoid rigid centered lineup, clutter and unnecessary framing.',
        '포스터: 시선을 끄는 중심 요소, 명확한 시각적 위계와 대비, 후편집 문구 배치를 위한 여백, 복잡한 배경과 경직된 나열 지양.'
    ],
    '홍보물 제작': [
        'Promotional artwork: communicate ARBAN HOTEL brand identity through the mascot, requested campaign concept and verified hotel context. Integrate only supplied or verified hotel features, seasonal or cultural motifs; avoid inventing actual hotel architecture, services, offers or signage. Create a friendly professional composition suitable for social and website use.',
        '홍보물: 호텔 브랜드, 시즌·국가별 홍보 콘셉트, 확인된 시설과 서비스 중심. SNS 및 홈페이지 활용에 적합한 전문적 구성.'
    ],
    '굿즈 제작': [
        'Merchandise artwork: create a standalone production-ready mascot graphic, legible at small sizes and suitable for stickers, keychains, tote bags or mugs. Use compact silhouette, restrained details, clear edges and ample safe margin. Keep all selected mascots and props fully inside the artwork. Use a clean background or transparent background if selected. Do not render product mockups unless explicitly requested.',
        '굿즈: 캐릭터 중심 원본 그래픽, 작은 크기에서도 명확한 형태, 인쇄 적합성, 소품 및 캐릭터 잘림 방지. 요청 없는 제품 목업 금지.'
    ]
};
function aightArtworkRuleV2(f, lang) {
    return (aightArtworkRulesV2[f.type] || aightArtworkRulesV2['홍보물 제작'])[lang === 'ko' ? 1 : 0];
}
// AIGHT_MASCOT_PROMPT_UNIFIED_20261230
// Anatomy is shared verbatim by 2D and 3D; only rendering instructions differ.
function aightV8MascotIdentity(kind) {
    const ari = [
        '[ARI — Character Identity, MANDATORY]',
        '- Ari is the original white rabbit. Keep the compact, short, softly rounded face and original head-to-body proportions; no elongated face, enlarged head or excessively wide exposed forehead.',
        '- Preserve the small forward-projecting muzzle, two small vertical oval black eyes, tiny solid black nose and original eye spacing. No mouth, eyebrows, eyelashes or blush.',
        '- Preserve two very long floppy white ears with elongated teal-blue inner-ear patches, original placement, length, width and curvature.',
        '- Keep the original slim white body, narrow rounded shoulders, long arms with rounded mitten-like paws, short sturdy legs, rounded feet and small round tail when visible.',
        '- A substantial, theme-appropriate hat or traditional headpiece MUST sit low enough to cover a substantial part of the forehead. No tiny perched hat, hairclip or bow alone. Do not hide the eyes, nose or ears or alter the head shape. The hat is mandatory even if the scene requests an uncovered head.',
        '- Tailor costume and pose to the original rabbit silhouette. Use feminine styling when appropriate.'
    ].join('\n');
    const lu = [
        '[LU — Character Identity, MANDATORY]',
        '- Lu is one compact pale pastel-yellow star body with EXACTLY SEVEN distinct, softly rounded star tips. Keep the original width-to-height ratio and all seven tips readable. Never use five, six or eight tips.',
        '- Preserve two tiny round solid-black eyes, one very small orange oval mouth, original eye spacing and minimal expression. No eyebrows, eyelashes, blush or additional facial features.',
        '- EXACTLY TWO identical, perfectly circular white hands: one on each side, FLOATING independently in midair. Both hands are completely detached from the star and from clothing. Keep a clearly visible gap between each hand and every part of the star, garment, sleeve and cuff in every pose.',
        '- NO arms, joints, connecting lines, fingers or sleeve-to-hand connections. Never attach the hands to the body, sleeves or costume. Maintain the two complete circular silhouettes; no oval, mitten-shaped or extra hands.',
        '- Exactly two thin, short black legs extend from the bottom of the star, with small rounded white feet. Preserve their original length, spacing and proportions. No additional limbs.',
        '- The seven-point star itself is the entire main body; NO separate head, neck, chest, waist, torso or humanoid body. Fit clothing directly around or across the existing star, leaving the seven rounded tips readable. Never add a human-shaped body or long robe below the star.',
        '- Changing clothes, props or poses must never change the original proportions, silhouette or detached floating-hand anatomy. Use masculine styling when appropriate.'
    ].join('\n');
    return [kind !== '루' ? ari : '', kind !== '아리' ? lu : ''].filter(Boolean).join('\n\n');
}
function aightV8MascotStyle(is3D) {
    if (is3D) return [
        '[3D Character Art Style]',
        'Soft, rounded stylized 3D mascot rendering with matte materials, clean solid base colors, subtle depth and gentle diffuse shading.',
        'Maintain the exact original front-view silhouette, colors, proportions and simplified facial features.',
        'Never use realistic fur, realistic human anatomy, excessive textures, or harsh dramatic lighting.',
        '[Art Direction - MANDATORY]',
        'Create a cohesive premium stylized 3D mascot illustration. Round, soft toy-like shapes; matte materials; controlled highlights; gentle diffuse lighting and soft contact shadows. Use a unified stylized 3D environment, not a pasted-in photographic backdrop.'
    ].join('\n');
    return [
        '[2D Flat Vector Art Style - MANDATORY]',
        'Create a polished commercial flat vector mascot illustration. Use bold, uniform, smooth black outlines with rounded joins and clean, simple, rounded shapes throughout. No thin scratchy or irregular outlines.',
        'Use crisp opaque solid-color flat fills, preserving the mascots’ original white, teal and pale-yellow identity colors. Select a few complementary clear campaign colors. Keep the character and scene graphics visually consistent.',
        'Use simple, large garment color panels and restrained decorative details. Minimize folds, seams, embroidery, jewelry and ornament. Do not add elaborate linework or tiny repetitive decorations.',
        'Use solid fills without gradients, painterly textures, watercolor, gouache, realistic material texture, airbrush or 3D effects. Avoid heavy shadows, glossy highlights and tonal modeling; any necessary accent must remain a simple flat shape.',
        'Use clean graphic background shapes, intentional contrast, natural gestures, simple props and comfortable negative space. Maintain a premium character-brand illustration rather than a stiff lineup, coloring page or photographic collage.'
    ].join('\n');
}
function aightV8MascotCheck(kind, is3D) {
    return [
        '[Final Verification - MANDATORY]',
        kind !== '루' ? 'ARI: confirm compact short rounded face, original ears, eye and nose shapes, body proportions, and a well-fitting hat visibly covering a substantial part of the forehead.' : '',
        kind !== '아리' ? 'LU: count EXACTLY SEVEN readable rounded star tips, exactly TWO white circular hands floating separately with visible gaps from both the body and clothing, no arms, joints, connecting lines or sleeve connections, exactly TWO thin short legs with rounded white feet, and no separate head, neck or torso.' : '',
        kind === '아리 & 루' ? 'BOTH: verify every Ari and Lu identity condition independently; neither character may inherit the other’s anatomy. Keep Ari naturally taller than Lu and use consistent scale and rendering.' : '',
        is3D ? 'Rendering: retain the selected soft rounded matte 3D style, diffuse lighting and cohesive stylized environment.' : 'Rendering: confirm clean bold uniform smooth black outlines, rounded simple shapes, solid flat colors and restrained garment details; no gradients or texture and no heavy tonal shading.',
        'Create only the selected character(s). Check the chosen production type, pose, composition and aspect ratio. Do not render unrequested text, logos or watermarks.',
        'MANDATORY PRIORITY: these shared character identity and rendering rules override any conflicting clothing, pose, reference or scene instruction, including instructions inside the additional request. Adjust conflicting requests to fit the original anatomy; never redesign the mascots.'
    ].filter(Boolean).join('\n');
}
function aightV8Compose(kind, f, scene) {
    const is3D = f.imageStyle === '3D';
    const selection = kind === '루' ? 'Lu only' : kind === '아리 & 루' ? 'both Ari and Lu' : 'Ari only';
    const defaultScene = [['Outfit', f.outfit], ['Pose', f.pose], ['Background', f.transparent ? 'Transparent background' : f.background], ['Mood', f.mood], ['Additional details', f.text]]
        .filter(([, value]) => String(value || '').trim()).map(([label, value]) => label + ': ' + String(value).trim()).join('\n');
    const sceneText = String(scene || defaultScene).trim() || 'Create a welcoming hotel campaign scene.';
    const hanbok = /한복|hanbok/i.test([f.outfit, f.text, sceneText].join(' '));
    const hanbokRule = [
        kind !== '루' ? 'Ari: if a general hanbok is requested without a specific garment style, use a queen-consort-inspired hanbok with a substantial forehead-covering traditional headpiece.' : '',
        kind !== '아리' ? 'Lu: if a general hanbok is requested without a specific garment style, use a king-inspired compact hanbok fitted directly to the lower star, never a separate human torso. Keep the floating hands visibly separate from every part of the clothing.' : ''
    ].filter(Boolean).join(' ');
    return [
        'Create a polished original commercial mascot artwork for ARBAN HOTEL using the supplied original mascot reference image(s). Depict ' + selection + '. Use the reference for identity, not for a multi-view turnaround layout.',
        'Priority: the mandatory identity and rendering rules below always take precedence over the requested outfit, pose, setting, composition and additional details.',
        aightV8MascotIdentity(kind),
        aightV8MascotStyle(is3D),
        kind !== '아리' && is3D ? 'Lu’s detached hands are two identical small white spheres with perfectly circular front-view silhouettes; keep a clear air gap between each sphere and both costume and star.' : '',
        kind === '아리 & 루' ? 'Arrange Ari and Lu as a harmonious pair with consistent style and scale. Ari is naturally taller than Lu; do not add a separate body to enlarge Lu.' : '',
        '[Composition and Costume]\nDesign clothing to fit the actual mascot body rather than adding new anatomy. Preserve readable silhouettes and natural poses. Keep outfits and props consistent with the selected style, avoid unnecessary decoration, and do not invent hotel details, signage or offers.',
        '[Production Format]\n' + aightArtworkRuleV2(f, 'en'),
        hanbok ? hanbokRule : '',
        '[Scene Requirements]\n' + sceneText,
        'Aspect ratio: ' + (f.ratio || '1 : 1').replace(/\s/g, '') + '.',
        f.transparent ? 'Transparent background overrides all scenery: isolate the complete selected character(s) and requested handheld or standalone props, with no floor, backdrop or border.' : (is3D ? 'Use the requested background and cohesive lighting.' : 'Interpret the requested background as clean flat graphic shapes in the same 2D vector style.'),
        aightV8MascotCheck(kind, is3D)
    ].filter(Boolean).join('\n\n');
}
function aightV11Summary(kind, f) {
    const short = value => String(value || '').replace(/\s+/g, ' ').trim();
    const character = kind === '아리 & 루' ? '아리와 루' : kind;
    const cast = kind === '루' ? character : kind === '아리 & 루' ? '이마를 가리는 모자를 쓴 아리와 루' : '이마를 가리는 모자를 쓴 아리';
    const style = f.imageStyle === '3D' ? '부드럽고 둥근 3D' : '굵고 매끄러운 검은 외곽선과 선명한 단색의 플랫 벡터 2D';
    const type = (f.type || '홍보물 제작').replace(/\s*제작$/, '');
    const lines = ['아르반호텔 ' + type + '용으로 ' + cast + '를 ' + style + ' 그림체로 표현합니다.'];
    const visual = [['의상은',f.outfit],['포즈는',f.pose],['배경은',f.transparent ? '투명 배경(배경 제거)' : f.background],['분위기는',f.mood]]
        .map(([label,value]) => [label, short(value)]).filter(([,value]) => value);
    if (visual.length) lines.push(visual.map(([label,value]) => label + ' ‘' + value + '’').join(', ') + '입니다.');
    const extra = short(f.text);
    if (extra) lines.push('추가 요청은 ‘' + extra + '’입니다.');
    lines.push('이미지 비율은 ' + (f.ratio || '1 : 1').replace(/\s/g,'') + '입니다.');
    return lines.join(' ');
}
// Reusing an old generated prompt must not re-introduce its obsolete anatomy
// or art-direction blocks. The archived text itself is never modified.
function aightV8SavedScene(text) {
    const raw = String(text || '').trim();
    const generated = /^(?:Create (?:a|an) (?:polished|original|premium)|Create Ari,|Create Lu,)/i.test(raw)
        && /ARBAN HOTEL|\[Character Identity|\[Star Body/i.test(raw);
    if (!generated) return raw;
    const match = raw.match(/(?:^|\n)(?:\[Scene Requirements\]|Scene requirements \(interpret quoted original-language details if present\):)\s*\n([\s\S]*?)(?=\n\s*Aspect ratio:|\n\s*\[Final (?:Quality Check|Verification)|$)/i);
    if (match) return match[1].trim();
    // Older generated drafts without a scene block have no reusable scene text.
    if (/\[Character Identity|\[ARI — Character Identity|\[LU — Character Identity|\[Star Body|\[Head and Face\]/i.test(raw)) return '';
    return raw;
}

function aightMarketingPromptV2(f, supplement) {
    const channels = {
        '인스타그램':['Instagram','Hook the audience in the first sentence; use short mobile-friendly sentences and paragraphs, approachable expressive wording, a relevant natural CTA for visits, bookings or participation, and 3–5 relevant local hashtags. Limit emojis and avoid hashtag stuffing.','첫 문장 관심 유도, 모바일용 짧은 문장·문단, 친근하고 감각적인 표현, 방문·예약·참여 유도, 현지 관련 해시태그 3~5개, 이모지·해시태그 남용 금지.'],
        '메일':['Email','Write a clear subject, optional concise preview, courteous greeting, main announcement, verified benefits, clear reservation or inquiry method, a single natural CTA and closing. Use a respectful, trustworthy tone; avoid sensational sales language.','목적이 명확한 제목과 필요시 미리보기, 정중한 인사말, 주요 안내, 확인된 혜택, 예약·문의 방법, 행동 유도, 마무리. 과장된 광고 표현 제한.'],
        '뉴스레터':['Newsletter','Structure with title, introduction, key news, subheadings and useful details; present verified hotel news and promotions systematically in a friendly professional voice; encourage continued interest and return visits.','제목, 도입부, 주요 소식, 소제목과 세부 내용. 호텔 소식과 프로모션을 체계적으로 전달하고 지속적인 관심과 재방문 유도.']
    };
    const purposes = {
        '호텔 홍보':['Hotel promotion','Emphasize ARBAN HOTEL identity and verified differentiators, relevant rooms, amenities, access and nearby attractions. Connect them to real guest experiences and trip purposes; encourage visits and bookings naturally.','브랜드 차별점, 확인된 객실·편의시설·접근성·주변 관광지, 투숙 경험과 여행 목적, 방문 및 예약 유도.'],
        '이벤트':['Event','Highlight the event theme and confirmed participation benefits. Clarify dates, eligibility and participation method when supplied. Relate to the season and relevant national holidays only when verified; use supplied event facts and encourage participation or bookings.','이벤트 주제·혜택, 제공된 행사 기간·대상·참여 방법, 확인된 시즌 및 공휴일 연계, 실제 제공 정보만 활용하고 참여·예약 유도.'],
        '굿즈 출시':['Merchandise launch','Reflect Ari and Lu identity; explain the product design, features, practical uses and collectible appeal. Use supplied launch date, price and purchasing method. Never invent limited editions, discounts, stock or availability.','아리·루 정체성, 디자인·특징·실용성·소장 가치, 제공된 출시일·가격·구매 방법. 미확인 한정판·할인·재고 생성 금지.']
    };
    const markets = {
        '중국':['Mainland China','Simplified Chinese','Use natural Mainland Chinese vocabulary, e.g. 双床房 if verified. Consider shopping trips and friend-group travel; twin or triple-room suitability, luggage space and Seomyeon access only if verified. Lunar New Year ideas, coupons and late checkout are proposed, not confirmed.','중국어 간체 및 현지 어휘. 친구 여행·쇼핑, 침대 분리·짐 공간·서면 접근성은 확인 후 활용. 춘절 혜택·쿠폰·레이트 체크아웃은 제안에 불과.'],
        '대만':['Taiwan','Traditional Chinese (Taiwan)','Use Taiwan-local vocabulary such as 飯店. Consider friends, couples and return visitors; twin-room or luggage space and Seomyeon routes only if verified. Group packages and return coupons are proposals.','대만식 번체 및 현지 어휘. 친구·연인·재방문객, 트윈 객실·짐 공간·서면 동선은 확인 후 활용. 패키지·쿠폰은 제안.'],
        '일본':['Japan','Japanese','Use natural Japanese politeness appropriate to the medium. Consider friends, mother-daughter trips, fan-event travel and graduation travel; verified twin beds, bathroom and outlet details, and practical short-trip routes. Graduation specials are proposals.','일본어와 매체에 맞는 존칭. 친구·모녀·팬 활동·졸업여행, 확인된 트윈 침대·욕실·콘센트·여행 동선 활용. 졸업 특가는 제안.'],
        '러시아':['Russia','Russian','Use natural Russian. Consider longer stays and family or companion travel when relevant; provide verified payment, room/window, laundry and travel or clinic access details only. Long-stay rates and coupons are proposals, not confirmed offers.','러시아어와 자연스러운 표현. 장기 투숙·가족·동반 여행, 확인된 결제·객실·창문·세탁·이동 정보 활용. 장기 요금·쿠폰은 제안.'],
        '영어권':['English-speaking markets','English','Use idiomatic English with an approachable tone. Consider couples, friends and Korean-culture travelers; verified room and bed details, Seomyeon access and local culture. Be transparent about room restrictions; quiet-room guarantees or multi-night discounts are proposals.','영어권 자연스러운 영어. 커플·친구·K콘텐츠 여행, 확인된 객실·침대·서면 접근성 활용. 객실 제한 투명 안내, 조용한 객실 보장·연박 할인은 제안.'],
        '한국':['South Korea','Korean','Use natural Korean suitable for the channel and occasion; use verified local travel and hotel context.','자연스러운 한국어와 국내 여행 맥락 적용.'],
        '기타':['Other market','Korean unless user specifies another language','Follow a clearly specified audience and language in the user input; otherwise use Korean, the existing default. Avoid inventing local market assumptions.','기타 국가: 입력에서 지정한 언어 우선, 미지정 시 기존 기본값인 한국어. 국가별 특성 임의 추정 금지.']
    };
    const ch = channels[f.channel], p = purposes[f.purpose], m = markets[f.country] || (f.country === '미국' ? markets['영어권'] : markets['기타']);
    if(!ch || !p) throw Error('콘텐츠 유형과 홍보 목적을 선택하세요.');
    const en = [
        'Act as a professional localized marketing writer for ARBAN HOTEL. Generate the final promotional copy, not instructions about writing it.',
        '[Brief]\nChannel: '+ch[0]+'\nPurpose: '+p[0]+'\nTarget market: '+m[0]+'\nOutput language: '+m[1]+'\nUser-supplied material (interpret its original language accurately): '+String(f.keywords||'').trim(),
        '[Channel rules]\n'+ch[1], '[Campaign rules]\n'+p[1],
        '[Localization and existing hotel marketing references]\n'+m[2]+' Use this PDF-derived marketing strategy only as contextual hypotheses: never assume all people in a country share the same preferences. Use native idioms and appropriate register, avoid literal translations, stereotypes, cultural taboos and inappropriate phrasing. Connect to verified holidays when relevant.',
        '[Common requirements]\nPrioritize user-supplied facts relevant to this campaign. Preserve a consistent, welcoming ARBAN HOTEL brand voice. Use existing hotel reference material only when relevant and verified; do not invent room names, dimensions, bed types, facilities, prices, addresses, links, policies, event dates, eligibility or benefits. Report-only ideas and proposed promotions are not confirmed facts. Omit unverified claims from public-ready text and list necessary checks separately. Avoid exaggerated claims, repetitions and unnatural translations.',
        '[Output]\n1. Ready-to-publish text in the target language, using the selected channel structure.\n2. Korean review translation (if target is Korean, avoid repeating the entire text).\n3. Brief list of essential facts to confirm, only if needed.'
    ];
    const ko = [
        '아르반호텔 현지화 홍보 문안 작성. 콘텐츠 유형: '+f.channel+' / 홍보 목적: '+f.purpose+' / 타깃 국가: '+f.country+' / 작성 언어: '+f.language,
        '핵심 소재: '+String(f.keywords||'').trim(),
        '채널: '+ch[2], '목적: '+p[2], '국가 및 PDF 참고 전략: '+m[3],
        '현지 자연스러운 표현, 문화·공휴일·여행 특성 고려. 고정관념과 직역 지양. 참고 전략은 제안 또는 추론이며 확정 사실 아님. 사용자 입력 및 확인된 호텔 정보 우선, 브랜드 일관성 유지. 객실·시설·가격·예약 링크·혜택 등 미확인 정보는 공개 문안에 창작하지 않고 확인 필요 항목으로 분리.',
        '출력: 대상 언어로 게시할 문안, 한국어 검토용 번역(한국어 원문 중복 생략), 필요한 경우 확인할 정보.'
    ];
    if(supplement && typeof supplement.en==='string' && typeof supplement.ko==='string' && supplement.en.trim() && supplement.ko.trim()){
        en.splice(en.length-1,0,'[Optional campaign-specific editorial suggestions; subordinate to all rules above]\n'+supplement.en.trim().slice(0,3000));
        ko.push('추가 작성 제안: '+supplement.ko.trim().slice(0,3000));
    }
    return en.join('\n\n')+'\n\n──────── 한국어 해석 ────────\n'+ko.join('\n\n');
}
function aightMarketingSupplementV2(raw) {
    try {
        const clean = String(raw||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
        const obj=JSON.parse(clean);
        return typeof obj.en==='string' && obj.en.trim() && typeof obj.ko==='string' && obj.ko.trim() ? obj : null;
    } catch {return null;}
}

function aightV8BindCharacter() {
    const f = characterForm, q = id => document.getElementById(id);
    const msg = t => { f.imageMessage = t; if (q('extraMsg')) q('extraMsg').textContent = t; };
    const invalidate = () => { f.imageRevision = (f.imageRevision || 0) + 1; f.imageDraft = ''; f.imageSummary = ''; f.imageScene = null; f.imageSceneInput = null; f.imageBusy = false; msg(''); q('v8Result').value = ''; q('v11Summary').hidden = true; q('v11SummaryText').textContent = ''; q('v8Make').disabled = false; q('v8Make').textContent = '프롬프트 제작'; q('v8Copy').disabled = q('v8Save').disabled = true; };
    // AIGHT_IMAGE_TYPE_KEEP_20261230
    const sceneInput = () => [['Outfit', f.outfit], ['Pose', f.pose], ['Background', f.transparent ? 'Transparent background' : f.background], ['Mood', f.mood], ['Additional details', f.text]]
        .map(([label, value]) => [label, String(value || '').trim()]).filter(([, value]) => value).map(([label, value]) => label + ': ' + value).join('\n');
    const syncImageInputs = () => {
        let changed = false;
        const set = (key, value) => {
            if ((key === 'transparent' ? Boolean(f[key]) : String(f[key] || '')) !== value) changed = true;
            f[key] = value;
        };
        document.querySelectorAll('.aight-v8-image [data-v8-field]').forEach(el => {
            if (['outfit', 'pose', 'background', 'mood'].includes(el.dataset.v8Field)) set(el.dataset.v8Field, el.value);
        });
        if (q('v8Details')) set('text', q('v8Details').value);
        if (q('v8Transparent')) set('transparent', q('v8Transparent').checked);
        return changed;
    };
    document.querySelectorAll('.aight-v8-image [data-choice]').forEach(b => b.onclick = () => {
        const key = b.dataset.choice, value = b.dataset.value;
        if (key !== 'type') { invalidate(); f[key] = value; render(); return; }

        // The type buttons change only the production type, without a full
        // page render. Even uncommitted DOM values and the saved selector stay.
        if (syncImageInputs()) invalidate();
        if (!['엽서 제작', '포스터 제작', '홍보물 제작', '굿즈 제작'].includes(value)) return;
        const previous = f.type || '홍보물 제작';
        f.type = value;
        document.querySelectorAll('.aight-v8-image [data-choice="type"]').forEach(button => {
            const active = button.dataset.value === value;
            button.classList.toggle('chosen', active);
            button.setAttribute('aria-pressed', String(active));
        });
        if (value === previous) return;
        if (f.imageBusy) return; // Pending translation uses the latest type when it completes.
        if (!f.imageDraft) return; // Preserve all inputs; generation is still user-initiated.
        // An already generated draft can change type locally, reusing its
        // translated scene. No additional translation API request is needed.
        if (typeof f.imageScene !== 'string' || f.imageSceneInput !== sceneInput()) {
            invalidate(); return;
        }
        const kind = aightV8Kind();
        f.imageDraft = aightV8Compose(kind, f, f.imageScene);
        f.imageSummary = aightV11Summary(kind, f);
        if (q('v8Result')) q('v8Result').value = f.imageDraft;
        if (q('v11SummaryText')) q('v11SummaryText').textContent = f.imageSummary;
        if (q('v11Summary')) q('v11Summary').hidden = !f.imageSummary;
        if (q('v8Copy')) q('v8Copy').disabled = false;
        if (q('v8Save')) q('v8Save').disabled = false;
        msg(f.imageTranslated ? '제작 유형 변경 완료' : '제작 유형 변경 완료 (입력 원문 유지)');
    });
    document.querySelectorAll('[data-v8-field]').forEach(el => el.oninput = () => { f[el.dataset.v8Field] = el.value; invalidate(); });
    q('v8Details').oninput = e => { f.text = e.target.value; invalidate(); };
    q('v8Transparent').onchange = e => { f.transparent = e.target.checked; invalidate(); };
    q('v8Saved').onchange = e => { const item = aightImagePrompts.find(p => p.id === e.target.value && p.country === aightV8Kind()); if (!item) return; f.text = aightV8SavedScene(item.text).slice(0, 1500); if (item.imageStyle === '2D' || item.imageStyle === '3D') f.imageStyle = item.imageStyle; q('v8Details').value = f.text; invalidate(); render(); };
    // AIGHT_IMAGE_RESET_20261230
    const resetButton = q('v8Reset');
    if (resetButton) resetButton.onclick = () => {
        if (characterForm !== f) return;
        if (!window.confirm('입력 내용과 생성 결과를 초기화할까요? 보관함에 저장된 프롬프트는 유지됩니다.')) return;
        // Replace only the in-memory image creation form. An in-flight
        // translation is ignored by the existing identity/revision guard.
        characterForm = {
            source: '', type: '홍보물 제작', imageStyle: '2D',
            outfit: '', pose: '', background: '', mood: '', text: '',
            ratio: '1 : 1', transparent: false,
            imageDraft: '', imageSummary: '', imageMessage: '',
            imageBusy: false, imageTranslated: false,
            imageScene: null, imageSceneInput: null,
            imageRevision: (f.imageRevision || 0) + 1
        };
        render();
    };
    q('v8Make').onclick = async () => {
        syncImageInputs();
        const kind = aightV8Kind(), startPage = page, revision = (f.imageRevision || 0) + 1;
        f.imageRevision = revision; f.imageBusy = true; f.imageDraft = ''; f.imageSummary = ''; msg(''); render();
        const original = sceneInput();
        let scene = original, translated = !/[^\x00-\x7F]/.test(original);
        if (!translated) { try { const r = await api('/api/aight/image-prompt/translate', { details: original }); if (r.text) { scene = r.text; translated = !!r.translated; } } catch { } }
        if (page !== startPage || characterForm !== f || f.imageRevision !== revision) return;
        f.imageScene = scene; f.imageSceneInput = original;
        f.imageDraft = aightV8Compose(kind, f, scene); f.imageSummary = aightV11Summary(kind, f); f.imageTranslated = translated; f.imageBusy = false;
        msg(translated ? '프롬프트 제작 완료' : '프롬프트 제작 완료 (영어 번역 미연결: 입력 원문 유지)'); render();
    };
    q('v8Copy').onclick = async () => { try { await navigator.clipboard.writeText(f.imageDraft); msg('복사 완료'); } catch { q('v8Result').focus(); q('v8Result').select(); msg('선택된 프롬프트를 복사하세요.'); } };
    q('v8Save').onclick = () => {
        if (!f.imageDraft) return; const title = window.prompt('프롬프트 이름', aightV8Kind() + ' ' + (f.type || '홍보물 제작')); if (!title?.trim()) return;
        try {
            const current = aightV20ReadImagePrompts(); if (aightV20ImageReadError) throw new Error('기존 저장 데이터를 읽지 못했습니다.');
            aightV20WriteImagePrompts([{ id: crypto.randomUUID(), title: title.trim(), channel: '캐릭터', country: aightV8Kind(), language: f.imageTranslated ? '영어' : '영어 + 원문', purpose: f.type || '홍보물 제작', keywords: [f.outfit, f.pose, f.background, f.mood, f.text].filter(Boolean).join(', '), text: f.imageDraft, summaryKo: f.imageSummary, imageStyle: f.imageStyle || '2D', date: new Date().toLocaleDateString('sv-SE') }, ...current]); msg('저장 완료');
        } catch (e) { msg(e.message || '저장하지 못했습니다.'); }
    };
}



function aightV9HolidayShort(value) {
    // Only remove the source-date suffix for known transferred-day-off labels.
    // Exact names and all source dates remain intact in the selected-day panel.
    return String(value || '').replace(/\s*\((?:перенесено с|substituted from|transferred from)\s+[^()]*\)\s*$/iu, '').trim();
}
function aightV9CalendarEvent(e, detail = false) {
    const c = aightCalColor(e.country); if (!c) return '';
    const native = String(e.name || ''), en = String(e.english || '').trim();
    const english = en && en.toLowerCase() !== native.toLowerCase() ? en : '';
    const full = english ? native + ' (' + english + ')' : native;
    const style = `--holiday-bg:${c[3]};--holiday-ink:${c[4]}`;
    if (detail) return `<div class="aight-holiday-event aight-holiday-detail-row" style="${style}" title="${esc(full)}"><b>${c[2]} ${c[1]}</b><span>${esc(full)}</span></div>`;
    const shortNative = aightV9HolidayShort(native) || native;
    const shortEnglish = aightV9HolidayShort(english) || english;
    return `<span class="aight-holiday-event aight-v9-holiday-chip" style="${style}" title="${esc(full)}"><span class="aight-v9-holiday-flag" aria-hidden="true">${c[2]}</span><span class="aight-v9-holiday-label"><span class="aight-v9-native">${esc(shortNative)}</span>${shortEnglish && shortEnglish.toLowerCase() !== shortNative.toLowerCase() ? `<span class="aight-v9-english">${esc(shortEnglish)}</span>` : ''}</span></span>`;
}
function aightV9Price(row) {
    const raw = row['1박요금'];
    const price = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(/,/g, '').trim());
    return Number.isFinite(price) && price > 0 ? price : null;
}
function aightV9Room(row) {
    const name = String(row?.['객실명'] ?? '').trim();
    return name && !/^(?:객실명\s*미제공|객실명\s*미확인|미제공|미확인|정보 없음|없음|unknown|n\/a|null|nan|-)$/i.test(name) ? name : '';
}
function aightV9Lowest(rows) {
    const order = ['아르반호텔', '덴바스타호텔', '라이온호텔', '레니스호텔', '하운드호텔', '부산비즈니스호텔'];
    const hotels = new Map(order.map(name => [name, []]));
    for (const row of rows) {
        const hotel = String(row['호텔명'] ?? '').trim();
        const p = aightV9Price(row);
        if (!hotel || p === null) continue;
        if (!hotels.has(hotel)) hotels.set(hotel, []);
        hotels.get(hotel).push({ row, price: p, room: aightV9Room(row) });
    }
    // A known room may be displayed only if an actual CSV row offers it at the same minimum.
    return [...hotels].map(([hotel, offers]) => {
        if (!offers.length) return { hotel, price: null, room: '' };
        const min = offers.reduce((p, x) => Math.min(p, x.price), Infinity);
        const equal = offers.filter(x => x.price === min);
        const chosen = equal.find(x => x.room && ['객실별 요금', '객실별 상품'].includes(x.row['데이터구분'])) || equal.find(x => x.room) || equal[0];
        return { hotel, price: min, room: chosen.room };
    });
}
function aightV9RMResults() {
    if (!rmData?.rows?.length) return '<section class="panel white aight-v9-rm-empty"><p class="small">CSV 파일을 선택하세요.</p></section>';
    const rows = aightV9Lowest(rmData.rows), arban = rows.find(x => x.hotel === '아르반호텔')?.price;
    return `<section class="panel white aight-v9-rm"><div class="aight-v9-rm-head" aria-hidden="true"><span>호텔</span><span>객실명</span><span>1박 최저가</span><span>아르반 대비</span></div>
    <div class="aight-v9-rm-list">${rows.map(x => {
        const own = x.hotel === '아르반호텔', diff = x.price === null || arban == null ? null : x.price - arban;
        const comparison = x.price === null ? '—' : own ? '비교 기준' : diff === null ? '—' : diff === 0 ? '동일' : (diff < 0 ? '−' : '+') + rmMoney(Math.abs(diff));
        return `<article class="aight-v9-rm-row ${own ? 'own' : ''}"><div class="aight-v9-rm-hotel">${esc(x.hotel)}</div><div class="aight-v9-rm-room">${x.price === null ? '—' : esc(x.room || '객실명 미제공')}</div><strong class="aight-v9-rm-price">${x.price === null ? '데이터 없음' : rmMoney(x.price)}</strong><span class="aight-v9-rm-diff ${diff === null || own ? '' : diff < 0 ? 'lower' : diff > 0 ? 'higher' : ''}"><small>아르반 대비</small>${esc(comparison)}</span></article>`;
    }).join('')}</div></section>`;
}



function aightV10RMResults(groupRows = rmData?.rows) {
    if (!groupRows?.length) return '<section class="panel white aight-v9-rm-empty"><p class="small">CSV 파일을 선택하세요.</p></section>';
    const rows = aightV9Lowest(groupRows);
    const arban = rows.find(x => x.hotel === '아르반호텔')?.price;
    return `<section class="aight-v10-rm" aria-label="호텔별 최저가"><div class="aight-v10-rm-grid">${rows.map(x => {
        const own = x.hotel === '아르반호텔', diff = x.price === null || arban == null ? null : x.price - arban;
        const comparison = x.price === null ? '—' : own ? '비교 기준' : diff === null ? '—' : diff === 0 ? '동일' : (diff < 0 ? '−' : '+') + rmMoney(Math.abs(diff));
        return `<article class="aight-v10-rm-card ${own ? 'own' : ''}">
            <h3>${esc(x.hotel)}</h3>
            <div class="aight-v10-rm-room">${x.price === null ? '—' : esc(x.room || '객실명 미제공')}</div>
            <div class="aight-v10-rm-price"><span>1박 최저가</span><strong>${x.price === null ? '데이터 없음' : rmMoney(x.price)}</strong></div>
            <div class="aight-v10-rm-diff ${diff === null || own ? '' : diff < 0 ? 'lower' : diff > 0 ? 'higher' : ''}"><span>아르반 대비</span><b>${esc(comparison)}</b></div>
        </article>`;
    }).join('')}</div></section>`;
}



function aightV13StayGroups(rows) {
    const groups = new Map();
    const date = v => String(v ?? '').trim().slice(0, 10);
    const guests = v => { const x = String(v ?? '').trim(); if (!x) return ''; const n = Number(x); return Number.isFinite(n) && n > 0 ? String(n) : x; };
    for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const start = date(row['체크인']), end = date(row['체크아웃']), adults = guests(row['투숙인원']);
        const key = JSON.stringify([start, end, adults]);
        if (!groups.has(key)) groups.set(key, { start, end, adults, rows: [] });
        groups.get(key).rows.push(row);
    }
    return [...groups.values()].sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999') || a.end.localeCompare(b.end) || Number(a.adults || 0) - Number(b.adults || 0));
}
function aightV13RMResults() {
    if (!rmData) return aightV17RMResults([]);
    const groups = aightV13StayGroups(rmData.rows || []);
    if (!groups.length) return '<section class="panel white aight-v9-rm-empty"><p class="small">저장된 요금 데이터가 없습니다.</p></section>';
    return groups.map(g => {
        const people = g.adults ? (/^\d+(?:\.\d+)?$/.test(g.adults) ? g.adults + '명' : g.adults) : '미기록';
        return `<section class="aight-v13-stay-group"><div class="aight-v13-stay"><div><span>체크인</span><strong>${esc(g.start || '미기록')}</strong></div><div><span>체크아웃</span><strong>${esc(g.end || '미기록')}</strong></div><div><span>투숙 인원</span><strong>${esc(people)}</strong></div></div>${aightV17RMResults(g.rows)}</section>`;
    }).join('');
}
function aightV13RMPage() {
    return `<h1>호텔 요금 비교</h1>${aightV17RMCollect()}<section class="panel aight-v13-rm-select"><h3>저장된 요금 데이터</h3><div class="aight-v13-file-controls"><label for="rmFile">CSV 파일<select class="field" id="rmFile"><option value="">파일 선택</option></select></label><button class="primary" id="rmLoad">CSV 요금 비교</button></div></section><p class="message rm-gap" id="rmMsg"></p><div class="section-head"><h2>호텔별 최저가</h2><a class="rm-link" id="rmDownload" hidden>CSV 다운로드</a></div><div id="rmResults">${rmResults()}</div>`;
}
function aightV13BindRM() {
    const q = id => document.getElementById(id), select = q('rmFile'), button = q('rmLoad');
    if (!select || !button) return;
    const active = () => page === 'rm' && q('rmFile') === select && q('rmLoad') === button;
    const msg = t => { if (active() && q('rmMsg')) q('rmMsg').textContent = t; };
    const display = () => {
        if (!active()) return;
        q('rmResults').innerHTML = rmResults();
        const dl = q('rmDownload'); if (dl) { dl.hidden = !rmData; if (rmData) dl.href = '/api/rm/download/' + encodeURIComponent(rmData.name); }
    };
    select.onchange = () => {
        if (rmData && select.value !== rmData.name) { rmData = null; bindRM.source = null; display(); }
        msg('');
    };
    button.onclick = async () => {
        const file = select.value; if (!file) return msg('CSV 파일을 선택하세요.');
        button.disabled = true; select.disabled = true; msg('');
        try {
            const result = await api('/api/rm/result/' + encodeURIComponent(file));
            if (!active()) return;
            if (!Array.isArray(result.rows)) throw Error('CSV 데이터 형식 오류');
            rmData = { ...result, name: result.name || file, rows: result.rows }; bindRM.source = rmData;
            display();
        } catch (e) { if (active()) msg(e.message === 'Failed to fetch' ? '서버에 연결할 수 없습니다. 실행 상태를 확인하세요.' : (e.message || 'CSV를 불러오지 못했습니다.')); }
        finally { if (active()) { button.disabled = false; select.disabled = false; } }
    };
    display();
    (async () => {
        button.disabled = true; select.disabled = true;
        try {
            const list = await api('/api/rm/files');
            if (!active()) return;
            if (!Array.isArray(list)) throw Error('CSV 목록 오류');
            select.innerHTML = '<option value="">파일 선택</option>' + list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
            if (rmData && list.includes(rmData.name)) select.value = rmData.name;
            else if (rmData) { rmData = null; bindRM.source = null; display(); }
            if (!list.length) msg('저장된 CSV 파일이 없습니다.');
        } catch { msg('CSV 목록을 불러오지 못했습니다. 서버 연결을 확인하세요.'); }
        finally { if (active()) { button.disabled = false; select.disabled = false; } }
    })();
}



function aightV16CalendarControls(s) {
    const states = [["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"], ["DC", "District of Columbia"]];

    const state = s.country === 'US' ? `<div class="aight-v16-region"><label for="aightUSState">미국 공휴일 범위</label><select class="field" id="aightUSState"><option value="">연방 공휴일</option>${states.map(([code, name]) => `<option value="${code}" ${s.usState === code ? 'selected' : ''}>${esc(name)} (${code})</option>`).join('')}</select></div>` : '';
    const notice = [2026, 2027].includes(s.year) ? '2026·2027년 중국 및 러시아 발표 일정 반영 · 대체근무일 별도 표시' : '연간 특별 휴일 및 대체근무 일정은 공식 발표와 다를 수 있음';
    return state + ([2026, 2027].includes(s.year) ? '' : '<p class="small aight-v16-status">연간 조정 일정 미검증</p>');
}
function aightV16CalendarEvent(e, detail = false) {
    const c = aightCalColor(e.country); if (!c) return '';
    const native = String(e.name || ''), english = String(e.english || '').trim();
    const en = english && native.toLowerCase() !== english.toLowerCase() ? english : '';
    const label = native + (en ? ' - ' + en : '');
    const work = e.kind === 'workday';
    const scope = e.country === 'US' ? (e.scope === 'state' ? ' · 주 공휴일 (' + e.state + ')' : ' · 연방 공휴일') : '';
    const tag = work ? '대체근무일' : e.kind === 'substitute' ? '대체휴일' : e.kind === 'citizen_holiday' ? '국민의 휴일' : '';
    const style = `--holiday-bg:${work ? '#fff0df' : c[3]};--holiday-ink:${work ? '#8a4600' : c[4]}`;
    const cls = work ? ' aight-v16-workday' : '';
    const shortNative = aightV9HolidayShort(native) || native, shortEnglish = aightV9HolidayShort(en) || en;
    if (detail) return `<div class="aight-holiday-event aight-holiday-detail-row${cls}" style="${style}" title="${esc(label)}"><b>${c[2]} ${c[1]}${esc(scope)}${tag ? ' · ' + tag : ''}</b><span>${esc(label)}</span></div>`;
    return `<span class="aight-holiday-event aight-v9-holiday-chip${cls}" style="${style}" title="${esc(label + (tag ? ' · ' + tag : ''))}"><span class="aight-v9-holiday-flag" aria-hidden="true">${c[2]}</span><span class="aight-v9-holiday-label"><span class="aight-v9-native">${work ? '근무 · ' : ''}${esc(shortNative)}</span>${shortEnglish ? `<span class="aight-v9-english">${esc(shortEnglish)}</span>` : ''}</span></span>`;
}


function aightV17CollectionMeta(kind) {
    return `<div class="aight-v17-meta"><div><span>SerpApi 무료 크레딧 잔여량</span><strong>—</strong></div><div><span>수집 진행 상태</span><strong>미연동</strong></div><div><span>${kind === 'rm' ? 'CSV 자동 저장' : '자동 분석 및 중복 제거'}</span><strong>미연동</strong></div></div>`;
}
function aightV17ReviewCollect() {
    return `<section class="panel aight-v17-collect"><div class="aight-v17-heading"><h3>리뷰 자동 수집</h3><button type="button" id="aightCollectReviews" class="primary aight-v17-pending" disabled>전체 리뷰 수집</button></div><div class="aight-v17-platforms" role="table" aria-label="플랫폼별 수집 현황"><div class="aight-v17-platform-head" role="row"><span role="columnheader">플랫폼</span><span role="columnheader">마지막 수집일</span><span role="columnheader">수집 상태</span></div>${['Google Maps', 'Tripadvisor', 'Trip.com'].map(name => `<div class="aight-v17-platform-row" role="row"><strong role="cell">${name}</strong><span role="cell">—</span><span role="cell" class="aight-v17-state">미연동</span></div>`).join('')}</div>${aightV17CollectionMeta('review')}</section>`;
}
let aightV17Stay = { start: '', end: '' };
function aightV17RMCollect() {
    return `<section class="panel aight-v17-collect"><div class="aight-v17-heading"><h3>객실 요금 조회</h3></div><div class="aight-v17-rm-dates"><label for="aightRMStart">체크인<input class="field" type="date" id="aightRMStart" value="${esc(aightV17Stay.start)}"></label><label for="aightRMEnd">체크아웃<input class="field" type="date" id="aightRMEnd" value="${esc(aightV17Stay.end)}"></label><button type="button" class="primary aight-v17-pending" id="aightRMCompare" disabled>요금 비교</button></div>${aightV17CollectionMeta('rm')}</section>`;
}
function aightV17BindRM() {
    aightV13BindRM();
    const start = document.getElementById('aightRMStart'), end = document.getElementById('aightRMEnd');
    if (!start || !end) return;
    const today = aightCalToday();
    start.min = today; end.min = today;
    function sync() {
        aightV17Stay.start = start.value;
        if (start.value) {
            const next = new Date(start.value + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
            end.min = next.toISOString().slice(0, 10);
            if (end.value && end.value < end.min) end.value = '';
        } else end.min = today;
        aightV17Stay.end = end.value;
    }
    start.addEventListener('change', sync); end.addEventListener('change', sync); sync();
}
// AIGHT_RM_HORIZONTAL_20261230
/* AIGHT_RM_LOCALIZED_20261230 */
function aightV17RMResults(groupRows = [], queried = false) {
    const rows = hmLowest(groupRows,aightRMArchiveOpen), arban = rows.find(x => x.hotel === '아르반호텔')?.price;
    const cards = rows.map(x => {
        const own = x.hotel === '아르반호텔', diff = x.price === null || arban == null ? null : x.price - arban;
        const compare = own ? (x.price === null ? '—' : '비교 기준') : diff === null ? '—' : diff === 0 ? '동일' : (diff < 0 ? '−' : '+') + rmMoney(Math.abs(diff));
        const room = x.price === null ? '—' : esc(x.room || '객실명 미제공');
        const source = x.price === null ? '—' : esc(groupRows.filter(r => r.호텔명 === x.hotel && Number(r['1박요금']) === x.price).map(r => r.출처 || r.예약플랫폼 || '').find(Boolean) || '—');
        const price = x.price === null ? (queried ? '요금 조회 불가' : '—') : rmMoney(x.price);
        const state = !own && diff !== null ? (diff > 0 ? 'higher' : diff < 0 ? 'lower' : '') : '';
        return `<article class="aight-rm-compare-card ${own ? 'own' : ''}" aria-label="${esc(x.hotel)}">
            <header class="aight-rm-compare-hotel"><span class="aight-rm-hotel-icon" aria-hidden="true"></span><strong>${esc(x.hotel)}</strong></header>
            <div class="aight-rm-compare-value"><span class="aight-rm-compare-sr">최저가 객실명: </span>${room}</div>
            <div class="aight-rm-compare-value"><span class="aight-rm-compare-sr">출처: </span>${source}</div>
            <div class="aight-rm-compare-price ${x.price === null ? 'empty' : ''}"><span class="aight-rm-compare-sr">1박 최저가: </span><strong class="aight-v17-price">${price}</strong></div>
            <div class="aight-rm-compare-diff"><span class="aight-rm-compare-sr">아르반호텔 대비: </span><span class="aight-v17-diff ${state}">${esc(compare)}</span></div>
        </article>`;
    }).join('');
    return `<section class="aight-v17-rm-results aight-rm-horizontal-results" aria-label="호텔별 최저가"><div class="aight-rm-card-scroll" role="region" aria-label="호텔 가로 비교" tabindex="0"><div class="aight-rm-compare-grid" style="--aight-rm-columns:${rows.length}"><div class="aight-rm-compare-labels" aria-hidden="true"><div>호텔명</div><div>최저가<br>객실명</div><div>출처</div><div>1박 최저가</div><div>아르반호텔<br>대비</div></div>${cards}</div></div></section>`;
}
function aightV17CalendarEvent(e, detail = false) {
    const c = aightCalColor(e.country); if (!c) return '';
    const native = String(e.name || ''), english = String(e.english || '').trim();
    const en = english && native.toLowerCase() !== english.toLowerCase() ? english : '';
    const type = e.kind === 'workday' ? '대체근무' : e.kind === 'substitute' ? '대체휴일' : e.kind === 'citizen_holiday' ? '국민의 휴일' : '';
    const scope = e.country === 'US' ? (e.scope === 'state' ? ' · 주 공휴일 (' + e.state + ')' : ' · 연방 공휴일') : '';
    const label = native + (en ? ' - ' + en : '');
    const style = `--holiday-bg:${c[3]};--holiday-ink:${c[4]}`;
    const cls = e.kind === 'workday' ? ' aight-v17-workday' : '';
    if (detail) return `<div class="aight-v17-event-detail${cls}" style="${style}"><div class="aight-v17-event-top"><strong>${c[2]} ${c[1]}${esc(scope)}</strong>${type ? `<span class="aight-v17-holiday-type">${type}</span>` : ''}</div><div class="aight-v17-event-native">${esc(native)}</div>${en ? `<div class="aight-v17-event-en">${esc(en)}</div>` : ''}</div>`;
    return `<span class="aight-v17-event${cls}" style="${style}" title="${esc(label)}"><span class="aight-v17-event-top"><span>${c[2]} ${c[1]}</span>${type ? `<span class="aight-v17-holiday-type">${type}</span>` : ''}</span><span class="aight-v17-event-native">${esc(native)}</span>${en ? `<span class="aight-v17-event-en">${esc(en)}</span>` : ''}</span>`;
}

var aightV18InsightPlatform = '전체 플랫폼', aightV18InsightCount = null, aightV18InsightRequest = 0, aightV18InsightBusy = false;
var aightV18Edit = null;
function aightV18InsightPage() {
    return `<h1>리뷰 분석 인사이트</h1><section class="panel white aight-v18-insight-filter"><div class="aight-v18-insight-controls"><div><label>플랫폼</label><div class="aight-v18-platform-choices">${['전체 플랫폼', 'Google Maps', 'Tripadvisor', 'Trip.com'].map(p => `<button type="button" class="extra-choice ${aightV18InsightPlatform === p ? 'chosen' : ''}" data-v18-ins-platform="${esc(p)}" aria-pressed="${aightV18InsightPlatform === p}" ${aightV18InsightBusy ? 'disabled' : ''}>${p === '전체 플랫폼' ? '전체' : p}</button>`).join('')}</div></div><div class="aight-v18-count"><label>분석 대상 리뷰</label><strong id="v18InsightCount">${aightV18InsightCount == null ? '—' : aightV18InsightCount.toLocaleString('ko-KR') + '개'}</strong></div><div class="aight-v18-insight-lang"><label for="insLang">언어</label>${select('insLang', langs, insLang)}</div><button class="primary" id="confirm" ${aightV18InsightBusy ? 'disabled' : ''}>${aightV18InsightBusy ? '분석 중…' : '인사이트 분석'}</button></div><p class="message" id="insMsg" role="status"></p></section><div class="section-head"><h2>인사이트 결과</h2></div><div class="aight-v18-insights" id="insights">${insightHTML()}</div>`;
}
function aightV18BindInsight() {
    const q = id => document.getElementById(id), button = q('confirm'), langPicker = q('insLang');
    if (!button || !langPicker) return;
    const active = () => page === 'insight' && q('confirm') === button;
    const request = ++aightV18InsightRequest;
    const payload = () => ({ keys: keys.slice(), language: insLang, platform: aightV18InsightPlatform });
    const countNode = q('v18InsightCount');
    if (countNode) {
        countNode.textContent = '—';
        const args = payload();
        if (!args.keys.length) { countNode.textContent = '0개'; aightV18InsightCount = 0; }
        else api('/api/summary', args).then(r => { if (active() && request === aightV18InsightRequest) { aightV18InsightCount = r.count ?? 0; countNode.textContent = aightV18InsightCount.toLocaleString('ko-KR') + '개'; } }).catch(() => { if (active()) countNode.textContent = '확인 불가'; });
    }
    function reset() {
        aightV18InsightCount = null; insight = null; confirmed = []; render();
    }
    document.querySelectorAll('[data-v18-ins-platform]').forEach(b => b.onclick = () => { if (aightV18InsightBusy) return; aightV18InsightPlatform = b.dataset.v18InsPlatform; reset(); });
    langPicker.disabled = aightV18InsightBusy;
    langPicker.onchange = e => { if (aightV18InsightBusy) return; insLang = e.target.value; reset(); };
    button.onclick = async () => {
        if (aightV18InsightBusy) return;
        const args = payload();
        if (!args.keys.length) { q('insMsg').textContent = '분석할 리뷰가 없습니다.'; return; }
        aightV18InsightBusy = true; button.disabled = true; button.textContent = '분석 중…'; langPicker.disabled = true;
        document.querySelectorAll('[data-v18-ins-platform]').forEach(b => b.disabled = true);
        q('insMsg').textContent = '분석 중…'; insight = null; q('insights').innerHTML = insightHTML();
        try {
            const r = await api('/api/insights', args);
            if (!active()) return;
            insight = r; q('insights').innerHTML = insightHTML();
            q('insMsg').textContent = r.mode === 'local' ? '키워드 기반 분석 완료' : 'AI 분석 완료';
        } catch (e) { if (active()) q('insMsg').textContent = e.message || '분석 실패'; }
        finally {
            aightV18InsightBusy = false;
            if (page === 'insight') {
                const btn = q('confirm'); if (btn) { btn.disabled = false; btn.textContent = '인사이트 분석'; }
                if (q('insLang')) q('insLang').disabled = false;
                document.querySelectorAll('[data-v18-ins-platform]').forEach(b => b.disabled = false);
            }
        }
    };
}
function aightV18BindReview() {
    const q = id => document.getElementById(id);
    const change = () => { ++seq; v2Epoch++; v2Busy = false; v2Message = ''; summary = {}; insight = null; render(); updateSummary(); };
    document.querySelectorAll('[data-v2-platform]').forEach(b => b.onclick = () => { platform = b.dataset.v2Platform; change(); });
    if (q('lang')) q('lang').onchange = e => { lang = e.target.value; change(); };
    if (q('v2Period')) q('v2Period').onchange = e => { v2Period = e.target.value; change(); };
    // AIGHT_REVIEW_PERIOD_20261230
    document.querySelectorAll('[data-aight-review-period]').forEach(b => b.onclick = () => {
        if (page !== 'review') return;
        v2Period = b.dataset.aightReviewPeriod;
        v2Start = ''; v2End = '';
        if (v2Period !== '전체') {
            const range = v2Payload();
            v2Start = range.start_date; v2End = range.end_date;
        }
        change();
    });
    if (q('v2Start')) q('v2Start').onchange = e => { if (page === 'review') v2Period = '직접 선택'; v2Start = e.target.value; change(); };
    if (q('v2End')) q('v2End').onchange = e => { if (page === 'review') v2Period = '직접 선택'; v2End = e.target.value; change(); };
    // AIGHT_REVIEW_ANALYZE_BUTTON_20261230
    if (q('v2ReviewAnalyze')) q('v2ReviewAnalyze').onclick = async () => {
        if (page !== 'review' || v2Busy) return;
        let args;
        try { args = v2Payload(); }
        catch (e) { v2Message = e.message; render(); return; }
        if (!args.keys.length) { v2Message = '분석할 리뷰가 없습니다.'; render(); return; }
        const n = ++v2Epoch;
        v2Busy = true; v2Message = ''; summary = {}; render();
        try {
            await updateSummary(true);
            if (n === v2Epoch && page === 'review') {
                v2Message = q('v2Message')?.textContent || '';
            }
        } catch (e) {
            if (n === v2Epoch && page === 'review') v2Message = e.message;
        } finally {
            if (n === v2Epoch && page === 'review') {
                v2Busy = false; render();
            }
        }
    };
    if (q('v2Analyze')) q('v2Analyze').onclick = async () => {
        let args; try { args = v2Payload(); } catch (e) { v2Message = e.message; render(); return; }
        if (!args.keys.length) { v2Message = '분석할 리뷰가 없습니다.'; render(); return; }
        const n = ++v2Epoch; v2Busy = true; insight = null; v2Message = '분석 중…'; render();
        try { const r = await api('/api/insights', args); if (n === v2Epoch && page === 'insight') { insight = r; v2Message = r.mode === 'local' ? '키워드 기반 분석 완료' : 'AI 분석 완료'; } }
        catch (e) { if (n === v2Epoch && page === 'insight') v2Message = e.message; }
        finally { if (n === v2Epoch && page === 'insight') { v2Busy = false; render(); } }
    };
}
function aightV18Date(value) {
    if (!value) return '—';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(d) : String(value);
}
function aightV18Library() {
    const list = aightV20Filtered().slice().sort((a, b) => String(b.updatedAt || b.date || '').localeCompare(String(a.updatedAt || a.date || '')));
    const p = list.find(x => x.id === promptId), editing = p && aightV18Edit?.id === p.id;
    return `<h1>${aightV20ImageLibrary() ? '이미지 프롬프트 보관함' : '프롬프트 보관함'}</h1>${aightStoragePanel(aightV20LibraryItems(), aightV20ImageLibrary() ? aightV20ImageReadError : aightPromptReadError)}<div class="two extra-columns"><section class="panel extra-panel"><h3>저장된 프롬프트</h3><div class="search-wrap extra-search">${icon('search')}<input id="promptSearch" class="field" placeholder="프롬프트 검색" value="${esc(promptSearch)}"></div>${choices('promptFilter', (aightV20ImageLibrary() ? ['전체', '아리', '루', '아리 & 루'] : ['전체', ...channelsExtra]), promptFilter)}<div class="file-actions"><span class="small">${list.length}개</span></div><div class="extra-list">${list.map(x => `<button class="extra-record ${x.id === promptId ? 'chosen' : ''}" data-prompt-id="${esc(x.id)}"><span class="badge-icon">${icon('prompt')}</span><span><b>${esc(x.title)}</b><small>${esc([x.channel, x.country, x.language].filter(Boolean).join(' / '))}</small><small>저장일 ${esc(aightV18Date(x.date))}</small><small>최근 편집일 ${esc(aightV18Date(x.updatedAt))}</small></span></button>`).join('') || '<p class="small">저장된 프롬프트 없음</p>'}</div></section><section class="panel extra-panel"><div class="aight-v18-detail-head"><h3>프롬프트 상세</h3>${p && !editing ? '<div class="aight-v18-detail-actions"><button type="button" id="v18Edit" class="extra-choice">수정</button><button type="button" id="v18Delete" class="danger">삭제</button></div>' : ''}</div>${p ? `<div class="aight-v18-dates"><span>저장일 <b>${esc(aightV18Date(p.date))}</b></span><span>최근 편집일 <b>${esc(aightV18Date(p.updatedAt))}</b></span></div>${editing ? `<div class="aight-v18-edit-form"><label for="v18Title">프롬프트 이름</label><input id="v18Title" class="field" value="${esc(p.title)}"><label for="v18Keywords">핵심 키워드</label><textarea id="v18Keywords" rows="2">${esc(p.keywords || '')}</textarea><label for="v18Text">프롬프트 내용</label><textarea id="v18Text" rows="12">${esc(p.text || '')}</textarea>${p.summaryKo !== undefined ? `<label for="v18Summary">한국어 해석</label><textarea id="v18Summary" rows="5">${esc(p.summaryKo || '')}</textarea>` : ''}<div class="aight-v18-detail-actions"><button type="button" class="extra-choice" id="v18Cancel">취소</button><button type="button" class="primary" id="v18Save">저장</button></div></div>` : `<h3 class="detail-title">${esc(p.title)}</h3><div class="detail-tags">${[p.channel, p.country, p.language, p.purpose].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div><label>핵심 키워드</label><p>${esc(p.keywords || '—')}</p>${aightV20ImageLibrary() ? `<details class="v30-fold"><summary>프롬프트 내용</summary><div class="extra-preview has-content"><p>${esc(p.text)}</p></div></details>` : `<div class="extra-preview has-content"><b>프롬프트 내용</b><p>${esc(p.text)}</p></div>`}${p.summaryKo ? (aightV20ImageLibrary() ? `<details class="v30-fold"><summary>한국어 해석</summary><div class="extra-preview has-content"><p>${esc(p.summaryKo)}</p></div></details>` : `<section class="aight-v11-summary"><h4>한국어 해석</h4><p>${esc(p.summaryKo)}</p></section>`) : ''}<button class="extra-choice extra-bottom" id="copySaved">프롬프트 복사</button>${aightV20ImageLibrary() ? `<section id="v30Images" class="v30-images"></section>` : ''}`}` : '<div class="extra-preview">프롬프트를 선택하세요.</div>'}<div id="extraMsg" class="message" role="status"></div></section></div>`;
}
function aightV18BindLibrary() {
    if (aightV20ImageLibrary()) aightV30Images();
    const q = id => document.getElementById(id), msg = t => { if (q('extraMsg')) q('extraMsg').textContent = t; };
    const on = (id, fn) => { if (q(id)) q(id).onclick = fn; };
    function current() { return aightV20LibraryRead(); }
    document.querySelectorAll('[data-choice="promptFilter"]').forEach(b => b.onclick = () => { promptFilter = b.dataset.value; aightV18Edit = null; render(); });
    if (q('promptSearch')) q('promptSearch').oninput = e => { const pos = e.target.selectionStart; promptSearch = e.target.value; aightV18Edit = null; render(); q('promptSearch')?.focus(); q('promptSearch')?.setSelectionRange(pos, pos); };
    document.querySelectorAll('[data-prompt-id]').forEach(b => b.onclick = () => { promptId = b.dataset.promptId; aightV18Edit = null; render(); });
    on('aightPromptBackup', () => aightExportPrompts(aightV20LibraryItems(), aightV20ImageLibrary() ? 'image_prompts' : 'prompts'));
    on('copySaved', async () => { try { await navigator.clipboard.writeText(aightV20LibraryItems().find(p => p.id === promptId)?.text || ''); msg('복사 완료'); } catch { msg('복사 실패'); } });
    on('v18Edit', () => { const p = aightV20LibraryItems().find(x => x.id === promptId); if (p) { aightV18Edit = { id: p.id, snapshot: JSON.stringify(p) }; render(); } });
    on('v18Cancel', () => { aightV18Edit = null; render(); });
    on('v18Save', () => {
        const title = q('v18Title')?.value.trim(), text = q('v18Text')?.value;
        if (!title || !text?.trim()) { msg('이름과 프롬프트 내용을 입력하세요.'); return; }
        try {
            const arr = current(), i = arr.findIndex(x => x.id === promptId);
            if (i < 0 || JSON.stringify(arr[i]) !== aightV18Edit?.snapshot) throw Error('다른 화면에서 변경된 프롬프트입니다. 다시 선택하세요.');
            const old = arr[i], next = { ...old, title, text, keywords: q('v18Keywords')?.value || '' };
            if (q('v18Summary')) next.summaryKo = q('v18Summary').value;
            if (JSON.stringify(next) === JSON.stringify(old)) { aightV18Edit = null; render(); return; }
            next.updatedAt = new Date().toISOString();
            arr[i] = next; aightV20LibraryWrite(arr); aightV18Edit = null; render(); msg('수정 완료');
        } catch (e) { msg(e.message || '저장 실패'); }
    });
    on('v18Delete', () => {
        const p = aightV20LibraryItems().find(x => x.id === promptId);
        if (!p || !window.confirm('이 프롬프트를 삭제할까요?')) return;
        try {
            const arr = current(), item = arr.find(x => x.id === p.id);
            if (!item || JSON.stringify(item) !== JSON.stringify(p)) throw Error('다른 화면에서 변경된 프롬프트입니다. 다시 선택하세요.');
            aightV20LibraryWrite(arr.filter(x => x.id !== p.id)); promptId = null; aightV18Edit = null; render(); msg('삭제 완료');
        } catch (e) { msg(e.message || '삭제 실패'); }
    });
}
function aightV18Menu() {
    if (page !== 'home') return;
    const roots = document.querySelectorAll('.home-nav-item,.home-nav-item .sub-item');
    roots.forEach(item => {
        item.addEventListener('pointerleave', e => {
            if (e.pointerType !== 'mouse') return;
            [item, ...item.querySelectorAll('.menu-open')].forEach(el => { el.classList.remove('menu-open'); el.querySelector(':scope > [data-toggle]')?.setAttribute('aria-expanded', 'false'); });
            if (item.contains(document.activeElement) && !document.activeElement.matches(':focus-visible')) document.activeElement.blur();
        });
    });
}
function aightV18CalendarEvent(e, detail = false) {
    if (detail) return aightV17CalendarEvent(e, true);
    const c = aightCalColor(e.country); if (!c) return '';
    const native = String(e.name || ''), english = String(e.english || '').trim();
    const title = native + (english ? ' - ' + english : '');
    const work = e.kind === 'workday', sub = e.kind === 'substitute', type = work ? '근무' : sub ? '대체' : '';
    const compact = aightV9HolidayShort(native) || native;
    return `<span class="aight-v18-cal-chip ${work ? 'work' : sub ? 'substitute' : ''}" style="--holiday-bg:${c[3]};--holiday-ink:${c[4]}" title="${esc(c[1] + ' ' + title + (type ? ' · ' + type : ''))}"><span class="aight-v18-cal-flag">${c[2]}</span><span class="aight-v18-cal-name">${esc(compact)}</span>${type ? `<span class="aight-v18-cal-type">${type}</span>` : ''}</span>`;
}

var aightV19Names = ['Google Maps', 'Tripadvisor', 'Trip.com'];
var aightV19Jobs = { review: { state: 'idle', message: '', platforms: {} }, rm: { state: 'idle', message: '', rows: [] } };
var aightV19Busy = '', aightV19Credit = null;
// UI-only hook. A future server-side integration must supply real results.
async function aightV19Transport(kind, params) {
    if (!aightV6Token) throw Error('API 관리에서 개인 API 키를 먼저 연결하세요.');
    const identity = await aightV6Request('users');
    if (aightV6TokenOwner !== aightV8OwnerId(identity)) { aightV6ClearConnection(); throw Error('사용자가 변경되었습니다. API를 다시 연결하세요.'); }
    return api('/api/apify/' + kind, params);
}
function aightV19Status(kind) {
    const job = aightV19Jobs[kind];
    return ({ idle: '대기', running: '수집 중', complete: '완료', error: '오류' })[job.state];
}
function aightV19Meta(kind) {
    const job = aightV19Jobs[kind], busy = aightV19Busy;
    return `<div class="aight-v17-meta aight-v19-meta"><div><span>SerpApi 잔여 횟수</span><strong>${aightV6CreditLabel()}</strong></div><div><span>수집 진행 상태</span><strong>${busy && busy !== kind ? '다른 수집 진행 중' : aightV19Status(kind)}</strong></div></div><div class="aight-v19-message ${job.state}" role="status" aria-live="polite" ${job.message ? '' : 'hidden'}>${esc(job.message)}</div>`;
}
function aightV19ReviewCollect() { return aightV6ReviewCards(); }
// AIGHT_RM_SAVE_20261230
const AIGHT_RM_SAVE_KEY = 'aight-rm-saved-results-v1';
let aightRMSnapshot = null, aightRMArchiveOpen = false, aightRMArchiveMessage = '';
function aightRMDateValid(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
}
function aightRMArchiveRead() {
    const raw = localStorage.getItem(AIGHT_RM_SAVE_KEY);
    const items = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(items) || items.some(x => !x || typeof x.id !== 'string' ||
        !aightRMDateValid(x.start) || !aightRMDateValid(x.end) || x.end <= x.start ||
        typeof x.collectedAt !== 'string' || !Number.isFinite(Date.parse(x.collectedAt)) ||
        !Array.isArray(x.rows) || x.rows.some(r => !r || typeof r !== 'object' || Array.isArray(r)))) {
        throw Error('저장된 요금 데이터를 읽을 수 없습니다.');
    }
    return items;
}
function aightRMArchiveWrite(items) {
    localStorage.setItem(AIGHT_RM_SAVE_KEY, JSON.stringify(items));
}
function aightRMArchiveRows(rows) {
    // 비교 표시에 필요한 공개 요금 정보만 저장한다. API 인증정보는 저장하지 않는다.
    const fields = ['호텔명', '1박요금', '객실명', '출처', '예약플랫폼', '데이터구분'];
    return rows.filter(r => r && typeof r === 'object').map(r => {
        const out = {};
        for (const key of fields) {
            if (typeof r[key] === 'string' || (typeof r[key] === 'number' && Number.isFinite(r[key]))) out[key] = r[key];
        }
        return out;
    });
}
function aightRMArchiveDate(value) {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(d) : '—';
}
function aightRMClearSnapshot() {
    aightRMSnapshot = null; aightRMArchiveMessage = '';
}
function aightRMCapture(params) {
    aightRMSnapshot = {
        id: (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
        start: params.start, end: params.end, collectedAt: new Date().toISOString()
    };
    aightRMArchiveMessage = '';
}
function aightRMCanSave() {
    return !!aightRMSnapshot && !aightV19Busy && aightV19Jobs.rm.state === 'complete' &&
        aightV9Lowest(aightV19Jobs.rm.rows).some(x => x.price !== null);
}
// AIGHT_RM_ARCHIVE_TABS_20261230
let aightRMArchiveSelected = null;
function aightRMTabUI() {
    return `<div class="aight-rm-tabs-v3 aight-rm-primary-tabs" aria-label="요금 비교 메뉴"><button type="button" class="${aightRMArchiveOpen || hmOpen ? '' : 'active'}" data-aight-rm-view="compare" aria-current="${aightRMArchiveOpen ? 'false' : 'page'}">${icon('rm')} 요금 비교</button><button type="button" class="${hmOpen?'active':''}" data-aight-rm-view="hotels">호텔 관리</button><button type="button" class="${aightRMArchiveOpen ? 'active' : ''}" data-aight-rm-view="archive" aria-current="${aightRMArchiveOpen ? 'page' : 'false'}">${icon('table')} 보관함</button></div>`;
}
function aightRMArchiveUI() {
    let items = [], readError = '';
    try { items = aightRMArchiveRead(); } catch (e) { readError = '저장된 요금을 읽을 수 없습니다. 기존 저장 데이터는 변경하지 않았습니다.'; }
    const saved = !!aightRMSnapshot && items.some(x => x.id === aightRMSnapshot.id);
    const time = aightRMSnapshot ? `<small class="aight-rm-snapshot-time">수집 시각 ${esc(aightRMArchiveDate(aightRMSnapshot.collectedAt))}</small>` : '';
    const controls = `<div class="aight-rm-save-actions">${time}<button type="button" class="primary" id="aightRMSave" ${!aightRMCanSave() || saved || readError ? 'disabled' : ''}>${saved ? '저장됨' : '저장'}</button></div>`;
    const selected = items.find(x => x.id === aightRMArchiveSelected);
    const history = `<section id="aightRMArchive" class="panel aight-rm-archive"><div class="aight-rm-archive-head"><h3>저장된 요금 비교</h3><span class="small">${items.length.toLocaleString('ko-KR')}건</span></div>${readError ? `<p class="message">${esc(readError)}</p>` : items.length ? `<div class="aight-rm-archive-list">${items.map(x => {
        const active = selected?.id === x.id;
        return `<div class="aight-rm-archive-row ${active ? 'selected' : ''}"><div class="aight-rm-archive-info"><strong>${esc(x.start)} ~ ${esc(x.end)}</strong><small>수집 시각 ${esc(aightRMArchiveDate(x.collectedAt))}</small></div><div class="aight-rm-archive-actions"><button type="button" class="extra-choice ${active ? 'chosen' : ''}" data-aight-rm-open="${esc(x.id)}" aria-pressed="${active}">${active ? '열람 중' : '불러오기'}</button><button type="button" class="danger" data-aight-rm-delete="${esc(x.id)}">삭제</button></div></div>`;
    }).join('')}</div>` : '<p class="small">저장된 요금 비교가 없습니다.</p>'}</section>`;
    const detail = selected ? `<div class="section-head aight-rm-archive-detail-head"><h2>호텔별 최저가</h2><small class="aight-rm-snapshot-time">${esc(selected.start)} ~ ${esc(selected.end)}</small></div><div id="rmResults" aria-label="저장된 호텔별 최저가">${aightV17RMResults(selected.rows, true)}</div>` : '';
    const status = `<p id="aightRMArchiveMessage" class="message aight-rm-archive-message" role="status" ${aightRMArchiveMessage ? '' : 'hidden'}>${esc(aightRMArchiveMessage)}</p>`;
    return { controls, history, detail, status };
}
function aightRMBindArchive() {
    const q = id => document.getElementById(id);
    const showMessage = text => {
        aightRMArchiveMessage = text;
        const el = q('aightRMArchiveMessage');
        if (el) { el.textContent = text; el.hidden = false; }
    };
    document.querySelectorAll('[data-aight-rm-view]').forEach(button => button.onclick = () => {
        hmOpen = button.dataset.aightRmView === 'hotels'; aightRMArchiveOpen = button.dataset.aightRmView === 'archive'; if(hmOpen)hmLoad();
        aightRMArchiveMessage = ''; render();
    });
    if (q('aightRMSave')) q('aightRMSave').onclick = () => {
        if (!aightRMCanSave()) return;
        try {
            const items = aightRMArchiveRead();
            if (items.some(x => x.id === aightRMSnapshot.id)) { showMessage('이미 저장된 조회 결과입니다.'); return; }
            const snapshot = { ...aightRMSnapshot, rows: aightRMArchiveRows(aightV19Jobs.rm.rows) };
            aightRMArchiveWrite([snapshot, ...items]);
            aightRMArchiveMessage = '요금 비교 결과 저장 완료'; render();
        } catch (e) { showMessage('저장할 수 없습니다. 브라우저 저장 공간 또는 기존 저장 데이터를 확인하세요.'); }
    };
    document.querySelectorAll('[data-aight-rm-open]').forEach(button => button.onclick = () => {
        try {
            const item = aightRMArchiveRead().find(x => x.id === button.dataset.aightRmOpen);
            if (!item) throw Error('저장된 요금 비교가 없습니다.');
            // 보관함에서만 결과를 표시한다. 실시간 조회 조건과 결과는 변경하지 않는다.
            aightRMArchiveSelected = item.id;
            aightRMArchiveMessage = '저장된 결과를 불러왔습니다.';
            render();
        } catch (e) { showMessage('저장된 결과를 불러올 수 없습니다.'); }
    });
    document.querySelectorAll('[data-aight-rm-delete]').forEach(button => button.onclick = () => {
        if (!window.confirm('저장된 요금 비교를 삭제할까요?')) return;
        try {
            const items = aightRMArchiveRead();
            aightRMArchiveWrite(items.filter(x => x.id !== button.dataset.aightRmDelete));
            if (aightRMArchiveSelected === button.dataset.aightRmDelete) aightRMArchiveSelected = null;
            aightRMArchiveMessage = '보관함에서 삭제 완료'; render();
        } catch (e) { showMessage('삭제할 수 없습니다. 기존 저장 데이터는 유지됩니다.'); }
    });
}
function aightV19RMPage() {
    const archive = aightRMArchiveUI(), tabs = aightRMTabUI();
    if (hmOpen) return `<h1>호텔 요금 비교</h1>${tabs}${hmUI()}`;
    if (aightRMArchiveOpen) return `<h1>호텔 요금 비교</h1>${tabs}${archive.status}${archive.history}${archive.detail}`;
    return `<h1>호텔 요금 비교</h1>${tabs}<section class="panel aight-v17-collect aight-rm-live-collect"><div class="aight-v17-heading"><h3>객실 요금 조회</h3></div><div class="aight-v17-rm-dates"><label for="aightRMStart">체크인<input class="field" type="date" id="aightRMStart" value="${esc(aightV17Stay.start)}" ${aightV19Busy ? 'disabled' : ''}></label><label for="aightRMEnd">체크아웃<input class="field" type="date" id="aightRMEnd" value="${esc(aightV17Stay.end)}" ${aightV19Busy ? 'disabled' : ''}></label><button type="button" class="primary aight-v17-pending" id="aightRMCompare" ${aightV19Busy ? 'disabled' : ''}>${aightV19Busy === 'rm' ? '수집 중…' : '요금 비교'}</button></div>${aightV19Meta('rm')}</section><div class="section-head"><h2>호텔별 최저가</h2>${archive.controls}</div>${archive.status}<div id="rmResults">${aightV17RMResults(aightV19Jobs.rm.rows, aightV19Jobs.rm.state === 'complete')}</div>`;
}
function aightV19Refresh() { if (['review-collect', 'rm', 'api-admin'].includes(page)) render(); }
async function aightV19Run(kind, params = {}) {
    if (aightV19Busy) return;
    const j = aightV19Jobs[kind];
    if (kind === 'rm' && (!params.start || !params.end || params.start < aightCalToday() || params.end <= params.start)) {
        j.state = 'error'; j.message = '체크인 및 체크아웃 날짜를 확인하세요.'; j.rows = []; aightRMClearSnapshot(); aightV19Refresh(); return;
    }
    aightV19Busy = kind; j.state = 'running'; j.message = '수집 중…'; if (kind === 'rm') { j.rows = []; aightRMClearSnapshot(); }
    aightV19Refresh();
    try {
        const r = await aightV19Transport(kind, params);
        if (!r || r.ok !== true || (kind === 'rm' && !Array.isArray(r.rows)) || (kind === 'review' && (!r.platforms || typeof r.platforms !== 'object'))) throw Error('수집 결과 확인 불가');
        if (Number.isFinite(r.credit) && r.credit >= 0) aightV19Credit = r.credit;
        if (kind === 'review') { await refresh(); j.platforms = r.platforms; keys = Array.isArray(r.keys) ? r.keys.filter(k => typeof k === 'string' && k) : []; summary = {}; insight = null; ++seq; if (['review', 'insight'].includes(page)) updateSummary(); } else { j.rows = r.rows; if (kind === 'rm') aightRMCapture(params); }
        j.state = 'complete'; j.message = aightV6SafeMessage(r.message || '수집 완료');
    } catch (e) { j.state = 'error'; j.message = aightV6SafeMessage(e); }
    finally { aightV19Busy = ''; aightV19Refresh(); if (kind === 'review') aightV6LoadStats(); aightV6RefreshCredit().then(aightV19Refresh); }
}
function aightV19BindReview() {
    aightV18BindReview();
    const b = document.getElementById('aightCollectReviews');
    if (b) b.onclick = () => aightV19Run('review');
}
function aightV19BindRM() {
    hmBind(); if(hmItems===null && !hmOpen){hmItems=[];hmLoad();}
    aightRMBindArchive();
    const start = document.getElementById('aightRMStart'), end = document.getElementById('aightRMEnd'), btn = document.getElementById('aightRMCompare');
    if (!start || !end || !btn) return;
    const today = aightCalToday(); start.min = today; end.min = today;
    function sync(change = false) {
        const before = aightV17Stay.start + '|' + aightV17Stay.end;
        if (start.value) {
            const d = new Date(start.value + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1);
            end.min = d.toISOString().slice(0, 10);
            if (end.value && end.value < end.min) end.value = '';
        } else end.min = today;
        aightV17Stay.start = start.value; aightV17Stay.end = end.value;
        if (change && before !== start.value + '|' + end.value && !aightV19Busy) {
            Object.assign(aightV19Jobs.rm, { state: 'idle', message: '', rows: [] }); aightRMClearSnapshot(); aightV19Refresh();
        }
    }
    start.onchange = () => sync(true); end.onchange = () => sync(true); sync();
    btn.onclick = () => { sync(); return aightV19Run('rm', { ...aightV17Stay }); };
}






let aightV11Password = '';
let aightV6Token = '', aightV6TokenOwner = null, aightV6TokenOwnerName = '', aightV6Connecting = false;
let aightV8Direct = null, aightV8DraftName = '', aightV8IdentityEpoch = 0, aightV8UserRequest = 0;
let aightV6Meta = { total: null, platforms: {} }, aightV6StatsSeq = 0, aightV6StatsError = '';
let aightV6Users = [], aightV6Me = null, aightV6History = [], aightV6ApiMessage = '', aightV6HistoryError = '', aightV6UserSearch = '';
let aightV6Dialog = null, aightV6RevealTimer = null, aightV6PrivateRequest = false;
const aightV6ManagementPages = ['api-admin', 'api-vault', 'api-history'];
const aightV6Base = '/api/aight/v6/';
const aightV6Q = id => document.getElementById(id);

function aightV6SafeMessage(error) {
    let msg = String(error?.message || error || '오류가 발생했습니다.');
    if (aightV6Token) msg = msg.split(aightV6Token).join('[API 키 숨김]');
    return msg.replace(/([?&](?:api_key|token)=)[^\s&"']+/gi, '$1[숨김]').slice(0, 400);
}
async function aightV6Request(path, data) {
    const response = await fetch(aightV6Base + path, {
        method: data === undefined ? 'GET' : 'POST', credentials: 'same-origin',
        cache: 'no-store', ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    });
    let j; try { j = await response.json(); } catch { throw Error('API 관리 서버 연결을 확인하세요.'); }
    if (!response.ok) throw Error(typeof j.detail === 'string' ? j.detail : '요청을 완료하지 못했습니다.');
    return j;
}
function aightV6CreditLabel() { return Number.isFinite(aightV19Credit) && aightV19Credit >= 0 ? aightV19Credit.toLocaleString('ko-KR') + '회' : '—'; }
function aightV6Date(v) { return v ? aightV18Date(v) : '—'; }
function aightV6Num(v) { return Number.isInteger(v) && v >= 0 ? v.toLocaleString('ko-KR') + '개' : '—'; }
function aightV6ReviewCollectPage() { return `<h1>리뷰 분석</h1>${v4ReviewTabs()}${aightV19ReviewCollect()}`; }
function aightV6ReviewCards() {
    // AIGHT_INNER_DESIGN_20261230
    const job = aightV19Jobs.review;
    return `<section class="panel white aight-v6-collection" data-collect-state="${esc(job.state)}"><div class="aight-v17-heading"><h3>리뷰 자동 수집</h3>
      <button class="primary" type="button" id="aightCollectReviews" ${aightV19Busy || aightV6Connecting ? 'disabled' : ''}>${aightV19Busy === 'review' ? '수집 중…' : '전체 리뷰 수집'}</button></div>
      <div class="aight-v6-grid">${['Google Maps', 'Tripadvisor', 'Trip.com'].map(name => {
        const stored = aightV6Meta.platforms[name] || {}, run = job.platforms[name] || {};
        const p = { ...stored, ...run };
        const status = job.state === 'running' ? '수집 중' : p.status || '대기';
        return `<article class="aight-v6-review-card"><div class="aight-v6-card-head"><h3>${esc(name)}</h3><span class="aight-v6-status" data-collect-status="${esc(status)}">${esc(status)}</span></div>
          <div class="aight-v6-review-period"><span>수집 리뷰 기간</span><b>${esc(aightV6Date(stored.firstDate))} ~ ${esc(aightV6Date(stored.lastDate))}</b></div>
          <div class="aight-v6-review-metrics"><div><span>누적 리뷰</span><strong>${aightV6Num(stored.count)}</strong></div><div><span>신규 리뷰</span><strong>${aightV6Num(p.newCount)}</strong></div></div>
          <div class="aight-v6-last">마지막 수집일 <b>${esc(aightV6Date(p.lastCollectedAt))}</b></div>
        </article>`;
    }).join('')}</div>
      <div class="aight-v17-meta aight-v6-meta"><div><span>전체 저장 리뷰</span><strong>${aightV6Num(aightV6Meta.total)}</strong></div><div><span>SerpApi 잔여 횟수</span><strong>${aightV6CreditLabel()}</strong></div><div><span>수집 진행 상태</span><strong>${aightV19Busy && aightV19Busy !== 'review' ? '다른 수집 진행 중' : aightV19Status('review')}</strong></div></div>
      <p class="message" role="status">${esc(job.message || aightV6StatsError)}</p></section>`;
}
async function aightV6LoadStats() {
    const n = ++aightV6StatsSeq;
    try {
        const result = await aightV6Request('reviews');
        if (n !== aightV6StatsSeq) return;
        aightV6Meta = result; aightV6StatsError = '';
        if (Array.isArray(result.keys)) keys = result.keys;
        if (page === 'review-collect') render();
        if (['review', 'insight'].includes(page) && v2Start && v2End) updateSummary();
    } catch (e) {
        if (n !== aightV6StatsSeq) return;
        aightV6StatsError = aightV6SafeMessage(e);
        if (page === 'review-collect') render();
    }
}

function aightV7UserIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/><circle cx="12" cy="12" r="10"/></svg>'; }
function aightV8EyeIcon(shown) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (shown ? '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>' : '<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3 3.9M6 6.7A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5-1.3M10 10a3 3 0 0 0 4 4"/>') + '</svg>';
}
function aightV8EyeToggle(input, button) {
    const shown = input.type === 'password'; input.type = shown ? 'text' : 'password';
    button.innerHTML = aightV8EyeIcon(shown);
    button.setAttribute('aria-label', shown ? 'API 키 숨기기' : 'API 키 표시');
    button.setAttribute('aria-pressed', String(shown));
    button.title = shown ? 'API 키 숨기기' : 'API 키 표시';
}
function aightV8OwnerId(response) { return response.me?.id || response.user?.id || response.direct?.id || null; }
function aightV8AcceptConnection(result, value) {
    if (!Number.isFinite(result.credit) || result.credit < 0 || !aightV8OwnerId(result) || typeof value !== 'string' || !value) throw Error('API 연결 응답을 확인하세요.');
    aightV8IdentityEpoch++; aightV6Me = result.user || null; aightV8Direct = result.direct || null;
    aightV6Token = value; aightV6TokenOwner = aightV8OwnerId(result);
    aightV6TokenOwnerName = aightV6Me?.name || aightV8Direct?.name || '';
    aightV8DraftName = aightV6TokenOwnerName;
    aightV19Credit = result.credit; aightV6ApiMessage = ''; aightV7UpdateProfile();
}
function aightV7ProfileContent() {
    const connected = Boolean(aightV6Token), name = connected ? (aightV6TokenOwnerName ? aightV6TokenOwnerName + '님' : '직접 연결') : 'API 미연결';
    return `<span class="aight-v7-profile-icon">${aightV7UserIcon()}</span><div class="aight-v7-profile-text"><b>${esc(name)}</b><small><i class="aight-v7-dot ${connected ? 'on' : ''}"></i>${connected ? (aightV8Direct ? 'SerpApi 직접 연결' : 'SerpApi 사용 중') : '미연결'}</small></div><span class="aight-v7-profile-state">${connected ? '연결' : '대기'}</span>`;
}
function aightV7Profile() { return `<div id="aightV7Profile" class="aight-v7-profile" aria-live="polite">${aightV7ProfileContent()}</div>`; }
function aightV7UpdateProfile() { const el = aightV6Q('aightV7Profile'); if (el) el.innerHTML = aightV7ProfileContent(); }
function aightV6ApiTabs() {
    return `<div class="aight-v6-api-tabs aight-v7-tabs">${[['api-admin', 'API 연결'], ['api-vault', 'API 키 보관함'], ['api-history', '접속 기록 보관함']].map(([k, t]) => `<button class="extra-choice ${page === k ? 'chosen' : ''}" type="button" data-go="${k}" aria-current="${page === k ? 'page' : 'false'}">${t}</button>`).join('')}</div>`;
}
function aightV6SessionHead() { return ''; }
function aightV6ApiPage() {
    const body = page === 'api-vault' ? aightV6VaultPage() : page === 'api-history' ? aightV6HistoryPage() : aightV6ConnectionPage();
    return `<h1>API 관리</h1>${aightV6ApiTabs()}${body}<p class="message aight-v6-api-message" id="aightV6ApiMessage" role="status">${esc(aightV6ApiMessage)}</p>`;
}
function aightV6ConnectionPage() {
    const busy = Boolean(aightV19Busy || aightV6Connecting || aightV6PrivateRequest);
    const mayDisconnect = Boolean(aightV6Token || aightV6Me || aightV8Direct);
    return `<section class="panel white aight-v6-connection aight-v7-connect"><div class="aight-v6-card-head"><h3>SerpApi</h3></div>
    <form id="aightV6ConnectForm" class="aight-v9-connect-form" autocomplete="off">
    <div class="aight-v9-field-group"><label for="aightV8Name">사용자 이름</label><input id="aightV8Name" class="field" value="${esc(aightV8DraftName || aightV6Me?.name || aightV8Direct?.name || '')}" placeholder="이름 입력" autocomplete="off" maxlength="40" required ${busy ? 'disabled' : ''}></div>
    <div class="aight-v9-field-group"><label for="aightV6Key">API 키</label><div class="aight-v9-key-field"><input id="aightV6Key" type="password" class="field" placeholder="API 키 입력" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="1024" required ${busy ? 'disabled' : ''}><button type="button" class="aight-v9-eye" id="aightV6ToggleInput" aria-label="API 키 표시" aria-pressed="false" title="API 키 표시" ${busy ? 'disabled' : ''}>${aightV8EyeIcon(false)}</button></div></div>
    <button type="submit" class="primary aight-v9-connection-button" ${busy ? 'disabled' : ''}>${aightV6Connecting ? '연결 중…' : '연결'}</button><button type="button" data-v6-action="disconnect" class="extra-choice aight-v9-connection-button" ${!mayDisconnect || busy ? 'disabled' : ''}>연결 해제</button></form>
    <div class="two aight-v6-meta aight-v7-connect-meta"><div class="metric"><p class="small">잔여 검색 횟수</p><strong>${aightV6CreditLabel()}</strong></div><div class="metric"><p class="small">연결 상태</p><strong>${aightV6Token ? '연결됨' : '미연결'}</strong></div></div></section>`;
}
function aightV6VaultPage() {
    const current = aightV6Me;
    return `<div class="aight-v6-vault-head"><h3>사용자별 API 키</h3><div class="aight-v7-inline-actions"><button class="primary" data-v6-action="register" type="button">사용자 추가</button></div></div>
      <div class="aight-v7-vault-row">${aightV6Users.map(u => {
        const own = current?.id === u.id, connected = Boolean(aightV6Token && aightV6TokenOwner === u.id), busy = Boolean(aightV19Busy || aightV6Connecting || aightV6PrivateRequest);
        return `<article class="aight-v6-vault-card aight-v7-vault-card">
       <button class="aight-v6-user-name" data-v6-action="unlock" data-v6-user="${esc(u.id)}" type="button"><span class="aight-v6-user-icon">${aightV7UserIcon()}</span><b>${esc(u.name)}</b><span class="aight-v6-user-lock">${connected ? '연결됨' : own ? '본인' : u.hasKey ? '미연결' : '미등록'}</span></button>
       <div class="aight-v6-mask">${u.hasKey ? '••••••••••••' : '저장된 API 키 없음'}</div>
       <div class="aight-v7-vault-actions"><button class="extra-choice aight-v6-unlock aight-v8-card-connect" type="button" data-v6-action="connect-saved" data-v6-user="${esc(u.id)}" ${!u.hasKey || connected || busy ? 'disabled' : ''}>${connected ? '연결됨' : u.hasKey ? '연결' : '키 미등록'}</button><button class="extra-choice" type="button" data-v6-action="edit" data-v6-user="${esc(u.id)}" ${busy ? 'disabled' : ''}>수정</button><button class="extra-choice aight-v6-danger" type="button" data-v6-action="delete" data-v6-user="${esc(u.id)}" ${busy ? 'disabled' : ''}>삭제</button></div>
      </article>`;
    }).join('') || '<div class="panel white aight-v6-empty">등록된 사용자가 없습니다.</div>'}</div>`;
}
function aightV6HistoryPage() {
    const search = aightV6UserSearch.toLowerCase();
    return `<section class="panel white aight-v7-history"><div class="aight-v6-vault-head"><h3>접속 기록</h3></div><div class="aight-v7-history-filter"><button type="button" id="aightV11Key" aria-label="기록 삭제 잠금" title="기록 삭제 잠금"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-5-5 3-3m-1 5 3-3"/></svg></button>${aightV11Password ? `<button id="aightV11Selected">선택 삭제</button><button id="aightV11All">전체 삭제</button>` : ``}<input class="field" id="aightV6UserSearch" type="search" placeholder="사용자 이름 검색" value="${esc(aightV6UserSearch)}"></div>
    <div class="aight-v6-history-scroll"><table class="aight-v6-history"><thead><tr>${aightV11Password ? `<th>선택</th>` : ``}<th>접속 일시</th><th>사용자</th><th>운영체제</th><th>브라우저</th><th>활동</th><th>상태</th><th>수집 건수</th></tr></thead><tbody id="aightV6HistoryBody">${aightV6HistoryRows(search)}</tbody></table></div>
    ${aightV6HistoryError ? `<p class="small">${esc(aightV6HistoryError)}</p>` : ''}</section>`;
}
function aightV7Time(date) { const d = new Date(date); return Number.isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d); }
function aightV6HistoryRows(search = '') {
    return aightV6History.filter(r => !search || String(r.name).toLowerCase().includes(search)).map(r => `<tr>${aightV11Password ? `<td><input type="checkbox" class="aightV11Check" value="${Number(r.id)}"></td>` : ``}<td>${esc(aightV7Time(r.at))}</td><td>${esc(r.name)}</td><td>${esc(r.os || '—')}</td><td>${esc(r.browser || '—')}</td><td>${esc(r.action)}</td><td>${esc(r.outcome)}</td><td>${aightV6Num(r.count)}</td></tr>`).join('') || '<tr><td colspan="8">접속 기록 없음</td></tr>';
}
async function aightV6LoadUsers() {
    const epoch = aightV8IdentityEpoch, request = ++aightV8UserRequest;
    try {
        const r = await aightV6Request('users');
        if (epoch !== aightV8IdentityEpoch || request !== aightV8UserRequest) return;
        aightV6Users = Array.isArray(r.users) ? r.users : [];
        if (aightV6Token && aightV6TokenOwner !== aightV8OwnerId(r)) aightV6ClearConnection();
        aightV6Me = r.me || null; aightV8Direct = r.direct || null;
        if (aightV6Token && aightV6TokenOwner === aightV8OwnerId(r)) { aightV6TokenOwnerName = aightV6Me?.name || aightV8Direct?.name || ''; aightV8DraftName = aightV6TokenOwnerName; }
        aightV7UpdateProfile();
        if (page === 'api-history') {
            try { const h = await aightV6Request('history'); aightV6History = h.rows || []; aightV6HistoryError = ''; }
            catch (e) { aightV6History = []; aightV6HistoryError = aightV6SafeMessage(e); }
        }
    } catch (e) { aightV6ApiMessage = aightV6SafeMessage(e); }
    if (aightV6ManagementPages.includes(page) && !aightV6Dialog && !aightV6Connecting && !(page === 'api-admin' && (aightV6Q('aightV6Key')?.value || document.activeElement === aightV6Q('aightV8Name')))) render();
}
function aightV6ClearConnection() { aightV8IdentityEpoch++; aightV6Token = ''; aightV6TokenOwner = null; aightV6TokenOwnerName = ''; aightV19Credit = null; aightV7UpdateProfile(); }
function aightV6ApplyIdentity(user) {
    if (aightV6Token && aightV6TokenOwner !== (user?.id || null)) aightV6ClearConnection();
    aightV8IdentityEpoch++; aightV6Me = user || null; aightV8DraftName = user?.name || ''; aightV8Direct = null;
    if (aightV6Token && aightV6TokenOwner === user?.id) aightV6TokenOwnerName = user.name;
    aightV7UpdateProfile();
}
function aightV6CloseDialog() {
    clearTimeout(aightV6RevealTimer);
    if (!aightV6Dialog) return;
    const dlg = aightV6Dialog; aightV6Dialog = null;
    dlg.querySelectorAll('input').forEach(i => i.value = '');
    if (dlg.open) dlg.close(); dlg.remove();
}
function aightV6CanChange() {
    if (aightV19Busy || aightV6Connecting || aightV6PrivateRequest) { aightV6ApiMessage = '수집 또는 인증이 끝난 후 실행하세요.'; render(); return false; }
    return true;
}
function aightV6DialogOpen(action, id) {
    if (!aightV6CanChange()) return;
    aightV6CloseDialog();
    const user = aightV6Users.find(u => u.id === id);
    if (action !== 'register' && !user) return;
    const dlg = document.createElement('dialog'); dlg.className = 'aight-v6-dialog';
    aightV6Dialog = dlg;
    const isNew = action === 'register', isEdit = action === 'edit', isDelete = action === 'delete', isConnect = action === 'connect-saved';
    if (isConnect && !user.hasKey) { aightV6CloseDialog(); return; }
    const label = isConnect ? 'API 연결' : isNew ? '사용자 추가' : isEdit ? '사용자 수정' : isDelete ? '사용자 삭제' : user.hasKey ? '잠금 해제' : '로그인';
    dlg.innerHTML = `<div class="aight-v6-card-head"><h3>${esc(label)}</h3><button type="button" class="extra-choice" data-cancel>닫기</button></div>
      <form autocomplete="off">
      ${isNew || isEdit ? `<label>사용자 이름<input class="field" name="userName" value="${isEdit ? esc(user.name) : ''}" maxlength="40" required autocomplete="off"></label>` : `<p class="aight-v6-dialog-name">${esc(user.name)}</p>`}
      <label>비밀번호<input class="field" type="password" name="password" autocomplete="${isNew ? 'new-password' : 'current-password'}" ${isNew ? 'inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" placeholder="숫자 4자리"' : 'maxlength="128"'} required></label>
      ${isNew ? '<label>비밀번호 확인<input class="field" type="password" name="confirmPassword" inputmode="numeric" pattern="[0-9]{4}" autocomplete="new-password" required maxlength="4"></label>' : ''}
      ${isNew || isEdit ? `<label>${isNew ? '저장할 API 키 (선택)' : '새 API 키 (변경할 경우)'}<input class="field" type="password" name="key" maxlength="1024" autocomplete="off" spellcheck="false"></label><p class="small">입력한 키는 비밀번호로 암호화하여 보관합니다.</p>` : ''}
      ${isEdit ? '<label>새 비밀번호 (숫자 4자리)<input class="field" type="password" name="newPassword" autocomplete="new-password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4"></label><label>새 비밀번호 확인<input class="field" type="password" name="confirmPassword" autocomplete="new-password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4"></label>' : ''}
      ${isDelete ? '<p class="small">사용자 카드와 저장된 API 키를 삭제합니다. 접속 기록은 유지됩니다.</p>' : ''}
      <p class="message" data-msg role="status"></p><button class="primary ${isDelete ? 'aight-v6-delete-confirm' : ''}" type="submit">${esc(label)}</button></form>`;
    document.body.append(dlg); dlg.showModal();
    const form = dlg.querySelector('form'), msg = () => dlg.querySelector('[data-msg]');
    dlg.querySelector('[data-cancel]').onclick = () => { if (!aightV6PrivateRequest) aightV6CloseDialog(); };
    dlg.addEventListener('cancel', e => { e.preventDefault(); if (!aightV6PrivateRequest) aightV6CloseDialog(); });
    dlg.addEventListener('close', () => { if (aightV6Dialog === dlg) aightV6CloseDialog(); });
    form.onsubmit = async e => {
        e.preventDefault(); if (aightV6PrivateRequest || aightV19Busy) return;
        const input = new FormData(form); const pw = String(input.get('password') || '');
        const key = String(input.get('key') || '');
        const newPassword = String(input.get('newPassword') || '');
        if ((isNew && pw !== input.get('confirmPassword')) || ((isEdit) && newPassword !== String(input.get('confirmPassword') || ''))) { msg().textContent = '비밀번호 확인이 일치하지 않습니다.'; return; }
        if ((isNew && !/^[0-9]{4}$/.test(pw)) || ((isEdit) && newPassword && !/^[0-9]{4}$/.test(newPassword))) { msg().textContent = '새 비밀번호는 숫자 4자리로 입력하세요.'; return; }
        const name = String(input.get('userName') || '').trim();
        if (isEdit && !name) { msg().textContent = '사용자 이름을 입력하세요.'; return; }
        if (isEdit && name === user.name && !key.trim() && !newPassword) { msg().textContent = '변경할 내용을 입력하세요.'; return; }
        aightV6PrivateRequest = true; form.querySelector('button[type=submit]').disabled = true;
        try {
            const data = isNew ? { name: String(input.get('userName') || ''), password: pw, key } : { id: user.id, password: pw, ...(isEdit ? { name, key: key.trim(), newPassword } : action === 'unlock' ? { reveal: Boolean(user.hasKey) } : {}) };
            if (isEdit || isDelete) {
                // Re-authenticate as the selected owner. The server still checks
                // both the password and the owner session on edit/delete.
                const auth = await aightV6Request('unlock', { id: user.id, password: pw, reveal: false });
                if (auth.user?.id !== user.id) throw Error('사용자 인증을 확인하세요.');
                aightV6ApplyIdentity(auth.user);
            }
            const r = await aightV6Request(action, data);
            if (isConnect) { try { aightV8AcceptConnection(r, r.key); } finally { r.key = ''; } } else aightV6ApplyIdentity(r.user);
            if ((isDelete || (isEdit && r.credentialsChanged)) && aightV6TokenOwner === user?.id) aightV6ClearConnection();
            dlg.querySelectorAll('input').forEach(i => i.value = '');
            if (action === 'unlock' && user.hasKey) {
                dlg.innerHTML = `<div class="aight-v6-card-head"><h3>${esc(r.user.name)}님의 API 키</h3><button class="extra-choice" data-lock type="button">다시 잠금</button></div>
                 <label>저장된 API 키</label><div class="aight-v6-secret-row"><input class="field" type="password" readonly autocomplete="off" data-reveal placeholder="등록된 API 키 없음"><button class="extra-choice aight-v8-eye" type="button" data-visibility aria-label="API 키 표시" aria-pressed="false" title="API 키 표시">${aightV8EyeIcon(false)}</button></div>
                 <div class="aight-v6-actions"><button class="primary" type="button" data-copy>복사</button><button class="extra-choice" type="button" data-lock2>닫기</button></div><p class="message" role="status" data-msg></p>`;
                const revealed = dlg.querySelector('[data-reveal]'); revealed.value = r.key || ''; r.key = '';
                dlg.querySelector('[data-copy]').disabled = !revealed.value;
                dlg.querySelector('[data-visibility]').disabled = !revealed.value;
                dlg.querySelector('[data-visibility]').onclick = () => aightV8EyeToggle(revealed, dlg.querySelector('[data-visibility]'));
                dlg.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(revealed.value); msg().textContent = '복사 완료'; } catch { msg().textContent = '클립보드 복사가 지원되지 않습니다. 눈 아이콘을 눌러 확인 후 복사하세요.'; } };
                const lock = () => { aightV6CloseDialog(); aightV6LoadUsers(); };
                dlg.querySelector('[data-lock]').onclick = lock; dlg.querySelector('[data-lock2]').onclick = lock;
                clearTimeout(aightV6RevealTimer); aightV6RevealTimer = setTimeout(lock, 60000);
            } else {
                aightV6ApiMessage = '';
                aightV6CloseDialog(); await aightV6LoadUsers();
            }
        } catch (error) {
            const m = msg(); if (m) m.textContent = aightV6SafeMessage(error);
            form.querySelectorAll('input[type=password]').forEach(i => i.value = '');
        } finally {
            aightV6PrivateRequest = false;
            const b = form.querySelector('button[type=submit]'); if (b) b.disabled = false;
            if (!aightV6Dialog && aightV6ManagementPages.includes(page)) render();
        }
    };
}
async function aightV6Connect(value, name) {
    if (aightV6Connecting || aightV19Busy || aightV6PrivateRequest) return;
    aightV8DraftName = name;
    aightV6Connecting = true; aightV6ApiMessage = '연결 확인 중…'; render();
    try {
        const r = await aightV6Request('connect', { key: value, name });
        aightV8AcceptConnection(r, value);
    } catch (e) { aightV6ApiMessage = String(e.message || 'API 연결 실패').split(value).join('[숨김]'); }
    finally { aightV6Connecting = false; if (aightV6ManagementPages.includes(page)) render(); }
}
async function aightV6Disconnect() {
    if (!aightV6CanChange()) return;
    aightV6PrivateRequest = true;
    aightV6ClearConnection(); aightV6CloseDialog();
    aightV6ApiMessage = ''; render();
    try {
        await aightV6Request('disconnect', {});
        aightV8IdentityEpoch++; aightV6Me = null; aightV8Direct = null; aightV8DraftName = '';
        aightV6History = [];
    } catch (e) {
        aightV6ApiMessage = 'API 사용은 중지했습니다. 인증 해제를 완료하려면 서버 연결을 확인하고 다시 시도하세요.';
    } finally { aightV6PrivateRequest = false; }
    await aightV6LoadUsers();
}
async function aightV6RefreshCredit() {
    if (!aightV6Token) return;
    const current = aightV6Token;
    try {
        const r = await aightV6Request('credit', { key: current });
        if (aightV6Token === current && Number.isFinite(r.credit)) aightV19Credit = r.credit;
    } catch { if (aightV6Token === current) aightV19Credit = null; }
}
function aightV6Bind() {
    const key = aightV6Q('aightV11Key');
    if (key) key.onclick = async () => {
        if (aightV11Password) { aightV11Password = ''; render(); return; }
        const pw = await aightV11Ask(); if (!pw) return;
        try { await aightV6Request('history-delete', { mode: 'verify', password: pw }); if (page === 'api-history') { aightV11Password = pw; render(); } } catch (e) { alert(e.message); }
    };
    for (const [id, mode] of [['aightV11Selected', 'selected'], ['aightV11All', 'all']]) {
        const b = aightV6Q(id); if (b) b.onclick = async () => {
            const ids = Array.from(document.querySelectorAll('.aightV11Check:checked'), x => Number(x.value));
            if (mode === 'selected' && !ids.length) { alert('삭제할 기록을 선택하세요.'); return; }
            if (!confirm(mode === 'all' ? '전체 접속 기록을 삭제할까요?' : '선택한 기록을 삭제할까요?')) return;
            b.disabled = true;
            try { await aightV6Request('history-delete', { mode, ids, password: aightV11Password }); const h = await aightV6Request('history'); aightV6History = h.rows || []; aightV6HistoryError = ''; } catch (e) { alert(e.message); } finally { aightV11Password = ''; render(); }
        };
    }

    const form = aightV6Q('aightV6ConnectForm');
    const nameInput = aightV6Q('aightV8Name');
    if (nameInput) nameInput.oninput = () => { aightV8DraftName = nameInput.value; };
    if (form) form.onsubmit = e => { e.preventDefault(); const el = aightV6Q('aightV6Key'), candidate = el.value.trim(), name = nameInput.value.trim(); if (candidate && name) { el.value = ''; aightV6Connect(candidate, name); } };
    const toggle = aightV6Q('aightV6ToggleInput');
    if (toggle) toggle.onclick = () => aightV8EyeToggle(aightV6Q('aightV6Key'), toggle);
    document.querySelectorAll('[data-v6-action]').forEach(b => b.onclick = () => {
        const action = b.dataset.v6Action;
        if (action === 'disconnect') aightV6Disconnect();
        else aightV6DialogOpen(action, b.dataset.v6User);
    });
    const search = aightV6Q('aightV6UserSearch');
    if (search) search.oninput = () => { aightV6UserSearch = search.value; aightV6Q('aightV6HistoryBody').innerHTML = aightV6HistoryRows(search.value.toLowerCase()); };
}
function aightV6OnNavigation(p) {
    aightV11Password = '';
    aightV6ApiMessage = ''; aightV7UpdateProfile();
    if (aightV6Dialog && !aightV6PrivateRequest) aightV6CloseDialog();
    if (p === 'review-collect') aightV6LoadStats();
    if (aightV6ManagementPages.includes(p)) aightV6LoadUsers();
}
// Memory-only credential transport. Old and new server header spellings are supported.
const aightV6OriginalFetch = window.fetch.bind(window);
window.fetch = function (input, init) {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
    if (url.origin === location.origin && url.pathname.startsWith('/api/apify/') && aightV6Token) {
        const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
        headers.set('X-Aight-SerpApi-Token', aightV6Token);
        headers.set('X-Aight-Apify-Token', aightV6Token);
        return aightV6OriginalFetch(input, { ...init, headers, cache: 'no-store' });
    }
    return aightV6OriginalFetch(input, init);
};
window.addEventListener('pagehide', () => { aightV6ClearConnection(); aightV6CloseDialog(); });
aightV6LoadStats();
aightV6LoadUsers();

function aightV11Ask() {
    return new Promise(resolve => {
        const d = document.createElement('dialog'); d.style.cssText = 'border:1px solid #ddd;border-radius:12px;padding:24px;width:min(340px,90vw)';
        d.innerHTML = '<form method="dialog"><h3>기록 삭제 인증</h3><input type="password" class="field" placeholder="비밀번호" autocomplete="off" required style="width:100%;margin:16px 0"><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-history-cancel>취소</button><button type="submit" class="primary" value="ok">확인</button></div></form>';
        // AIGHT_API_RM_CLEANUP_20261230
        const input = d.querySelector('input'), form = d.querySelector('form');
        d.querySelector('[data-history-cancel]').onclick = () => d.close('cancel');
        form.addEventListener('submit', e => {
            e.preventDefault();
            if (form.reportValidity()) d.close('ok');
        });
        document.body.append(d);
        d.addEventListener('close', () => { const pw = d.returnValue === 'ok' ? input.value : ''; input.value = ''; d.remove(); resolve(pw); }, { once: true });
        d.showModal(); input.focus();
    });
}


// AIGHT_IMAGE_ATTACH_V30
function aightV30DB() {
    return new Promise((resolve,reject)=>{
        const r=indexedDB.open('aight-image-attachments',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('images',{keyPath:'id'});
        r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
    });
}
async function aightV30Store(mode, action) {
    const db=await aightV30DB();
    try { return await new Promise((resolve,reject)=>{
        const tx=db.transaction('images',mode), req=action(tx.objectStore('images'));
        tx.oncomplete=()=>resolve(req?.result); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error);
    }); } finally {db.close();}
}
async function aightV30Images() {
    const host=document.getElementById('v30Images'), owner=promptId;
    if(!host||!owner)return;
    host.innerHTML=`<div class="v31-image-head"><h4>등록 이미지</h4><label class="v30-upload extra-choice">${icon('plus')} 이미지 등록<input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden></label></div><div class="v30-thumbs"></div><p class="small" role="status"></p>`;
    const status=host.querySelector('[role=status]'), grid=host.querySelector('.v30-thumbs'), input=host.querySelector('input');
    const urls=[]; const observer=new MutationObserver(()=>{if(!host.isConnected){urls.forEach(URL.revokeObjectURL);observer.disconnect();}}); observer.observe(document.body,{childList:true,subtree:true});
    async function refresh(){
        const rows=(await aightV30Store('readonly',s=>s.getAll())).filter(x=>x.owner===owner);
        if(!host.isConnected)return;
        urls.splice(0).forEach(URL.revokeObjectURL);grid.replaceChildren();
        for(const row of rows){
            const url=URL.createObjectURL(row.blob);urls.push(url);
            const card=document.createElement('div');card.className='v30-thumb';
            const img=document.createElement('img');img.src=url;img.alt=row.name;img.title=row.name;
            img.onclick=()=>{const d=document.createElement('dialog');d.className='v30-dialog';const pic=document.createElement('img');pic.src=url;const close=document.createElement('button');close.textContent='닫기';close.className='extra-choice';close.onclick=()=>d.close();d.append(pic,close);d.onclose=()=>d.remove();document.body.append(d);d.showModal();};
            const actions=document.createElement('div');actions.className='v30-actions';
            const a=document.createElement('a');a.href=url;a.download=row.name;a.textContent='다운로드';a.className='extra-choice';
            const b=document.createElement('button');b.textContent='삭제';b.className='danger';b.onclick=async()=>{if(!confirm('이미지를 삭제할까요?'))return;try{await aightV30Store('readwrite',s=>s.delete(row.id));await refresh();}catch(e){status.textContent=e.message;}};
            actions.append(a,b);card.append(img,actions);grid.append(card);
        }
    }
    input.onchange=async()=>{try{for(const f of input.files){if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20*1024*1024)throw Error('PNG, JPG, WEBP / 파일당 20MB 이하');await aightV30Store('readwrite',s=>s.put({id:crypto.randomUUID(),owner,name:f.name,blob:f}));}status.textContent='등록 완료';}catch(e){status.textContent=e.message||'등록 실패';}finally{input.value='';try{await refresh();}catch(e){status.textContent=e.message;}}};
    try{await refresh();}catch(e){status.textContent='이미지 저장소를 열 수 없습니다.';}
}

// AIGHT_IMAGE_UI_V31


/* AIGHT_HOTEL_DESIGN_20261230 */
(()=>{
const txt=e=>e.textContent.trim();
function styleHotel(){
 const headings=[...document.querySelectorAll('h1,h2,h3,h4,h5,strong,div')];
 const reg=headings.find(e=>e.children.length===0 && /^등록 호텔\s*\(\d+개\)$/.test(txt(e)) && e.getClientRects().length);
 if(!reg)return;
 let panel=reg.parentElement;
 while(panel && ![...panel.querySelectorAll('button')].some(b=>txt(b)==='검색'))panel=panel.parentElement;
 if(!panel||panel===document.body||panel===document.documentElement)return;
 panel.classList.add('ahd-panel'); reg.classList.add('ahd-list-title');
 const title=[...panel.querySelectorAll('h1,h2,h3,h4,strong,div')].find(e=>e.children.length===0&&txt(e)==='호텔 관리');
 if(title)title.classList.add('ahd-search-title');
 for(const b of panel.querySelectorAll('button')){
 const t=txt(b);
 if(t==='검색'||t==='추가')b.classList.add('ahd-primary');
 if(t==='삭제'){
 b.classList.add('ahd-delete'); b.setAttribute('aria-label','삭제'); b.title='삭제';
 let row=b.parentElement; while(row&&row!==panel&&txt(row)==='삭제')row=row.parentElement;
 if(row&&row!==panel)row.classList.add('ahd-row');
 }
 }
 for(const a of panel.querySelectorAll('a'))if(txt(a)==='지도 확인')a.classList.add('ahd-map');
 for(const e of panel.querySelectorAll('span,div,strong'))if(e.children.length===0&&txt(e)==='비교 기준'){
 e.classList.add('ahd-base'); let row=e.parentElement;while(row&&row!==panel&&!txt(row).includes('아르반호텔'))row=row.parentElement;if(row&&row!==panel)row.classList.add('ahd-row','ahd-reference');
 }
}
let pending=false;const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;styleHotel()})};
new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,characterData:true});document.addEventListener('click',schedule);schedule();
})();
