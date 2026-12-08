const holidayCountries = [['KR','한국','🇰🇷','#087f92'],['CN','중국','🇨🇳','#a76b21'],['TW','대만','🇹🇼','#388064'],['JP','일본','🇯🇵','#b35370'],['US','미국','🇺🇸','#7656a0'],['RU','러시아','🇷🇺','#466b9e']];
const holidayToday = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const holidayKey = (y,m,d) => `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
let holidaySelected = holidayToday(), holidayYear = +holidaySelected.slice(0,4), holidayMonth = +holidaySelected.slice(5,7), holidayFilter = new Set(holidayCountries.map(c=>c[0]));
const holidayCache = new Map();
let holidayError = '', holidayRequest = 0;
const holidayTranslations = {'New Year\'s Day':'신정','Christmas Day':'성탄절','Constitution Day':'제헌절','National Day':'국경절','Independence Day':'독립기념일','Children\'s Day':'어린이날','Labor Day':'노동절','Labour Day':'노동절','National Foundation Day':'건국기념일','Coming of Age Day':'성년의 날','Emperor\'s Birthday':'천황 탄생일','Lunar New Year':'설날','Spring Festival':'춘절','Mid-Autumn Festival':'중추절','Chuseok':'추석','Victory Day':'승리의 날'};
function holidayName(name){return holidayTranslations[name] || name;}
function holidayPage(){
 const rows=holidayCache.get(holidayYear)||[], visible=rows.filter(r=>holidayFilter.has(r.country)), start=new Date(holidayYear,holidayMonth-1,1).getDay(), count=new Date(holidayYear,holidayMonth,0).getDate();
 const cells=Array.from({length:Math.ceil((start+count)/7)*7},(_,i)=>{const d=i-start+1;if(d<1||d>count)return '<div class="holiday-cell blank"></div>';const date=holidayKey(holidayYear,holidayMonth,d);return `<button class="holiday-cell ${date===holidaySelected?'selected':''} ${date===holidayToday()?'today':''}" data-hday="${date}"><span class="holiday-number">${d}</span>${visible.filter(r=>r.date===date).map(r=>{const c=holidayCountries.find(c=>c[0]===r.country);return `<span class="holiday-event" style="--event-color:${c[3]}" title="${esc(c[1]+' '+r.name)}">${c[2]} ${esc(holidayName(r.name))}</span>`}).join('')}</button>`}).join('');
 const detail=visible.filter(r=>r.date===holidaySelected);
 return `<h1>국가별 공휴일</h1><section class="panel holiday-filter"><h3>국가 선택</h3><div class="holiday-options"><button class="extra-choice ${holidayFilter.size===holidayCountries.length?'chosen':''}" data-hcountry="all">전체</button>${holidayCountries.map(c=>`<button class="extra-choice ${holidayFilter.has(c[0])?'chosen':''}" aria-pressed="${holidayFilter.has(c[0])}" data-hcountry="${c[0]}">${c[2]} ${c[1]}</button>`).join('')}</div></section><div class="holiday-layout"><section class="panel holiday-calendar"><h3>공휴일 달력</h3><p class="small">국가별 공휴일과 연휴 일정을 확인하세요.</p><div class="holiday-toolbar"><button class="extra-choice" data-hmove="-1" aria-label="이전 달">‹</button><strong>${holidayYear}년 ${holidayMonth}월</strong><button class="extra-choice" data-hmove="1" aria-label="다음 달">›</button><button class="extra-choice" id="holidayToday">오늘</button></div><div class="holiday-grid">${['일','월','화','수','목','금','토'].map(x=>`<div class="holiday-weekday">${x}</div>`).join('')}${cells}</div><div class="holiday-legend">${holidayCountries.map(c=>`<span><i style="background:${c[3]}"></i>${c[1]}</span>`).join('')}</div><p class="small">${holidayError?esc(holidayError):holidayCache.has(holidayYear)?'공휴일 데이터: python-holidays · 일부 명칭은 영어로 표시됩니다.':'공휴일 데이터를 불러오는 중…'}</p>${holidayError?'<button class="extra-choice" id="holidayRetry">다시 시도</button>':''}</section><div class="holiday-side"><section class="panel"><h3>선택한 날짜 정보</h3><div class="holiday-date">${esc(holidaySelected)}</div>${detail.length?detail.map(r=>`<div class="holiday-detail"><b>${esc(r.country_name)}</b><span>${esc(holidayName(r.name))}</span></div>`).join(''):`<p class="small">${holidayCache.has(holidayYear)?'선택한 국가의 등록된 공휴일이 없습니다.':'데이터 조회 대기 중'}</p>`}</section><section class="panel"><h3>마케팅 활용 방안</h3>${detail.length?`<p class="small">${esc([...new Set(detail.map(r=>r.country_name))].join(', '))} 고객을 대상으로 공휴일 전 숙박 프로모션과 부산 여행 콘텐츠를 검토하세요.</p><button class="primary wide" id="holidayPrompt">프롬프트 제작 바로가기</button>`:'<p class="small">공휴일이 있는 날짜를 선택하세요.</p>'}</section></div></div>`;
}
async function loadHolidayYear(){if(holidayCache.has(holidayYear))return;const y=holidayYear, token=++holidayRequest;try{const result=await api('/api/holidays/'+y);holidayCache.set(y,result.holidays);if(token===holidayRequest){holidayError='';if(page==='holiday')render();}}catch(e){if(token===holidayRequest){holidayError='공휴일 조회 실패: '+e.message;if(page==='holiday')render();}}}
function bindHoliday(){
 document.querySelectorAll('[data-hcountry]').forEach(b=>b.onclick=()=>{const c=b.dataset.hcountry;if(c==='all')holidayFilter=new Set(holidayCountries.map(c=>c[0]));else if(holidayFilter.size===holidayCountries.length)holidayFilter=new Set([c]);else if(holidayFilter.has(c))holidayFilter.delete(c);else holidayFilter.add(c);render();});
 document.querySelectorAll('[data-hday]').forEach(b=>b.onclick=()=>{holidaySelected=b.dataset.hday;render();});
 document.querySelectorAll('[data-hmove]').forEach(b=>b.onclick=()=>{const d=new Date(holidayYear,holidayMonth-1+Number(b.dataset.hmove),1);if(d.getFullYear()<2000||d.getFullYear()>2100)return;holidayYear=d.getFullYear();holidayMonth=d.getMonth()+1;holidaySelected=holidayKey(holidayYear,holidayMonth,1);holidayError='';render();});
 document.getElementById('holidayToday').onclick=()=>{holidaySelected=holidayToday();holidayYear=+holidaySelected.slice(0,4);holidayMonth=+holidaySelected.slice(5,7);holidayError='';render();};
 const retry=document.getElementById('holidayRetry');if(retry)retry.onclick=()=>{holidayError='';render();};
 const prompt=document.getElementById('holidayPrompt');if(prompt)prompt.onclick=async()=>{const r=holidayCache.get(holidayYear).find(r=>r.date===holidaySelected&&holidayFilter.has(r.country));await go('prompt');form.country=r.country==='US'?'영어권':r.country_name;form.language=countryLang[form.country];form.keywords=holidaySelected+' '+holidayName(r.name)+' 부산 여행 및 숙박 프로모션';render();};
 if(!holidayError&&!holidayCache.has(holidayYear)&&holidayPendingYear!==holidayYear){holidayPendingYear=holidayYear;loadHolidayYear().finally(()=>{if(holidayPendingYear===holidayYear)holidayPendingYear=null;});}
}
let holidayPendingYear=null;

const app = document.querySelector('#app');
const icons = { rm: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 15l4-5 3 3 3-5M14 8h3v3M7 18h10"/>', search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>', table: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18 M9 3v18"/>', home: '<path d="m3 10 9-7 9 7v11H3z M9 21v-8h6v8"/>', review: '<path d="M3 3v18h18 M7 17V9h3v8 M13 17V4h3v13 M19 17v-6"/>', prompt: '<path d="M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h8"/>', character: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 18 7-7 4 4 3-3 4 4"/>', settings: '<path d="M12 2h2l.7 2.5 2 .9 2.3-1.2 1.8 1.8-1.2 2.3.9 2L23 11v2l-2.5.7-.9 2 1.2 2.3-1.8 1.8-2.3-1.2-2 .9L14 22h-4l-.7-2.5-2-.9L5 19.8 3.2 18l1.2-2.3-.9-2L1 13v-2l2.5-.7.9-2L3.2 6 5 4.2l2.3 1.2 2-.9L10 2z"/><circle cx="12" cy="12" r="3.5"/>', upload: '<path d="M12 16V3 M7 8l5-5 5 5 M3 16v5h18v-5"/>', check: '<path d="m5 12 4 4 10-10"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 6v7 M12 16v1"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>' };
icons.holiday = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>';
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k] || icons.prompt}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const menus = [['home', '메인', []], ['review', '리뷰 분석', [['review', '리뷰 분석'], ['insight', '리뷰 인사이트']]], ['rm', '호텔 요금 비교', []], ['prompt', '프롬프트 제작', [['prompt', '프롬프트 제작'], ['prompt-library', '프롬프트 보관함']]], ['character', '캐릭터 제작', [['character', '캐릭터 생성', [['ari', '아리'], ['ru', '루'], ['both', '아리 & 루']]], ['character-library', '캐릭터 보관함']]], ['holiday', '국가별 공휴일', []], ['settings', '설정', [['delete-prompt', '프롬프트 삭제'], ['delete-file', '파일 삭제'], ['reset', '데이터 초기화']]]];
const langs = ['전체 언어', '중국어 간체', '중국어 번체', '영어', '러시아어', '일본어', '한국어', '기타']; const platforms = ['전체 플랫폼', 'Google Maps', 'Trip.com', 'Tripadvisor'];
let page = 'home', files = [], keys = [], selected = [], confirmed = [], lang = langs[0], insLang = langs[0], platform = '', pending = [], summary = {}, insight = null, search = '', seq = 0;
async function api(url, body) { let r = await fetch(url, body === undefined ? {} : body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); let j = await r.json(); if (!r.ok) throw Error(typeof j.detail === 'string' ? j.detail : '요청 실패'); return j }
function group() { return menus.find(([k, t, sub]) => k === page || sub.some(([a, b, children]) => a === page || children?.some(([x]) => x === page)))?.[0] || 'home' }
function fly(items) { return `<div class="fly">${items.map(([k, t, children]) => `<div class="sub-item"><button ${children ? `data-toggle="${k}" aria-expanded="false"` : `data-go="${k}"`}>${t}${children ? ' <span class="chev-sub">›</span>' : ''}</button>${children ? fly(children) : ''}</div>`).join('')}</div>` }
function sidebar() { return `<aside class="sidebar"><div class="brand">AIGHT</div><div class="brand-sub">ARBAN HOTEL MARKETING AGENT</div><nav class="nav">${menus.map(([k, t, sub]) => `<div class="nav-item" data-group="${k}"><button class="nav-button ${group() === k ? 'active' : ''}" ${sub.length ? `data-toggle="${k}" aria-expanded="false"` : `data-go="${k}"`}>${icon(k)}<span class="nav-text">${t}</span>${sub.length ? '<span class="chev">›</span>' : ''}</button>${sub.length ? fly(sub) : ''}</div>`).join('')}</nav><img class="mascot" src="assets/${group()==='holiday'?'review':group()}.webp" alt="아리와 루"></aside>` }
function home() { let desc = ['고객 리뷰 수집 및 분석', '경쟁 호텔 객실 요금 비교', '맞춤형 홍보 프롬프트 생성 및 관리', '아리 & 루 이미지 생성', '국가별 공휴일 및 연휴 확인', '서비스 환경 및 데이터 관리']; return `<main class="home"><div class="hero"><img src="assets/ari.png" alt="아리"><div><div class="date" id="date"></div><div class="clock" id="clock"></div><div class="hero-logo">AIGHT</div><div class="hero-sub">ARBAN HOTEL MARKETING AGENT</div></div><img src="assets/ru.png" alt="루"></div><div class="workspace">WORKSPACE</div><div class="home-cards">${menus.slice(1).map(([k, t, sub], i) => `<div class="home-nav-item"><button class="home-card" ${sub.length ? `data-toggle="${k}" aria-expanded="false"` : `data-go="${k}"`}><span class="badge-icon">${icon(k)}</span><span class="arrow">↗</span><h3>${t}</h3><p class="small">${desc[i]}</p></button>${sub.length ? fly(sub) : ''}</div>`).join('')}</div></main>` }
function select(id, opts, val) { return `<select class="field" id="${id}">${val === '' ? '<option value="" disabled selected>선택하세요</option>' : ''}${opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` }
function reviewCard(title, r, bad) { return `<div class="review-card"><h3><span class="dot ${bad ? 'bad' : ''}"></span>${title}</h3>${r ? `<div class="small">${esc(r['작성일'])} / ${esc(r['출처'])} / ${esc(r['평점'])}점</div><div class="review-text">${esc(r['리뷰 원문'])}</div>${r['리뷰 번역문'] ? `<div class="review-text">번역: ${esc(r['리뷰 번역문'])}</div>` : ''}` : `<div class="small">${bad ? '부정적인' : '긍정적인'} 대표 리뷰 원문 및 번역<br>작성일 / 플랫폼 / 평점</div>`}</div>` }
function review() { return `<h1>리뷰 분석</h1><div class="two"><section class="panel collection"><div><h3>리뷰 수집 및 CSV 생성</h3><p class="small">Google Maps / Trip.com / Tripadvisor</p></div>${select('collect', ['전체 리뷰', ...platforms.slice(1)], '전체 리뷰')}<button class="primary wide" id="collectBtn">CSV 파일 생성</button><div id="collected" class="small"></div></section><section class="panel collection"><h3>CSV 파일 업로드</h3><label class="drop" id="drop"><input id="upload" type="file" accept=".csv" multiple>${icon('upload')}<span>${pending.length ? esc(pending.map(f => f.name).join(', ')) : '파일을 선택하거나 드래그하세요.'}</span><small>CSV 파일 / 여러 파일 업로드 가능</small></label><button class="primary wide" id="analyze">리뷰 분석 시작</button><div id="uploadMsg" class="message"></div></section></div><div class="section-head"><h2>리뷰 분석 결과</h2></div><div class="filters"><div class="tabs">${platforms.map(p => `<button class="tab ${p === platform ? 'active' : ''}" data-platform="${p}">${p}</button>`).join('')}</div>${select('lang', langs, lang)}</div><div id="summary">${summaryHTML()}</div>` }
function summaryHTML() { return `<div class="two"><div class="metric"><p class="small">평균 평점</p><strong>${summary.average == null ? '—' : summary.average.toFixed(2)} / 5.0</strong></div><div class="metric"><p class="small">분석 리뷰 수</p><strong>${summary.count ?? '—'}</strong></div></div><div class="two">${reviewCard('가장 호의적인 리뷰', summary.positive, false)}${reviewCard('가장 비판적인 리뷰', summary.negative, true)}</div>` }
function rows() { return files.filter(f => (f.name + ' ' + f.platform).toLowerCase().includes(search.toLowerCase())).map(f => `<label class="file-row"><input type="checkbox" data-file="${esc(f.key)}" ${selected.includes(f.key) ? 'checked' : ''}><span class="file-icon">${icon('table')}</span><span class="file-name">${esc(f.name)}<br><span class="small">${esc(f.platform)} / 리뷰 ${f.count}개</span></span><span class="status">분석 완료</span></label>`).join('') || '<p class="small">분석된 파일이 없습니다.</p>' }
function insightHTML() { return `<div class="three">${[['strengths', '주요 강점', 'check'], ['improvements', '개선 사항', 'alert'], ['marketing', '마케팅 활용 방안', 'target']].map(([k, t, i]) => `<section class="panel insight-card"><h3><span class="badge-icon">${icon(i)}</span>${t}</h3>${insight?.result?.[k]?.map(x => `<article><b>${esc(x.title)}</b><p class="small">${esc(x.detail)}</p><details><summary>근거 리뷰 ${(x.ids || []).length}개</summary>${(x.ids || []).map(id => `<p>${esc(insight.evidence[id]?.translation || insight.evidence[id]?.original)}</p>`).join('')}</details></article>`).join('') || '<p class="small">분석 결과가 여기에 표시됩니다.</p>'}</section>`).join('')}</div>` }
function insightPage() { return `<h1>리뷰 분석 인사이트</h1><section class="panel white file-panel"><h3>분석된 파일 선택</h3><div class="search-wrap">${icon('search')}<input class="field" id="search" placeholder="파일명 또는 플랫폼 검색" value="${esc(search)}"></div><div class="file-list" id="fileList">${rows()}</div><div class="file-actions"><span class="small" id="selectedCount">${selected.length}개 파일 선택됨</span><button class="primary" id="confirm">파일 선택 완료</button></div><div id="insMsg" class="message"></div></section><div class="section-head"><h2>인사이트 결과</h2>${select('insLang', langs, insLang)}</div><div id="insights">${insightHTML()}</div>` }
function clock() { let d = new Date(); let a = document.querySelector('#date'); if (a) { a.textContent = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full', timeZone: 'Asia/Seoul' }).format(d); document.querySelector('#clock').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(d) } } setInterval(clock, 1000);
function aightRenderOriginal() { app.innerHTML = page === 'home' ? home() : `<div class="layout">${sidebar()}<main class="content">${page === 'review' ? review() : page === 'insight' ? insightPage() : page === 'rm' ? rmPage() : page === 'holiday' ? holidayPage() : extraPage()}</main></div>`; clock(); bind(); bindExtra(); if (page === 'rm') bindRM(); if (page === 'holiday') bindHoliday() }
async function refresh() { files = await api('/api/files'); selected = selected.filter(k => files.some(f => f.key === k)); }
async function updateSummary() { let n = ++seq; if (!keys.length) { summary = {}; let e = document.querySelector('#summary'); if (e) e.innerHTML = summaryHTML(); return; } try { let s = await api('/api/summary', { keys, language: lang, platform: platform || platforms[0] }); if (n === seq) { summary = s; let e = document.querySelector('#summary'); if (e) e.innerHTML = summaryHTML() } } catch (e) { let m = document.querySelector('#uploadMsg'); if (m) m.textContent = e.message } }
async function go(p) { if (p !== page) { draftPrompt = ''; form = { channel: '', country: '', language: '', purpose: '', keywords: '' }; promptEpoch++; promptId = null; promptSearch = ''; promptFilter = ''; characterForm = { source: '', type: '', text: '', ratio: '', transparent: false }; characterFilter = ''; characterSelected = ''; platform = ''; lang = langs[0]; insLang = langs[0]; } deleteSelection.clear(); deleteSearch = ''; deleteFilter = ''; page = p; render(); if (p === 'review' || p === 'insight' || p === 'delete-file') { try { await refresh(); if (page === p) { render(); if (p === 'review') updateSummary() } } catch (e) { console.error(e) } } }
function bind() { document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => { const item = b.parentElement, open = !item.classList.contains('menu-open'); for (const other of document.querySelectorAll('.menu-open')) { if (other !== item && !other.contains(item)) { other.classList.remove('menu-open'); other.querySelector(':scope > [data-toggle]')?.setAttribute('aria-expanded','false'); } } item.classList.toggle('menu-open', open); b.setAttribute('aria-expanded', String(open)); }); document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { b.blur(); go(b.dataset.go) }); let mascot = document.querySelector('.mascot'); document.querySelectorAll('[data-group]').forEach(e => { e.onmouseenter = () => { if (e.dataset.group !== 'home') mascot.src = `assets/${e.dataset.group==='holiday'?'review':e.dataset.group}.webp` }; e.onmouseleave = () => mascot.src = `assets/${group()==='holiday'?'review':group()}.webp` }); let q = id => document.getElementById(id); if (page === 'review') { let pick = f => { pending = Array.from(f).filter(x => x.name.toLowerCase().endsWith('.csv')); keys = []; summary = {}; seq++; render() }; q('upload').onchange = e => pick(e.target.files); q('drop').ondragover = e => { e.preventDefault(); e.currentTarget.classList.add('drag') }; q('drop').ondrop = e => { e.preventDefault(); pick(e.dataTransfer.files) }; q('analyze').onclick = async () => { if (!pending.length) { q('uploadMsg').textContent = 'CSV 파일을 선택하세요.'; return } let b = q('analyze'); b.disabled = true; b.textContent = '분석 중…'; try { let f = new FormData(); pending.forEach(x => f.append('files', x)); let r = await api('/api/upload', f); if (r.keys.length) { keys = r.keys; pending = []; await refresh(); render(); await updateSummary() } q('uploadMsg').textContent = r.errors.join('\n') || '리뷰 분석 완료' } catch (e) { q('uploadMsg').textContent = e.message } finally { if (q('analyze')) { q('analyze').disabled = false; q('analyze').textContent = '리뷰 분석 시작' } } }; q('lang').onchange = e => { lang = e.target.value; updateSummary() }; document.querySelectorAll('[data-platform]').forEach(b => b.onclick = () => { platform = b.dataset.platform; render(); updateSummary() }); q('collectBtn').onclick = async () => { try { let list = await api('/api/collected'); let box = q('collected'); box.textContent = '자동 수집기 미연동. 기존 수집 CSV 다운로드:'; let p = q('collect').value; for (let f of list.filter(f => p === '전체 리뷰' || (p === 'Google Maps' ? /google/i.test(f.name) : p === 'Trip.com' ? /trip(?!advisor)/i.test(f.name) : /tripadvisor/i.test(f.name)))) { let a = document.createElement('a'); a.href = `/api/collected/${encodeURIComponent(f.folder)}/${encodeURIComponent(f.name)}`; a.textContent = f.name; a.style.display = 'block'; box.append(a) } } catch (e) { q('collected').textContent = e.message } } } if (page === 'insight') { let bindRows = () => document.querySelectorAll('[data-file]').forEach(b => b.onchange = () => { selected = b.checked ? [...selected, b.dataset.file] : selected.filter(k => k !== b.dataset.file); confirmed = []; insight = null; q('insights').innerHTML = insightHTML(); q('selectedCount').textContent = `${selected.length}개 파일 선택됨` }); bindRows(); q('search').oninput = e => { search = e.target.value; q('fileList').innerHTML = rows(); bindRows() }; async function run() { if (!confirmed.length) { q('insMsg').textContent = '파일을 선택하세요.'; return } let b = q('confirm'); b.disabled = true; q('insMsg').textContent = '리뷰 내용을 분석 중…'; insight = null; q('insights').innerHTML = insightHTML(); try { let r = await api('/api/insights', { keys: confirmed, language: insLang }); insight = r; if (page === 'insight') { q('insights').innerHTML = insightHTML(); q('insMsg').textContent = (r.mode === 'local' ? '키워드 기반 임시 분석 · ' + (r.notice || '') : 'AI 분석 완료') + ' · 작성 언어 기준' } } catch (e) { if (q('insMsg')) q('insMsg').textContent = e.message } finally { if (q('confirm')) q('confirm').disabled = false } } q('confirm').onclick = () => { confirmed = [...selected]; run() }; q('insLang').onchange = e => { insLang = e.target.value; if (confirmed.length) run() } } }
// New screens, based on the six supplied 1440 x 900 designs.
// AIGHT_UPDATE_20261207_V2
// AIGHT prompt storage v2 — keep the existing storage key and format.
const AIGHT_PROMPT_KEY = 'aight-prompts';
const AIGHT_STORAGE_BUDGET = 4 * 1024 * 1024; // Conservative application budget, not browser quota.
let aightPromptReadError = false;
function aightReadPrompts() {
    try {
        const raw = localStorage.getItem(AIGHT_PROMPT_KEY);
        const value = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(value)) throw new Error('Invalid storage format');
        aightPromptReadError = false;
        return value;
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
function aightStorageInfo() {
    const used = aightBytes(JSON.stringify(savedPrompts));
    try {
        const origin = aightOriginBytes();
        const remaining = Math.max(0, AIGHT_STORAGE_BUDGET - origin);
        const average = savedPrompts.length ? Math.ceil(Math.max(1, used - 4) / savedPrompts.length) + 2 : 0;
        return {used, origin, remaining, average, extra: average ? Math.floor(remaining / average) : null};
    } catch { return {used, origin:null, remaining:null, extra:null}; }
}
function aightStoragePanel() {
    const s = aightStorageInfo();
    const available = s.remaining === null ? '확인 불가' : aightFormatBytes(s.remaining);
    const percent = s.origin === null ? 0 : Math.min(100, s.origin / AIGHT_STORAGE_BUDGET * 100);
    return `<section class="panel white aight-storage-panel" aria-label="프롬프트 저장 현황"><div class="aight-storage-head"><div><h3>프롬프트 저장 현황</h3></div><button type="button" class="extra-choice" id="aightPromptBackup" ${savedPrompts.length ? '' : 'disabled'}>JSON 백업</button></div><div class="aight-storage-metrics"><div><small>저장된 프롬프트</small><strong>${savedPrompts.length.toLocaleString('ko-KR')}개</strong></div><div><small>프롬프트 사용 용량</small><strong>${aightFormatBytes(s.used)}</strong></div><div><small>관리 기준 남은 용량</small><strong>${available}</strong></div><div><small>추가 저장 예상 개수</small><strong>${s.extra === null ? '산정 전' : s.extra.toLocaleString('ko-KR') + '개'}</strong></div></div><div class="aight-storage-caption"><span>전체 사용량 (관리 기준)</span><b>${s.origin === null ? '확인 불가' : aightFormatBytes(s.origin)} / 4 MiB</b></div><div class="aight-storage-track" role="progressbar" aria-label="관리 기준 사용 비율" aria-valuenow="${Math.round(percent)}" aria-valuemin="0" aria-valuemax="100"><div style="width:${percent}%"></div></div>${aightPromptReadError ? '<p class="message">기존 저장 데이터를 읽지 못했습니다. 원본 보호를 위해 저장을 중단합니다.</p>' : ''}</section>`;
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
function aightExportPrompts() {
    const blob = new Blob([JSON.stringify(savedPrompts,null,2)], {type:'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AIGHT_prompts_' + new Date().toLocaleDateString('sv-SE') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
function promptPage() { return `<div class="prompt-screen"><h1>프롬프트 제작</h1><div class="two prompt-columns"><section class="panel prompt-panel"><h3>프롬프트 설정</h3><div class="prompt-form"><div class="prompt-channel"><label>콘텐츠 유형</label><div class="extra-choices">${channelsExtra.map(x => `<button type="button" class="extra-choice prompt-channel-button ${x === form.channel ? 'chosen' : ''}" data-choice="channel" data-value="${esc(x)}">${promptSvg(promptIcons[x])}<span>${esc(x)}</span></button>`).join('')}</div></div><div class="two compact prompt-target"><div><label>타깃 국가</label>${select('country', countries, form.country)}</div></div><div class="prompt-purpose"><label>홍보 목적</label>${choices('purpose', ['호텔 홍보', '이벤트', '굿즈 출시'], form.purpose)}</div><div class="prompt-keywords"><label>핵심 키워드</label><textarea id="keywords" placeholder="홍보에 포함할 핵심 키워드를 입력하세요.&#10;예: 서면, 부산 여행, 객실, 교통 편의성">${esc(form.keywords)}</textarea></div></div><button class="primary wide" id="makePrompt">프롬프트 생성</button></section><section class="panel prompt-panel"><div class="prompt-head"><h3>생성된 프롬프트</h3><div class="prompt-tools"><button id="regeneratePrompt" aria-label="다시 생성" title="다시 생성" ${draftPrompt ? '' : 'disabled'}>${promptSvg('<path d="M18 4v6h-6M3 16v-6h6M4 7a8 8 0 0 1 14-2M17 14a8 8 0 0 1-14 2"/>')}</button><button id="copyPromptTop" aria-label="복사" title="복사" ${draftPrompt ? '' : 'disabled'}>${promptSvg('<rect x="5" y="5" width="15" height="15" rx="2"/><path d="M16 5V1H1v15h4"/>')}</button></div></div><div class="extra-preview prompt-preview ${draftPrompt ? 'has-content' : ''}">${draftPrompt ? esc(draftPrompt) : `<div>${promptSvg('<rect x="3" y="1" width="18" height="22" rx="2"/><path d="M7 8h10M7 12h10M7 16h7"/>')}<span>생성된 프롬프트가 표시됩니다.</span><small>왼쪽에서 홍보 조건을 설정하세요.</small></div>`}</div><div class="two compact prompt-actions"><button class="extra-choice" id="copyPrompt" ${draftPrompt ? '' : 'disabled'}>프롬프트 복사</button><button class="primary" id="savePrompt" ${draftPrompt ? '' : 'disabled'}>프롬프트 저장</button></div><div id="extraMsg" class="message prompt-message" role="status"></div></section></div></div>` }
function filteredPrompts() { return savedPrompts.filter(p => (!promptFilter || promptFilter === '전체' || p.channel === promptFilter) && `${p.title} ${p.keywords} ${p.text}`.toLowerCase().includes(promptSearch.toLowerCase())) }
function libraryPage() { let list = filteredPrompts(), p = list.find(x => x.id === promptId); return `<h1>프롬프트 보관함</h1>${aightStoragePanel()}<div class="two extra-columns"><section class="panel extra-panel"><h3>저장된 프롬프트</h3><div class="search-wrap extra-search">${icon('search')}<input id="promptSearch" class="field" placeholder="프롬프트 이름 또는 키워드 검색" value="${esc(promptSearch)}"></div>${choices('promptFilter', ['전체', ...channelsExtra], promptFilter)}<div class="file-actions"><span class="small">저장된 프롬프트 ${list.length}개</span><span class="small">최신순</span></div><div class="extra-list">${list.map(x => `<button class="extra-record ${x.id === promptId ? 'chosen' : ''}" data-prompt-id="${esc(x.id)}"><span class="badge-icon">${icon('prompt')}</span><span><b>${esc(x.title)}</b><small>${esc(x.channel)} / ${esc(x.country)} / ${esc(x.language)}</small><small>${esc(x.date)} 저장</small></span></button>`).join('') || '<p class="small">저장된 프롬프트가 없습니다.</p>'}</div></section><section class="panel extra-panel"><h3>프롬프트 상세</h3>${p ? `<h3 class="detail-title">${esc(p.title)}</h3><div class="detail-tags">${[p.channel, p.country, p.language, p.purpose].map(x => `<span>${esc(x)}</span>`).join('')}</div><label>핵심 키워드</label><p>${esc(p.keywords) || '—'}</p><div class="extra-preview has-content"><b>프롬프트 내용</b><p>${esc(p.text)}</p></div><button class="extra-choice extra-bottom" id="copySaved">프롬프트 복사</button>` : '<div class="extra-preview">프롬프트를 선택하세요.</div>'}</section></div>` }
function characterPage() { let k = page === 'ru' ? '루' : page === 'both' ? '아리 & 루' : '아리'; return `<h1>${k} 캐릭터 생성</h1>${extraTabs([['ari', '아리'], ['ru', '루'], ['both', '아리 & 루']])}<div class="two extra-columns"><section class="panel extra-panel"><h3>캐릭터 생성 설정</h3><div class="extra-form"><label>프롬프트 선택</label>${choices('source', ['새 프롬프트 작성', '저장된 프롬프트'], characterForm.source)}${characterForm.source === '저장된 프롬프트' ? `<select id="charSaved" class="field"><option value="">저장된 프롬프트 선택</option>${savedPrompts.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select>` : ''}<label>제작 유형</label>${choices('type', ['엽서 제작', '포스터 제작', '홍보물 제작', '굿즈 제작'], characterForm.type, 'large')}<label>프롬프트 입력</label><textarea id="charText" maxlength="1000" placeholder="원하는 캐릭터의 의상, 포즈, 분위기를 입력하세요.&#10;예: 한복을 입고 손을 흔드는 아리">${esc(characterForm.text)}</textarea><div class="small count" id="charCount">${characterForm.text.length} / 1000</div><label>이미지 비율</label>${choices('ratio', ['1 : 1', '3 : 4', '4 : 3', '9 : 16'], characterForm.ratio)}</div><button class="primary wide extra-bottom" id="makeCharacter">캐릭터 이미지 생성</button></section><section class="panel extra-panel"><h3>생성된 캐릭터</h3><div class="extra-preview"><div>생성된 캐릭터 이미지가 표시됩니다.<small>왼쪽에서 원하는 제작 조건을 설정하세요.</small></div></div><label class="extra-check"><input type="checkbox" id="transparent" ${characterForm.transparent ? 'checked' : ''}>배경 제거</label><div class="two compact"><button class="extra-choice" disabled>이미지 다운로드</button><button class="primary" disabled>캐릭터 저장</button></div><div class="message" id="extraMsg"></div></section></div>` }
function deletionItems() { let p = page === 'delete-prompt'; let all = p ? savedPrompts.map(x => ({ id: x.id, title: x.title, sub: `${x.channel} / ${x.country} / ${x.purpose}`, kind: x.channel, date: x.date })) : files.map(x => ({ id: x.key, title: x.name, sub: `CSV / ${x.platform} / 리뷰 ${x.count}개`, kind: 'CSV 파일', date: '저장 완료' })); return all.filter(x => (!deleteFilter || ['전체', '전체 파일'].includes(deleteFilter) || x.kind === deleteFilter) && `${x.title} ${x.sub}`.toLowerCase().includes(deleteSearch.toLowerCase())) }
function deletionPage() { let p = page === 'delete-prompt', list = deletionItems(), noun = p ? '프롬프트' : '파일'; return `<h1>${noun} 삭제</h1><section class="panel extra-manage"><h3>저장된 ${noun}</h3><p class="small">삭제할 ${noun}을 선택하세요.</p><div class="search-wrap extra-search">${icon('search')}<input id="deleteSearch" class="field" placeholder="${p ? '프롬프트 이름 또는 키워드' : '파일명'} 검색" value="${esc(deleteSearch)}"></div>${choices('deleteFilter', p ? ['전체', ...channelsExtra, '캐릭터'] : ['전체 파일', 'CSV 파일', '캐릭터 이미지'], deleteFilter)}<div class="file-actions"><label class="extra-check"><input type="checkbox" id="deleteAll" ${list.length && list.every(x => deleteSelection.has(x.id)) ? 'checked' : ''}>전체 선택</label><span class="small">저장된 ${noun} ${list.length}개</span></div><div class="extra-list manage-list">${list.map(x => `<label class="extra-record ${deleteSelection.has(x.id) ? 'chosen' : ''}"><input type="checkbox" data-delete="${esc(x.id)}" ${deleteSelection.has(x.id) ? 'checked' : ''}><span class="badge-icon">${icon(p ? 'prompt' : 'table')}</span><span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><span class="record-date">${esc(x.date)}</span></label>`).join('') || `<p class="small">저장된 ${noun}이 없습니다.</p>`}</div><div class="file-actions"><span class="small">${deleteSelection.size}개 ${noun} 선택됨</span><button class="danger" id="deleteNow" ${deleteSelection.size ? '' : 'disabled'}>선택 ${p ? '항목' : '파일'} 삭제</button></div><div class="message" id="extraMsg"></div></section>` }
function aightV6OriginalResetPage() { let items = [['review', '리뷰 데이터', '업로드한 CSV 파일 및 리뷰 분석 결과'], ['prompt', '프롬프트 데이터', '저장된 홍보 및 캐릭터 프롬프트'], ['character', '캐릭터 데이터', '생성 및 저장된 캐릭터 이미지']]; return `<h1>데이터 초기화</h1><section class="panel extra-manage reset-panel"><h3>데이터 관리</h3><p class="small">초기화할 데이터 항목을 선택하세요.</p><div class="extra-list">${items.map(([id, t, s]) => `<label class="extra-record"><input type="checkbox" data-reset="${id}" ${deleteSelection.has(id) ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div><div class="file-actions"><label class="extra-check"><input id="resetAll" type="checkbox" ${deleteSelection.size === 3 ? 'checked' : ''}>전체 데이터 선택</label><button class="danger" id="resetNow" ${deleteSelection.size ? '' : 'disabled'}>선택 데이터 초기화</button></div><div class="message" id="extraMsg"></div></section><section class="panel white reset-notice"><h3>ⓘ 초기화 전 확인 사항</h3><p class="small">초기화된 데이터는 복구할 수 없습니다. 필요한 데이터는 미리 다운로드하세요.<br>기본 시스템 설정 및 원본 캐릭터 이미지는 유지됩니다.</p></section>` }
function settingsPage() { return `<h1>설정</h1><section class="panel white settings-overview"><h3>서비스 환경 및 데이터 관리</h3><p class="small">관리할 항목을 선택하세요.</p>${[['delete-prompt', '프롬프트 삭제', '저장한 프롬프트를 선택하여 삭제'], ['delete-file', '파일 삭제', '저장된 리뷰 분석 파일 관리'], ['reset', '데이터 초기화', '선택한 데이터 초기화']].map(([id, title, desc]) => `<button class="extra-record" data-go="${id}"><span class="badge-icon">${icon(id === 'delete-prompt' ? 'prompt' : id === 'delete-file' ? 'table' : 'settings')}</span><span><b>${title}</b><small>${desc}</small></span><span class="record-date">›</span></button>`).join('')}</section>` }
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
function extraPage() { switch (page) { case 'prompt': return promptPage(); case 'prompt-library': return libraryPage(); case 'character-library': return characterLibraryPage(); case 'character': case 'ari': case 'ru': case 'both': return characterPage(); case 'delete-prompt': case 'delete-file': return deletionPage(); case 'reset': return resetPage();  default: return '<div class="empty"></div>' } }
function aightV6OriginalBindExtra() { if (page === 'character-library') bindCharacterLibrary(); let q = id => document.getElementById(id); let on = (id, event, fn) => { if (q(id)) q(id)[event] = fn }; let msg = t => { if (q('extraMsg')) q('extraMsg').textContent = t }; document.querySelectorAll('[data-choice]').forEach(b => b.onclick = () => { let k = b.dataset.choice, v = b.dataset.value; if (k === 'promptFilter') promptFilter = v; else if (k === 'deleteFilter') { deleteFilter = v; deleteSelection.clear() } else if (k in form) { form[k] = v; draftPrompt = ''; promptEpoch++ } else characterForm[k] = v; render() }); on('country', 'onchange', e => { form.country = e.target.value; form.language = ''; draftPrompt = ''; promptEpoch++; render() });  on('keywords', 'oninput', e => { form.keywords = e.target.value; draftPrompt = ''; promptEpoch++; let preview = document.querySelector('.extra-preview'); if (preview) { preview.classList.remove('has-content'); preview.textContent = '생성된 프롬프트가 표시됩니다.'; } if (q('savePrompt')) q('savePrompt').disabled = true; if (q('copyPrompt')) q('copyPrompt').disabled = true; if (q('copyPromptTop')) q('copyPromptTop').disabled = true; if (q('regeneratePrompt')) q('regeneratePrompt').disabled = true }); on('makePrompt', 'onclick', async () => { if (!form.channel || !form.country || !form.language || !form.purpose) return msg('콘텐츠 유형, 타깃 국가 및 언어, 홍보 목적을 선택하세요.'); if (!form.keywords.trim()) return msg('핵심 키워드를 입력하세요.'); let epoch = ++promptEpoch, f = { ...form }; let btn = q('makePrompt'); btn.disabled = true; btn.textContent = '프롬프트 생성 중…'; try { let result = await api('/api/prompt/generate', f); if (epoch !== promptEpoch || page !== 'prompt') return; draftPrompt = result.text; render(); msg('AI 프롬프트 생성 완료') } catch (e) { if (epoch !== promptEpoch || page !== 'prompt') return; draftPrompt = detailedPrompt(f); render(); msg('AI 미연결 또는 호출 실패 · 상세 규칙 기반 프롬프트') } finally { if (epoch === promptEpoch && q('makePrompt')) { q('makePrompt').disabled = false; q('makePrompt').textContent = '프롬프트 생성' } } }); on('regeneratePrompt', 'onclick', () => q('makePrompt').click()); on('copyPromptTop', 'onclick', () => q('copyPrompt').click()); on('copyPrompt', 'onclick', async () => { try { await navigator.clipboard.writeText(draftPrompt); msg('복사 완료') } catch { msg('복사할 수 없습니다.') } }); on('savePrompt', 'onclick', () => { let title = window.prompt('프롬프트 이름', `${form.country} 고객 대상 ${form.purpose}`); if (!title?.trim()) return; try { const current = aightReadPrompts(); if (aightPromptReadError) throw new Error('기존 저장 데이터를 읽지 못했습니다.'); const next = [{ ...form, title: title.trim(), text: draftPrompt, id: crypto.randomUUID(), date: new Date().toLocaleDateString('sv-SE') }, ...current]; persist(next); msg('저장 완료 · 총 ' + savedPrompts.length + '개') } catch(e) { msg(e.message || '저장하지 못했습니다.') } }); on('promptSearch', 'oninput', e => { promptSearch = e.target.value; let pos = e.target.selectionStart; render(); q('promptSearch').focus(); q('promptSearch').setSelectionRange(pos, pos) }); document.querySelectorAll('[data-prompt-id]').forEach(b => b.onclick = () => { promptId = b.dataset.promptId; render() }); on('aightPromptBackup', 'onclick', aightExportPrompts); on('copySaved', 'onclick', () => navigator.clipboard.writeText(savedPrompts.find(p => p.id === promptId)?.text || '')); on('charText', 'oninput', e => { characterForm.text = e.target.value; q('charCount').textContent = `${characterForm.text.length} / 1000` }); on('charSaved', 'onchange', e => { characterForm.text = (savedPrompts.find(p => p.id === e.target.value)?.text || '').slice(0, 1000); render() }); on('transparent', 'onchange', e => characterForm.transparent = e.target.checked); on('makeCharacter', 'onclick', () => msg('이미지 생성 API는 아직 연결되지 않았습니다.')); on('deleteSearch', 'oninput', e => { deleteSearch = e.target.value; let pos = e.target.selectionStart; render(); q('deleteSearch').focus(); q('deleteSearch').setSelectionRange(pos, pos) }); document.querySelectorAll('[data-delete],[data-reset]').forEach(b => b.onchange = () => { let id = b.dataset.delete || b.dataset.reset; b.checked ? deleteSelection.add(id) : deleteSelection.delete(id); render() }); on('deleteAll', 'onchange', e => { deletionItems().forEach(x => e.target.checked ? deleteSelection.add(x.id) : deleteSelection.delete(x.id)); render() }); on('resetAll', 'onchange', e => { deleteSelection = new Set(e.target.checked ? ['review', 'prompt', 'character'] : []); render() }); on('deleteNow', 'onclick', async () => { if (!confirm('선택한 항목을 삭제할까요? 복구할 수 없습니다.')) return; try { if (page === 'delete-prompt') { savedPrompts = savedPrompts.filter(x => !deleteSelection.has(x.id)); persist() } else { await api('/api/manage/delete-reviews', { keys: [...deleteSelection] }); await refresh(); keys = keys.filter(k => files.some(f => f.key === k)); confirmed = []; summary = {}; insight = null } deleteSelection.clear(); render(); msg('삭제 완료') } catch (e) { msg(e.message) } }); on('resetNow', 'onclick', async () => { if (!confirm('선택한 데이터를 초기화할까요? 복구할 수 없습니다.')) return; try { if (deleteSelection.has('review')) { await refresh(); await api('/api/manage/delete-reviews', { keys: files.map(f => f.key) }); await refresh(); keys = []; selected = []; confirmed = []; summary = {}; insight = null; pending = [] } if (deleteSelection.has('prompt')) { savedPrompts = []; persist(); draftPrompt = ''; promptId = null } if (deleteSelection.has('character')) characterForm = { source: '', type: '', text: '', ratio: '', transparent: false }; deleteSelection.clear(); render(); msg('초기화 완료') } catch (e) { msg(e.message) } }) }


const rmHotels = ['아르반호텔', '라이온호텔', '하운드호텔', '레니스호텔', '덴바스타호텔']; let rmData = null, rmBusy = false; const rmMoney = n => Number(n).toLocaleString('ko-KR') + '원';
function rmPage() { let d = new Date(); d.setDate(d.getDate() + 1); let start = d.toLocaleDateString('sv-SE'); d.setDate(d.getDate() + 1); let end = d.toLocaleDateString('sv-SE'); return `<h1>호텔 요금 비교</h1><div class="two aight-rm-start"><section class="panel"><h3>조회 조건</h3><div class="rm-fields"><label>체크인<input class="field" type="date" id="rmStart" value=""></label><label>체크아웃<input class="field" type="date" id="rmEnd" value=""></label><label>투숙 인원<select class="field" id="rmAdults"><option value="" disabled selected>선택하세요</option>${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">성인 ${n}명</option>`).join('')}</select></label></div></section><section class="panel"><h3>저장된 요금 데이터</h3><div class="rm-gap"><label for="rmFile">CSV 파일</label><select class="field" id="rmFile"><option value="">파일 선택</option></select></div><button class="primary wide rm-gap" id="rmLoad">요금 비교 시작</button></section></div><p class="message rm-gap" id="rmMsg"></p><div class="section-head"><h2>요금 비교 결과</h2><a class="rm-link" id="rmDownload" hidden>CSV 다운로드</a></div><div id="rmResults">${rmResults()}</div>` }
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
function rmResults() { if (!rmData) return `<div class="three">${['수집 호텔 수', '객실명 수', '요금 데이터 수'].map(t => `<div class="metric"><p class="small">${t}</p><strong>—</strong></div>`).join('')}</div><section id="rmLowest" class="panel white rm-gap"><h3>호텔별 최저 요금</h3><p class="small rm-gap">수집 또는 파일 선택 후 결과가 표시됩니다.</p></section><section id="rmDetail" class="panel white rm-gap"><h3>객실별 상세 요금</h3><p class="small rm-gap">수집된 데이터가 없습니다.</p></section>`; let r = rmNormalizedRows(rmData.rows), rooms = r.filter(x => ['객실별 요금', '객실별 상품'].includes(x['데이터구분']) && x['객실명'] !== '객실명 미제공'); let hs = [...new Set(r.map(x => x['호텔명']))]; let mins = hs.map(h => [h, Math.min(...r.filter(x => x['호텔명'] === h && x['데이터구분'] === '호텔 최저가').map(x => x['1박요금']))]).filter(x => Number.isFinite(x[1])); mins.sort((a,b)=>a[1]-b[1]); let max = Math.max(1, ...mins.map(x => x[1])); return `<p class="aight-rm-context"><b>조회 조건</b> ${esc(r[0]?.['체크인'])} ~ ${esc(r[0]?.['체크아웃'])} / 성인 ${esc(r[0]?.['투숙인원'])}명 · 수집 당시 요금</p><nav class="aight-rm-jump" aria-label="요금 비교 결과 이동">${[["rmLowest","호텔별 최저 요금"],["rmDetail","객실별 상세 요금"],["rmPlatformSection","플랫폼별 비교"],["rmAdviceSection","가격 경쟁력 검토"]].map(([id,t])=>`<button type="button" data-aight-rm-jump="${id}">${t}</button>`).join("")}</nav><div class="three rm-gap">${[['수집 호텔 수', hs.length], ['호텔별 고유 객실명 수', new Set(rooms.map(x => x['호텔명'] + '|' + x['객실명'])).size], ['요금 데이터 수', r.length]].map(([t, n]) => `<div class="metric"><p class="small">${t}</p><strong>${n}</strong></div>`).join('')}</div><section id="rmLowest" class="panel white rm-gap"><h3>호텔별 최저 요금</h3>${mins.map(([h, p]) => `<div class="rm-bar"><span>${esc(h)}</span><div class="rm-track"><div class="rm-fill ${h === '아르반호텔' ? 'own' : ''}" style="width:${p / max * 100}%"></div></div><b>${rmMoney(p)}</b></div>`).join('')}<p class="small">객실명과 세금 조건이 다를 수 있어 참고용으로만 비교합니다.</p></section><section id="rmDetail" class="panel white rm-gap"><h3>객실별 상세 요금</h3><div class="rm-fields rm-detail-filters"><label for="rmHotelFilter">호텔<select class="field" id="rmHotelFilter"><option>전체 호텔</option>${hs.map(h => `<option>${esc(h)}</option>`).join('')}</select></label><label for="rmTypeFilter">객실 유형<select class="field" id="rmTypeFilter"><option>전체 객실</option>${[...new Set(rooms.map(x => x['객실유형']))].map(t => `<option>${esc(t)}</option>`).join('')}</select></label><label for="rmPlatformFilter">예약 플랫폼<select class="field" id="rmPlatformFilter"><option value="">전체 플랫폼</option>${[...new Set(rooms.map(x => x['예약플랫폼']).filter(Boolean))].sort().map(t => `<option>${esc(t)}</option>`).join('')}</select></label></div><div class="aight-rm-filter-meta"><span class="small" id="aightRmFilterCount" aria-live="polite"></span><button type="button" id="aightRmResetFilters">필터 초기화</button></div><div class="rm-scroll"><table class="rm-table"><thead><tr>${['호텔명', '객실명', '예약 플랫폼', '1박 요금', '세금 조건', '포함 사항'].map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody id="rmRows"></tbody></table></div></section><section id="rmPlatformSection" class="panel white rm-gap"><h3>동일 객실 예약 플랫폼별 비교</h3><div id="rmPlatformCompare" class="rm-gap"></div></section><section id="rmAdviceSection" class="panel rm-gap"><h3>객실별 가격 경쟁력 및 조정 검토</h3><div id="rmAdvice" class="small rm-gap"></div></section>` }
function rmProduct(x) { return /패키지|package|쿠폰|coupon|막걸리|casino|카지노|late check|늦은 체크인/i.test(x['객실명'] + ' ' + x['포함사항']) ? '특수 상품' : '일반 상품 추정' }
function rmGrade(n) { return [['스위트', /suite|스위트/i], ['프리미어', /premier|프리미어/i], ['디럭스', /deluxe|디럭스/i], ['슈페리어', /superior|슈페리어/i], ['스탠다드', /standard|스탠다드/i], ['스튜디오', /studio|스튜디오/i]].find(x => x[1].test(n))?.[0] || '' }
function rmIncludes(x) { try { let v = JSON.parse(x || '[]'); return Array.isArray(v) ? [...new Set(v.map(String))].filter(Boolean) : [String(v)] } catch { return x ? [String(x)] : [] } }
function rmClean(rows) { let m = new Map(); for (let x of rows) { let k = JSON.stringify([x['호텔명'], x['객실명'], x['예약플랫폼'], x['1박요금'], x['세금조건'], x['체크인'], x['체크아웃'], x['투숙인원']]); if (!m.has(k)) m.set(k, []); m.get(k).push(x) } return [...m.values()].flatMap(g => { let detailed = g.filter(x => x['데이터구분'] === '객실별 상품' && rmIncludes(x['포함사항']).length); let pool = detailed.length ? detailed : g; let seen = new Set(); return pool.filter(x => { let k = JSON.stringify([rmIncludes(x['포함사항']).sort(), x['침대정보'], x['객실수용인원']]); if (seen.has(k)) return false; seen.add(k); return true }) }) }
// Keep original platform records; aggregate only display rows with identical recorded conditions.
function rmCondition(x) { return JSON.stringify([x['호텔명'], x['객실명'], x['객실유형'], x['체크인'], x['체크아웃'], x['투숙인원'], x['세금조건'], rmIncludes(x['포함사항']).map(v => v.trim()).sort(), rmIncludes(x['침대정보']).sort(), x['객실수용인원'] ?? null ]) }
function rmMergePlatforms(rows) { let map = new Map(); for (let x of rows) { let k = JSON.stringify([rmCondition(x), Number(x['1박요금'])]); if (!map.has(k)) map.set(k, { ...x, platforms: new Set() }); map.get(k).platforms.add(x['예약플랫폼'] || '미확인') } return [...map.values()].map(x => ({ ...x, platforms: [...x.platforms].sort() })) }
function rmPlatformGroups(rows) { let map = new Map(); for (let x of rows) { let k = rmCondition(x); if (!map.has(k)) map.set(k, { sample: x, prices: new Map() }); let g = map.get(k), name = x['예약플랫폼']; if (name && (!g.prices.has(name) || g.prices.get(name) > Number(x['1박요금']))) g.prices.set(name, Number(x['1박요금'])) } return [...map.values()].filter(g => g.prices.size > 1) }
function aightOriginalRmTable() {
    let q = id => document.getElementById(id); if (!q('rmRows') || !rmData) return; let all = rmClean(rmNormalizedRows(rmData.rows).filter(x => ['객실별 요금', '객실별 상품'].includes(x['데이터구분']) && x['객실명'] && x['객실명'] !== '객실명 미제공')); let base = all.filter(x => (q('rmHotelFilter').value === '전체 호텔' || x['호텔명'] === q('rmHotelFilter').value) && (q('rmTypeFilter').value === '전체 객실' || x['객실유형'] === q('rmTypeFilter').value)); let filtered = base.filter(x => !q('rmPlatformFilter').value || x['예약플랫폼'] === q('rmPlatformFilter').value); let rows = rmMergePlatforms(filtered); const countNode=q('aightRmFilterCount'); if(countNode) countNode.textContent='표시 중인 요금 조건 '+rows.length.toLocaleString('ko-KR')+'개 / 전체 '+rmMergePlatforms(all).length.toLocaleString('ko-KR')+'개'; const reset=q('aightRmResetFilters'); if(reset) reset.onclick=()=>{['rmHotelFilter','rmTypeFilter','rmPlatformFilter'].forEach(id=>q(id).selectedIndex=0); rmTable()}; let hotels = [...new Set(rows.map(x => x['호텔명']))].sort((a, b) => a === '아르반호텔' ? -1 : b === '아르반호텔' ? 1 : a.localeCompare(b, 'ko')); q('rmRows').innerHTML = hotels.map(h => { let group = rows.filter(x => x['호텔명'] === h).sort((a, b) => a['객실명'].localeCompare(b['객실명'], 'ko') || a['1박요금'] - b['1박요금']); return `<tr class="rm-group"><td colspan="6">${esc(h)} <small>${group.length}개 요금 조건</small></td></tr>` + group.map((x, i) => `<tr><td>${i === 0 ? esc(h) : ''}</td><td>${i === 0 || group[i - 1]['객실명'] !== x['객실명'] ? `<b>${esc(x['객실명'])}</b>` : ''}</td><td><div class="rm-platform-list">${x.platforms.map(t => `<span>${esc(t)}</span>`).join('')}</div></td><td class="rm-price">${rmMoney(x['1박요금'])}</td><td>${esc(x['세금조건'] === '세금 여부 미확인' ? '미확인' : x['세금조건'])}</td><td>${esc(rmIncludes(x['포함사항']).join(' · ') || '정보 미제공')}</td></tr>`).join('') }).join('') || '<tr><td colspan="6">조건에 맞는 객실이 없습니다.</td></tr>';
    let pg = rmPlatformGroups(base).filter(g => !q('rmPlatformFilter').value || g.prices.has(q('rmPlatformFilter').value)); q('rmPlatformCompare').innerHTML = pg.length ? `<div class="rm-scroll"><table class="rm-table rm-platform-table"><thead><tr><th>호텔 / 객실</th><th>예약 조건</th><th>플랫폼별 1박 최저 요금</th><th>최고–최저 차이</th></tr></thead><tbody>${pg.map(g => { let x = g.sample, ps = [...g.prices.entries()].sort((a, b) => a[1] - b[1]); return `<tr><td><small>${esc(x['호텔명'])}</small><br><b>${esc(x['객실명'])}</b></td><td>${esc(rmIncludes(x['포함사항']).join(' · ') || '정보 미제공')}<small class="rm-room-label">${esc(x['세금조건'] || '세금 미확인')}</small></td><td>${ps.map(([n, p]) => `<div class="rm-platform-price"><span>${esc(n)}</span><b>${rmMoney(p)}</b></div>`).join('')}</td><td class="rm-price">${rmMoney(ps.at(-1)[1] - ps[0][1])}</td></tr>` }).join('')}</tbody></table></div>` : '<p class="small">동일 조건으로 비교할 수 있는 복수 플랫폼 데이터가 없습니다.</p>';
    let eligible = all.filter(x => x['객실유형'] && x['객실유형'] !== '미확인'); let groups = new Map(); for (let x of eligible.filter(x => x['호텔명'] === '아르반호텔')) { let k = JSON.stringify([x['객실명'], x['체크인'], x['체크아웃'], x['투숙인원']]); if (!groups.has(k) || groups.get(k)['1박요금'] > x['1박요금']) groups.set(k, x) } let tips = []; for (let x of groups.values()) { let same = eligible.filter(y => y['호텔명'] !== '아르반호텔' && y['객실유형'] === x['객실유형'] && y['체크인'] === x['체크인'] && y['체크아웃'] === x['체크아웃'] && y['투숙인원'] === x['투숙인원'] && !(x['세금조건'] !== '세금 여부 미확인' && y['세금조건'] !== '세금 여부 미확인' && x['세금조건'] !== y['세금조건'])); let grade = rmGrade(x['객실명']); let exact = same.filter(y => grade && rmGrade(y['객실명']) === grade); let m = exact.length ? exact : same; let prices = new Map(); for (let y of m) { let h = y['호텔명']; if (!prices.has(h) || prices.get(h)['1박요금'] > y['1박요금']) prices.set(h, y) } let candidates = [...prices.values()]; if (!candidates.length) { tips.push(`<article class="rm-advice-card"><h3>${esc(x['객실명'])}</h3><p>아르반 ${rmMoney(x['1박요금'])} · 비교 후보 없음</p><small>같은 객실 유형의 추가 요금 확보 필요</small></article>`); continue } let avg = candidates.reduce((a, y) => a + y['1박요금'], 0) / candidates.length; let diff = x['1박요금'] - avg, pct = diff / avg * 100; let sign = n => n > 0 ? '+' : ''; let tax = [x, ...candidates].some(y => y['세금조건'] === '세금 여부 미확인'); tips.push(`<article class="rm-advice-card"><div class="rm-advice-head"><h3>${esc(x['객실명'])}</h3><span class="rm-tag">${exact.length ? '등급·유형 일치' : '유형만 일치'}</span></div><div class="rm-advice-metrics"><div><small>아르반 요금</small><b>${rmMoney(x['1박요금'])}</b></div><div><small>경쟁 ${candidates.length}곳 평균</small><b>${rmMoney(Math.round(avg))}</b></div><div><small>평균 대비</small><b>${sign(diff)}${rmMoney(Math.round(diff))} (${sign(pct)}${pct.toFixed(1)}%)</b></div></div><div class="rm-candidates">${candidates.map(y => `<div><span>${esc(y['호텔명'])} · ${esc(y['객실명'])}</span><b>${rmMoney(y['1박요금'])}</b></div>`).join('')}</div><p><b>조정 검토:</b> ${pct > 10 ? '경쟁 요금보다 높음. 시설 차별점과 예약률을 확인하고 수요가 낮다면 할인 또는 혜택 추가 검토.' : pct < -10 ? '경쟁 요금보다 낮음. 점유율이 높고 수요가 충분할 경우 단계적 인상 검토.' : '경쟁 평균과 유사. 현재 요금을 유지하며 예약률과 경쟁 요금 변동 확인.'}</p><small>참고용 비교 · ${tax ? '세금 조건 미확인 포함 · ' : ''}객실 면적, 조식 및 취소 조건 별도 확인 필요</small></article>`) } q('rmAdvice').innerHTML = '<p class="small">아르반 객실별 최저 수집 요금과 경쟁 호텔별 유사 객실 최저 수집 요금의 평균을 비교합니다. 동일 등급 우선, 없으면 동일 유형을 참고합니다. ±10%는 검토 기준이며 실제 권장 판매가는 아닙니다.</p>' + (tips.join('') || '<p>비교 가능한 아르반 객실 요금이 없습니다.</p>')
}
function bindRM() {
    const q=id=>document.getElementById(id);
    const msg=t=>{if(q('rmMsg'))q('rmMsg').textContent=t;};
    const ids=['rmStart','rmEnd','rmAdults'];
    const display=()=>{
        if(page!=='rm'||!q('rmResults'))return;
        q('rmResults').innerHTML=rmResults();
        const dl=q('rmDownload');if(dl){dl.hidden=!rmData;if(rmData)dl.href='/api/rm/download/'+encodeURIComponent(rmData.name);}
        if(rmData){['rmHotelFilter','rmTypeFilter','rmPlatformFilter'].forEach(id=>{if(q(id))q(id).onchange=rmTable;});rmTable();}
        aightSetupRM();aightV4Cleanup();
    };
    const apply=()=>{
        const source=bindRM.source;
        if(!source){msg('CSV 파일을 선택하세요.');return;}
        const [start,end,adults]=ids.map(id=>q(id)?.value||'');
        if(start&&end&&end<=start){rmData=null;display();msg('체크아웃은 체크인 이후로 선택하세요.');return;}
        const rows=source.rows.filter(x=>(!start||String(x['체크인']||'').slice(0,10)===start)&&(!end||String(x['체크아웃']||'').slice(0,10)===end)&&(!adults||Number(x['투숙인원'])===Number(adults)));
        rmData=rows.length?{...source,rows}:null;display();msg(rows.length?'':'선택한 날짜와 인원의 저장된 요금이 없습니다.');
    };
    const init=async()=>{
        try{
            const list=await api('/api/rm/files');if(page!=='rm'||!q('rmFile'))return;
            if(!Array.isArray(list))throw Error('CSV 목록을 불러오지 못했습니다.');
            q('rmFile').innerHTML='<option value="">파일 선택</option>'+list.map(n=>`<option>${esc(n)}</option>`).join('');
            if(bindRM.source&&list.includes(bindRM.source.name))q('rmFile').value=bindRM.source.name;
            if(!list.length)msg('저장된 CSV 파일이 없습니다.');
        }catch(e){msg('CSV 목록을 불러오지 못했습니다. 서버 연결을 확인하세요.');}
    };
    ids.forEach(id=>{if(q(id)){q(id).disabled=false;q(id).onchange=()=>{bindRM.conditions=ids.map(k=>q(k)?.value||'');if(bindRM.source)apply();};}});
    if(bindRM.conditions)ids.forEach((id,i)=>{if(q(id))q(id).value=bindRM.conditions[i];});
    if(q('rmLoad'))q('rmLoad').onclick=async()=>{
        const file=q('rmFile')?.value;if(!file)return msg('CSV 파일을 선택하세요.');
        const b=q('rmLoad');b.disabled=true;msg('');
        try{
            const result=await api('/api/rm/result/'+encodeURIComponent(file));
            if(!Array.isArray(result.rows))throw Error('CSV 데이터 형식 오류');
            if(page!=='rm')return;
            const changed=bindRM.source?.name!==file;bindRM.source=result;
            const first=result.rows[0];
            if(changed&&first){ids.forEach((id,i)=>{const key=['체크인','체크아웃','투숙인원'][i];if(q(id))q(id).value=String(first[key]??'').slice(0,id==='rmAdults'?10:10);});bindRM.conditions=ids.map(id=>q(id)?.value||'');}
            apply();
        }catch(e){msg(e.message==='Failed to fetch'?'서버에 연결할 수 없습니다. 실행 상태를 확인하세요.':(e.message||'CSV를 불러오지 못했습니다.'));}
        finally{if(q('rmLoad'))q('rmLoad').disabled=false;}
    };
    display();init();
}


let characterLibrary = [];
try { characterLibrary = JSON.parse(localStorage.getItem('aight-characters') || '[]'); } catch {}
let characterFilter = '', characterSelected = '';
function characterLibraryPage() {
    const list = characterLibrary.filter(x => !characterFilter || characterFilter === '전체' || x.kind === characterFilter);
    const item = list.find(x => x.id === characterSelected);
    return `<h1>캐릭터 보관함</h1><div class="two extra-columns"><section class="panel extra-panel"><h3>저장된 캐릭터</h3><div class="extra-choices">${['전체','아리','루','아리 & 루'].map(k => `<button class="extra-choice ${k === characterFilter ? 'chosen' : ''}" data-character-filter="${esc(k)}">${esc(k)}</button>`).join('')}</div><div class="file-actions"><span class="small">저장된 이미지 ${list.length}개</span></div><div class="character-grid">${list.map(x => `<button class="character-tile ${x.id === characterSelected ? 'chosen' : ''}" data-character-id="${esc(x.id)}"><img src="${esc(x.src)}" alt="${esc(x.name)}"><b>${esc(x.name)}</b><small>${esc(x.kind)}</small></button>`).join('') || '<p class="small">저장된 캐릭터 이미지가 없습니다.</p>'}</div><div class="character-import"><label>캐릭터 분류 ${select('characterImportKind',['아리','루','아리 & 루'],'아리')}</label><label class="extra-choice character-upload">이미지 등록<input id="characterImport" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="small" id="characterMessage">기존 이미지 파일을 등록할 수 있습니다.</p></div></section><section class="panel extra-panel"><h3>캐릭터 상세</h3><div class="extra-preview character-preview">${item ? `<img src="${esc(item.src)}" alt="${esc(item.name)}">` : '<div>캐릭터 이미지를 선택하세요.</div>'}</div>${item ? `<p>${esc(item.name)} / ${esc(item.kind)}</p><div class="two compact"><button class="extra-choice" id="characterDownload">이미지 다운로드</button><button class="danger" id="characterDelete">이미지 삭제</button></div>` : '<button class="extra-choice" disabled>이미지 다운로드</button>'}</section></div>`;
}
function bindCharacterLibrary() {
    const q = id => document.getElementById(id);
    document.querySelectorAll('[data-character-filter]').forEach(b => b.onclick = () => { characterFilter = b.dataset.characterFilter; characterSelected = ''; render(); });
    document.querySelectorAll('[data-character-id]').forEach(b => b.onclick = () => { characterSelected = b.dataset.characterId; render(); });
    q('characterImport').onchange = e => {
        const f = e.target.files[0], kind = q('characterImportKind').value;
        if (!f) return;
        if (!['image/png','image/jpeg','image/webp'].includes(f.type)) { q('characterMessage').textContent = 'PNG, JPG, WEBP 파일만 등록할 수 있습니다.'; return; }
        const reader = new FileReader();
        reader.onload = () => {
            const item = {id: crypto.randomUUID(), name: f.name, kind, src: reader.result};
            const next = [item, ...characterLibrary];
            try { localStorage.setItem('aight-characters', JSON.stringify(next)); } catch { if(q('characterMessage')) q('characterMessage').textContent = '브라우저 저장 공간이 부족합니다.'; return; }
            characterLibrary = next; characterFilter = ''; characterSelected = item.id; if(page === 'character-library') render();
        };
        reader.readAsDataURL(f);
    };
    if(q('characterDownload')) q('characterDownload').onclick = () => { const x = characterLibrary.find(x => x.id === characterSelected); if(!x) return; const a = document.createElement('a'); a.href = x.src; a.download = x.name; a.click(); };
    if(q('characterDelete')) q('characterDelete').onclick = () => { if(!confirm('선택한 이미지를 삭제할까요?')) return; const next = characterLibrary.filter(x => x.id !== characterSelected); localStorage.setItem('aight-characters',JSON.stringify(next)); characterLibrary = next; characterSelected = ''; render(); };
}

render();

// AIGHT update event handler
document.addEventListener('click', event => {
    const btn = event.target.closest('[data-aight-rm-jump]');
    if (btn) document.getElementById(btn.dataset.aightRmJump)?.scrollIntoView({behavior:'smooth',block:'start'});
});
window.addEventListener('storage', event => {
    if (event.key === AIGHT_PROMPT_KEY || event.key === null) {
        savedPrompts = aightReadPrompts();
        if (page === 'prompt-library' || page === 'delete-prompt') render();
    }
});


// AIGHT_UPDATE_20261207_V3 — local calendar and tabbed RM.
function aightNativeCountries() {
    return [['KR','한국','🇰🇷','#e0f1f3','#076b80'],['CN','중국','🇨🇳','#f7ead8','#8b5116'],['TW','대만','🇹🇼','#e1efe7','#286b52'],['JP','일본','🇯🇵','#f6e3ea','#963b5a'],['US','미국','🇺🇸','#ece5f5','#63438d'],['RU','러시아','🇷🇺','#e3ebf6','#385b89']];
}
function aightCalToday() {
    return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function aightCalState() {
    if (!aightCalState.value) {
        const today=aightCalToday();
        aightCalState.value={year:Number(today.slice(0,4)),month:Number(today.slice(5,7)),day:today,country:'ALL',events:[],cache:new Map(),request:0,loading:false,error:''};
    }
    return aightCalState.value;
}
function aightIsCalendar() {
    const match = (entries) => Array.isArray(entries) && entries.some(entry => Array.isArray(entry) && ((entry[0]===page && /공휴일|달력|캘린더|holiday|calendar/i.test(String(entry[0])+' '+String(entry[1]))) || match(entry[2])));
    return /holiday|calendar/i.test(String(page)) || match(menus);
}
function aightCalColor(c) { return aightNativeCountries().find(x=>x[0]===c); }
function aightCalDate(y,m,d) { return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
function aightCalEvent(e, detail=false) {
    const c=aightCalColor(e.country); if(!c)return '';
    return `<${detail?'div':'span'} class="aight-holiday-event${detail?' aight-holiday-detail-row':''}" style="--holiday-bg:${c[3]};--holiday-ink:${c[4]}" title="${esc(e.name)}">${detail?`<b>${c[2]} ${c[1]}</b>`:`<span aria-hidden="true">${c[2]}</span>`}<span>${esc(e.name)}</span></${detail?'div':'span'}>`;
}
function aightCalPaint() {
    const root=document.querySelector('#aightNativeCalendar'); if(!root || !aightIsCalendar())return;
    const s=aightCalState(), cs=aightNativeCountries(), today=aightCalToday(), first=new Date(s.year,s.month-1,1).getDay(), days=new Date(s.year,s.month,0).getDate();
    const filtered=s.events.filter(e=>s.country==='ALL'||e.country===s.country);
    const cells=Array.from({length:Math.ceil((first+days)/7)*7},(_,i)=>{
        const d=i-first+1; if(d<1||d>days)return '<div class="aight-holiday-cell outside" aria-hidden="true"></div>';
        const date=aightCalDate(s.year,s.month,d), list=filtered.filter(e=>e.date===date);
        return `<button type="button" class="aight-holiday-cell ${s.day===date?'selected':''} ${date===today?'today':''} ${i%7===0?'sun':i%7===6?'sat':''}" data-aight-cal-day="${date}" aria-pressed="${s.day===date}"><span class="aight-holiday-number">${d}</span><span class="aight-holiday-items">${list.slice(0,3).map(e=>aightCalEvent(e)).join('')+(list.length>3?`<span class="aight-holiday-more">+${list.length-3}</span>`:'')}</span></button>`;
    }).join('');
    const detail=filtered.filter(e=>e.date===s.day);
    root.innerHTML=`<h1>국가별 공휴일</h1><div class="aight-holiday-filters" aria-label="국가 선택"><button type="button" class="aight-holiday-filter all ${s.country==='ALL'?'active':''}" data-aight-cal-country="ALL" aria-pressed="${s.country==='ALL'}">전체</button>${cs.map(c=>`<button type="button" class="aight-holiday-filter ${s.country===c[0]?'active':''}" data-aight-cal-country="${c[0]}" aria-pressed="${s.country===c[0]}" style="--holiday-bg:${c[3]};--holiday-ink:${c[4]}">${c[2]} ${c[1]}</button>`).join('')}</div><section class="panel aight-holiday-panel"><div class="aight-holiday-toolbar"><button type="button" class="aight-holiday-arrow" data-aight-cal-nav="-1" aria-label="이전 달" ${s.year===1900&&s.month===1?'disabled':''}>‹</button><h2>${s.year}년 ${s.month}월</h2><button type="button" class="aight-holiday-arrow" data-aight-cal-nav="1" aria-label="다음 달" ${s.year===2100&&s.month===12?'disabled':''}>›</button><button type="button" class="aight-holiday-today" data-aight-cal-nav="today">오늘</button></div>${s.error?`<p class="message" role="alert">${esc(s.error)} <button type="button" data-aight-cal-nav="retry">다시 시도</button></p>`:''}<div class="aight-holiday-grid" aria-busy="${s.loading}">${['일','월','화','수','목','금','토'].map((v,i)=>`<div class="aight-holiday-week ${i===0?'sun':i===6?'sat':''}">${v}</div>`).join('')}${cells}</div></section><section class="panel aight-holiday-detail"><div class="aight-holiday-detail-head"><h3>선택한 날짜</h3><b>${esc(s.day)}</b></div>${s.loading?'<p class="small" role="status">불러오는 중…</p>':s.error?'':detail.length?detail.map(e=>aightCalEvent(e,true)).join(''):'<p class="small">공휴일 없음</p>'}</section>`;
    root.onclick=event=>{
        const b=event.target.closest('button');if(!b)return;
        if(b.dataset.aightCalCountry){s.country=b.dataset.aightCalCountry;aightCalPaint();return;}
        if(b.dataset.aightCalDay){s.day=b.dataset.aightCalDay;aightCalPaint();return;}
        const nav=b.dataset.aightCalNav;if(!nav)return;
        if(nav==='retry'){aightCalLoad(true);return;}
        if(nav==='today'){const d=aightCalToday();s.year=Number(d.slice(0,4));s.month=Number(d.slice(5,7));s.day=d;}
        else {const d=new Date(s.year,s.month-1+Number(nav),1);if(d.getFullYear()<1900||d.getFullYear()>2100)return;s.year=d.getFullYear();s.month=d.getMonth()+1;s.day=aightCalDate(s.year,s.month,1);}
        aightCalLoad();
    };
}
async function aightCalLoad(force=false) {
    const s=aightCalState(), key=`${s.year}-${s.month}`, id=++s.request;
    s.error='';
    if(!force&&s.cache.has(key)){s.events=s.cache.get(key);s.loading=false;aightCalPaint();return;}
    s.events=[];s.loading=true;aightCalPaint();
    try {
        const response=await fetch(`/api/aight/native-holidays?year=${s.year}&month=${s.month}`);
        if(!response.ok)throw new Error('공휴일을 불러오지 못했습니다.');
        const data=await response.json();if(!Array.isArray(data.events))throw new Error('공휴일 데이터 오류');
        if(id!==s.request)return;s.events=data.events;s.cache.set(key,data.events);
    } catch(e){if(id!==s.request)return;s.error=e.message||'공휴일을 불러오지 못했습니다.';}
    finally{if(id===s.request){s.loading=false;aightCalPaint();}}
}
function aightRenderCalendar() {
    app.innerHTML=`<div class="layout">${sidebar()}<main class="content" id="aightNativeCalendar"></main></div>`;
    // Keep the existing sidebar navigation and hover styling without calling the old holiday renderer.
    document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{b.blur();go(b.dataset.go);});
    const mascot=document.querySelector('.mascot');
    document.querySelectorAll('[data-group]').forEach(e=>{e.onmouseenter=()=>{if(mascot&&e.dataset.group!=='home')mascot.src=`assets/${e.dataset.group}.webp`;};e.onmouseleave=()=>{if(mascot)mascot.src=`assets/${group()}.webp`;};});
    if(mascot){mascot.onerror=()=>{mascot.onerror=null;mascot.src='assets/settings.webp';};}
    aightCalLoad();
}
function aightV6OriginalRender() {
    if(aightIsCalendar())return aightRenderCalendar();
    const result=aightRenderOriginal(); aightV4Cleanup();
    if(page==='rm')aightSetupRM();
    return result;
}
function aightRmTabList() { return [['rmLowest','호텔별 최저가'],['rmDetail','객실별 비교'],['rmPlatformSection','플랫폼별 비교'],['rmAdviceSection','가격 경쟁력']]; }
function aightSetupRM() {
    if(page!=='rm')return;
    const root=document.querySelector('#rmResults');if(!root)return;
    const sections=aightRmTabList().map(([id,label])=>[document.getElementById(id),id,label]).filter(([el])=>el);
    if(!sections.length)return;
    const activeIds=sections.map(x=>x[1]);
    if(!activeIds.includes(aightSetupRM.selected))aightSetupRM.selected=activeIds[0];
    // Move existing filter controls, preserving their event handlers and values.
    let filters=root.querySelector('.aight-rm-shared-filters');
    if(!filters){const f=root.querySelector('.rm-detail-filters');if(f){filters=document.createElement('div');filters.className='aight-rm-shared-filters';const meta=root.querySelector('.aight-rm-filter-meta');filters.append(f);if(meta)filters.append(meta);sections[0][0].before(filters);}}
    let tabbar=root.querySelector('.aight-rm-tabs-v3');
    if(!tabbar){tabbar=document.createElement('nav');tabbar.className='aight-rm-tabs-v3';tabbar.setAttribute('aria-label','요금 비교 결과');(filters||sections[0][0]).before(tabbar);}
    const old=root.querySelector('.aight-rm-jump');if(old)old.remove();
    tabbar.innerHTML=sections.map(([,id,label])=>`<button type="button" data-aight-rm-tab="${id}" aria-pressed="${id===aightSetupRM.selected}" class="${id===aightSetupRM.selected?'active':''}">${label}</button>`).join('');
    for(const [el,id] of sections){el.hidden=id!==aightSetupRM.selected;}
    if(filters)filters.hidden=!['rmDetail','rmPlatformSection'].includes(aightSetupRM.selected);
    tabbar.onclick=e=>{const b=e.target.closest('[data-aight-rm-tab]');if(b){aightSetupRM.selected=b.dataset.aightRmTab;aightSetupRM();tabbar.querySelector(`[data-aight-rm-tab="${aightSetupRM.selected}"]`)?.focus();}};
    // Display the loaded CSV's actual stay conditions in the existing read-only fields.
    const row=rmData?.rows?.[0];
    if(rmData && Array.isArray(rmData.rows)) {
        const rows=rmNormalizedRows(rmData.rows), names=[...new Set(rows.map(x=>x['호텔명']))], mins=new Map();
        for(const x of rows){const p=Number(x['1박요금']);if(x['데이터구분']==='호텔 최저가'&&Number.isFinite(p)&&p>0&&(!mins.has(x['호텔명'])||p<mins.get(x['호텔명'])))mins.set(x['호텔명'],p);}
        const own=mins.get('아르반호텔'), other=[...mins].filter(([h])=>h!=='아르반호텔').map(([,p])=>p), avg=other.length?other.reduce((a,b)=>a+b,0)/other.length:null;
        const metrics=root.querySelector('.three');
        if(metrics){metrics.innerHTML=[['수집 호텔',names.length+'개'],['아르반 최저가',own==null?'—':rmMoney(own)],['경쟁 호텔 최저가 평균',avg==null?'—':rmMoney(Math.round(avg))]].map(([label,value])=>`<div class="metric"><p class="small">${label}</p><strong>${value}</strong></div>`).join('');}
        let counts=root.querySelector('.aight-rm-subcounts');if(!counts){counts=document.createElement('p');counts.className='aight-rm-subcounts';metrics?.after(counts);}
        const rooms=rows.filter(x=>['객실별 요금','객실별 상품'].includes(x['데이터구분'])&&x['객실명']&&x['객실명']!=='객실명 미제공');
        counts.textContent=`객실 ${new Set(rooms.map(x=>x['호텔명']+'|'+x['객실명'])).size.toLocaleString('ko-KR')}개 · 요금 데이터 ${rows.length.toLocaleString('ko-KR')}개 · 평균 산출 경쟁 호텔 ${other.length}개`;
    }

}


// AIGHT_UPDATE_20261207_V4
function aightCompareGroups(rows) {
    const groups = new Map();
    for (const x of rows) {
        const price=Number(x['1박요금']);
        if (!Number.isFinite(price)||price<=0||!x['호텔명']) continue;
        const grade=rmGrade(x['객실명']||'');
        const type=x['객실유형']||'미확인';
        // Unknown types must not be silently matched with other hotels.
        const unknown=/미확인|기타|미분류/.test(type);
        const key=JSON.stringify([type,grade,x['체크인'],x['체크아웃'],x['투숙인원'],unknown?x['호텔명']+' '+x['객실명']:'']);
        if(!groups.has(key))groups.set(key,{type,grade,rows:[]});
        groups.get(key).rows.push(x);
    }
    return [...groups.values()].sort((a,b)=>Number(!a.rows.some(x=>x['호텔명']==='아르반호텔'))-Number(!b.rows.some(x=>x['호텔명']==='아르반호텔'))||a.type.localeCompare(b.type,'ko')||a.grade.localeCompare(b.grade,'ko'));
}
function aightOfferCategory(x){
    const info=rmIncludes(x['포함사항']).join(' ');
    if(/조식\s*(불포함|미포함)|without breakfast|breakfast not included/i.test(info))return '조식 불포함';
    if(/조식\s*포함|breakfast included|free breakfast|조식 제공/i.test(info))return '조식 포함';
    return '조식 미표기';
}
function aightBest(rows){return rows.length?Math.min(...rows.map(x=>Number(x['1박요금']))):null;}
function aightLegacyHotelMatrixV7(g,hotels,platformMode=false){
    const byHotel=hotels.map(h=>g.rows.filter(x=>x['호텔명']===h));
    const best=byHotel.map(aightBest);
    const priceCell=p=>p==null?'—':`<strong class="aight-matrix-price">${rmMoney(p)}</strong>`;
    const row=(title,cells)=>`<tr><th scope="row">${title}</th>${cells.map((v,i)=>`<td class="${hotels[i]==='아르반호텔'?'own':''}">${v}</td>`).join('')}</tr>`;
    const list=(rows,key)=>[...new Set(rows.map(x=>x[key]).filter(Boolean))].map(esc).join('<br>')||'—';
    const platformRows=[...new Set(g.rows.map(x=>x['예약플랫폼']).filter(Boolean))].sort();
    const cats=['조식 미표기','조식 불포함','조식 포함'].filter(c=>g.rows.some(x=>aightOfferCategory(x)===c));
    return `<section class="aight-matrix-card"><h3>${esc([g.grade,g.type].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(' · '))}</h3><table class="aight-matrix"><colgroup><col style="width:14%">${hotels.map(()=>'<col>').join('')}</colgroup><thead><tr><th>비교 항목</th>${hotels.map(h=>`<th scope="col" class="${h==='아르반호텔'?'own':''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${row('객실명',byHotel.map(rs=>list(rs,'객실명')))}${row('1박 최저가',best.map(priceCell))}${platformMode?platformRows.map(p=>row(esc(p),byHotel.map(rs=>priceCell(aightBest(rs.filter(x=>x['예약플랫폼']===p)))))).join(''):cats.map(c=>row(c,byHotel.map(rs=>priceCell(aightBest(rs.filter(x=>aightOfferCategory(x)===c)))))).join('')}${row('최저가 플랫폼',byHotel.map((rs,i)=>list(rs.filter(x=>Number(x['1박요금'])===best[i]),'예약플랫폼')))}${row('세금 조건',byHotel.map((rs,i)=>list(rs.filter(x=>Number(x['1박요금'])===best[i]),'세금조건')))}${row('아르반 최저가 대비',best.map((p,i)=>{const a=best[hotels.indexOf('아르반호텔')];return p==null||a==null?'—':hotels[i]==='아르반호텔'?'기준':`${p>a?'+':p<a?'−':''}${rmMoney(Math.abs(p-a))}`;}))}${row('예약 상세',byHotel.map(rs=>rs.length?`<details><summary>${rs.length}개 상품</summary>${rmMergePlatforms(rs).sort((a,b)=>a['1박요금']-b['1박요금']).map(x=>`<div class="aight-offer"><b>${esc(x['객실명'])}</b><br>${esc(x.platforms.join(' · '))}<br><strong>${rmMoney(x['1박요금'])}</strong><br>${esc(x['세금조건']||'미확인')}<br>${esc(rmIncludes(x['포함사항']).join(' · ')||'—')}</div>`).join('')}</details>`:'—'))}</tbody></table></section>`;
}
function aightRenderMatrices(){
    if(page!=='rm'||!rmData)return;
    const q=id=>document.getElementById(id);
    const hf=q('rmHotelFilter'),tf=q('rmTypeFilter'),pl=q('rmPlatformFilter');
    if(!hf||!tf||!pl)return;
    const raw=rmClean(rmNormalizedRows(rmData.rows).filter(x=>['객실별 요금','객실별 상품'].includes(x['데이터구분'])&&x['객실명']&&x['객실명']!=='객실명 미제공'));
    const rows=raw.filter(x=>(hf.value==='전체 호텔'||x['호텔명']===hf.value||x['호텔명']==='아르반호텔')&&(tf.value==='전체 객실'||x['객실유형']===tf.value)&&(!pl.value||x['예약플랫폼']===pl.value));
    const hotels=['아르반호텔','덴바스타호텔','라이온호텔','레니스호텔','하운드호텔'];
    const groups=aightCompareGroups(rows);
    let dest=q('aightHotelMatrices');
    if(!dest){dest=document.createElement('div');dest.id='aightHotelMatrices';const old=q('rmRows')?.closest('.rm-scroll');if(old){old.hidden=true;old.after(dest);}else q('rmDetail')?.append(dest);}
    if(dest)dest.innerHTML=groups.map(g=>aightHotelMatrix(g,hotels)).join('')||'<p class="small">비교 가능한 객실이 없습니다.</p>';
    const plat=q('rmPlatformCompare');if(plat)plat.innerHTML=groups.map(g=>aightHotelMatrix(g,hotels,true)).join('')||'<p class="small">비교 가능한 객실이 없습니다.</p>';
    const count=q('aightRmFilterCount');if(count)count.textContent=`객실 유형 ${groups.length}개`;
}
function aightV4Cleanup(){
    const root=document.querySelector('.content');if(!root)return;
    const remove=/^(?:4 MiB는 AIGHT|현재 브라우저에 저장된 데이터 기준|선택한 CSV의 투숙 조건|객실명과 세금 조건이 다를 수 있어|동일 객실과 예약 조건 기준|동일하게 기록된 예약 조건 기준|아르반호텔 전체 객실 기준|아르반 객실별 최저 수집 요금과|서비스 환경 및 데이터 관리$|관리할 항목을 선택하세요|삭제할 (?:프롬프트|파일)을 선택하세요|초기화할 데이터 항목을 선택하세요|기존 이미지 파일을 등록할 수 있습니다|참고용 비교 ·)/;
    root.querySelectorAll('p.small').forEach(el=>{if(remove.test(el.textContent.trim())&&el.id!=='characterMessage')el.remove();});
    // Keep live status targets, error messages, and destructive-action warnings.
    const cm=root.querySelector('#characterMessage');if(cm?.textContent.trim()==='기존 이미지 파일을 등록할 수 있습니다.')cm.textContent='';
    root.querySelectorAll('.extra-preview:not(.has-content) small').forEach(el=>el.remove());
    if(page==='rm')aightRenderMatrices();
}

function rmTable(){aightOriginalRmTable();aightV4Cleanup();}

// AIGHT_UPDATE_20261207_V5


// AIGHT_UPDATE_20261208_V6
function aightV6Language(country) {
    const map = {'중국':'중국어 간체','대만':'중국어 번체','영어권':'영어','미국':'영어','러시아':'러시아어','일본':'일본어','한국':'한국어','기타':'한국어'};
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
        arrow.setAttribute('aria-hidden','true');
        if (btn.classList.contains('active')) btn.setAttribute('aria-current','page');
        else btn.removeAttribute('aria-current');
    });
    // Mouse clicks should never leave a focus-driven menu open.
    nav.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse') return;
        const button=e.target.closest('button');
        if(button) button.addEventListener('pointerup',()=>button.blur(),{once:true});
    });
    nav.querySelectorAll('.fly').forEach(fly => {
        const parent=fly.parentElement;
        const position=()=>{
            fly.style.top=''; fly.style.left=''; fly.style.right='';
            if(!fly.getClientRects().length) return;
            const rect=fly.getBoundingClientRect();
            const rootPx=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
            const bottom=Math.max(0,rect.bottom-window.innerHeight+8);
            if(bottom) fly.style.top=`${(parent.classList.contains('sub-item')?-.35*rootPx:0)-bottom}px`;
            if(rect.right>window.innerWidth-8){
                fly.style.left='auto';fly.style.right='calc(100% + .5rem)';
                if(fly.getBoundingClientRect().left<8){fly.style.right='auto';fly.style.left=`${Math.max(8,parent.getBoundingClientRect().left)-parent.getBoundingClientRect().left}px`;}
            }
        };
        parent.addEventListener('pointerenter',position);
        parent.addEventListener('focusin',position);
    });
}
function aightV6BindPrompt() {
    if(page!=='prompt')return;
    const q=id=>document.getElementById(id), button=q('makePrompt');
    if(!button)return;
    const country=q('country');
    if(country && country.value)form.country=country.value;
    form.language=aightV6Language(form.country);
    if(country)country.onchange=e=>{
        form.country=e.target.value;
        form.language=aightV6Language(form.country);
        draftPrompt='';promptEpoch++;render();
    };
    // Replace the old validation, which required a removed language selector.
    button.onclick=async()=>{
        const message=t=>{const node=q('extraMsg');if(node)node.textContent=t;};
        const chosen=(key)=>document.querySelector(`[data-choice="${key}"].chosen`)?.dataset.value;
        const f={...form,channel:chosen('channel')||form.channel,country:country?.value||form.country,purpose:chosen('purpose')||form.purpose,keywords:q('keywords')?.value??form.keywords};
        f.language=aightV6Language(f.country);
        f.keywords=String(f.keywords||'').trim();
        if(!f.channel||!f.country||!f.language||!f.purpose)return message('콘텐츠 유형, 타깃 국가, 홍보 목적을 선택하세요.');
        if(!f.keywords)return message('핵심 키워드를 입력하세요.');
        Object.assign(form,f);
        const epoch=++promptEpoch;
        button.disabled=true;button.textContent='프롬프트 생성 중…';message('');
        let text='', fallback=false;
        try{
            const result=await api('/api/prompt/generate',f);
            if(typeof result?.text!=='string'||!result.text.trim())throw Error('빈 생성 결과');
            text=result.text;
        }catch(e){
            try{text=detailedPrompt(f);fallback=true;}
            catch(err){if(epoch===promptEpoch&&page==='prompt')message('프롬프트 생성 실패: '+(err.message||'오류'));}
        }finally{
            if(epoch===promptEpoch&&page==='prompt'){
                if(text){draftPrompt=text;render();message(fallback?'규칙 기반 프롬프트 생성 완료 (AI 연결 실패)':'프롬프트 생성 완료');}
                const b=q('makePrompt');if(b){b.disabled=false;b.textContent='프롬프트 생성';}
            }
        }
    };
    if(q('regeneratePrompt'))q('regeneratePrompt').onclick=()=>q('makePrompt')?.click();
}
function aightV6ResetItems(){return [['review','리뷰 데이터','리뷰 CSV 파일 및 분석 결과'],['rm','호텔 요금 데이터','요금 CSV, 원본 JSON 및 분석 결과'],['prompt','프롬프트 데이터','저장된 프롬프트'],['character','캐릭터 데이터','저장된 캐릭터 이미지']];}
function aightV6ResetPage(){
    const items=aightV6ResetItems();
    return `<h1>데이터 초기화</h1><section class="panel extra-manage reset-panel"><h3>데이터 관리</h3><div class="extra-list">${items.map(([id,title,desc])=>`<label class="extra-record"><input type="checkbox" data-reset="${id}" ${deleteSelection.has(id)?'checked':''}><span><b>${title}</b><small>${desc}</small></span></label>`).join('')}</div><div class="file-actions"><label class="extra-check"><input id="resetAll" type="checkbox" ${items.every(x=>deleteSelection.has(x[0]))?'checked':''}>전체 데이터 선택</label><button class="danger" id="resetNow" ${deleteSelection.size?'':'disabled'}>선택 데이터 초기화</button></div><div class="message" id="extraMsg" role="status"></div></section><section class="panel white reset-notice"><h3>초기화 전 확인 사항</h3><p class="small">선택한 파일과 저장 데이터는 삭제 후 복구할 수 없습니다.<br>기본 캐릭터 이미지와 시스템 설정은 유지됩니다.</p></section>`;
}
function aightV6BindReset(){
    if(page!=='reset')return;
    const q=id=>document.getElementById(id), all=q('resetAll'), button=q('resetNow');
    const items=aightV6ResetItems(), ids=items.map(x=>x[0]);
    if(!button||!all)return;
    all.onchange=e=>{deleteSelection=new Set(e.target.checked?ids:[]);render();};
    document.querySelectorAll('[data-reset]').forEach(b=>b.onchange=()=>{b.checked?deleteSelection.add(b.dataset.reset):deleteSelection.delete(b.dataset.reset);render();});
    button.onclick=async()=>{
        if(aightV6BindReset.busy)return;
        const chosen=ids.filter(id=>deleteSelection.has(id));
        if(!chosen.length)return;
        const labels=chosen.map(id=>items.find(x=>x[0]===id)[1]);
        if(!confirm(labels.join(', ')+'을(를) 삭제할까요? 삭제한 파일과 데이터는 복구할 수 없습니다.'))return;
        aightV6BindReset.busy=true;button.disabled=true;
        document.querySelectorAll('[data-reset],#resetAll').forEach(e=>e.disabled=true);
        const msg=q('extraMsg');if(msg)msg.textContent='초기화 중…';
        const done=[], failed=[];
        const addFailure=(id,error)=>failed.push(`${items.find(x=>x[0]===id)[1]}: ${error}`);
        try{
            const server=chosen.filter(id=>id==='review'||id==='rm');
            if(server.length){
                try{
                    const response=await api('/api/manage/reset-data',{categories:server});
                    for(const id of server){
                        const result=response?.results?.[id];
                        if(result?.ok){done.push(id);}
                        else addFailure(id,result?`남은 파일 ${result.remaining??'?'}개`:'서버 응답 오류');
                    }
                    if(server.includes('review')){
                        seq++;keys=[];selected=[];confirmed=[];summary={};insight=null;pending=[];files=[];
                        try{await refresh();}catch(e){if(done.includes('review')){failed.push('리뷰 목록 갱신 실패');}}
                    }
                    if(server.includes('rm')){
                        rmData=null;bindRM.source=null;bindRM.conditions=null;aightSetupRM.selected='rmLowest';
                    }
                }catch(e){for(const id of server)addFailure(id,e.message||'서버 연결 실패');}
            }
            if(chosen.includes('prompt')){
                try{
                    localStorage.removeItem('aight-prompts');
                    if(localStorage.getItem('aight-prompts')!==null)throw Error('저장소 삭제 실패');
                    savedPrompts=[];aightPromptReadError=false;draftPrompt='';promptId=null;promptEpoch++;
                    done.push('prompt');
                }catch(e){addFailure('prompt',e.message||'저장소 삭제 실패');}
            }
            if(chosen.includes('character')){
                try{
                    localStorage.removeItem('aight-characters');
                    if(localStorage.getItem('aight-characters')!==null)throw Error('저장소 삭제 실패');
                    characterLibrary=[];characterSelected='';characterFilter='전체';
                    characterForm={source:'새 프롬프트 작성',type:'엽서 제작',text:'',ratio:'1 : 1',transparent:false};
                    done.push('character');
                }catch(e){addFailure('character',e.message||'저장소 삭제 실패');}
            }
            for(const id of done)deleteSelection.delete(id);
        }finally{
            aightV6BindReset.busy=false;
            if(page==='reset'){
                render();const output=q('extraMsg');
                if(output)output.textContent=failed.length?(done.length?'일부 초기화 완료\n':'초기화 실패\n')+failed.join('\n'):'초기화 완료';
            }
        }
    };
}
function bindExtra(){
    aightV6OriginalBindExtra();
    aightV6BindPrompt();
    aightV6BindReset();
}
function resetPage(){return aightV6ResetPage();}
function render(){
    const result=aightV6OriginalRender();
    aightV6Sidebar();
    return result;
}



// AIGHT_UPDATE_20261208_V7
function aightHotelCardsV7(g, hotels, platformMode=false){
    const title=[g.grade,g.type].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(' · ');
    const byHotel=hotels.map(h=>g.rows.filter(x=>x['호텔명']===h));
    const best=byHotel.map(aightBest), base=best[hotels.indexOf('아르반호텔')];
    const difference=p=>p==null||base==null?'—':`${p>base?'+':p<base?'−':''}${rmMoney(Math.abs(p-base))}`;
    return `<section class="aight-v7-group"><h3>${esc(title)}</h3><div class="aight-v7-grid">${hotels.map((h,i)=>{
        const rs=byHotel[i], p=best[i], own=h==='아르반호텔';
        const offers=rmMergePlatforms(rs).sort((a,b)=>Number(a['1박요금'])-Number(b['1박요금']));
        const taxes=rs.filter(x=>Number(x['1박요금'])===p).map(x=>x['세금조건']||'미확인');
        const baseTaxes=(byHotel[hotels.indexOf('아르반호텔')]||[]).filter(x=>Number(x['1박요금'])===base).map(x=>x['세금조건']||'미확인');
        const differentTax=!own&&p!=null&&base!=null&&!taxes.some(t=>baseTaxes.includes(t))&&taxes.some(t=>/포함|별도/.test(t))&&baseTaxes.some(t=>/포함|별도/.test(t));
        return `<article class="aight-v7-hotel ${own?'own':''}"><h4>${esc(h)}</h4><div class="aight-v7-price"><span>1박 최저가</span><strong>${p==null?'—':rmMoney(p)}</strong></div><div class="aight-v7-diff"><span>${own?'기준 호텔':'아르반 대비'}</span><b class="${!own&&p!=null&&base!=null?p<base?'lower':p>base?'higher':'':''}">${own?(p==null?'—':'비교 기준'):difference(p)}${differentTax?'<sup title="세금 조건이 다른 요금입니다">*</sup>':''}</b></div>${rs.length?`<details class="aight-v7-detail"><summary>상세보기</summary><div class="aight-v7-offers">${offers.map(x=>`<div class="aight-v7-offer"><b>${esc(x['객실명'])}</b><strong>${rmMoney(x['1박요금'])}</strong><span>${esc(x.platforms.join(' · '))}</span>${x['세금조건']?`<small>${esc(x['세금조건'])}</small>`:''}${rmIncludes(x['포함사항']).length?`<small>${esc(rmIncludes(x['포함사항']).join(' · '))}</small>`:''}</div>`).join('')}</div></details>`:'<div class="aight-v7-empty">데이터 없음</div>'}</article>`;
    }).join('')}</div>${platformMode?`<div class="aight-v7-platforms">${[...new Set(g.rows.map(x=>x['예약플랫폼']).filter(Boolean))].sort().map(p=>`<div class="aight-v7-platform"><b>${esc(p)}</b><div class="aight-v7-grid">${hotels.map((h,i)=>{const n=aightBest(byHotel[i].filter(x=>x['예약플랫폼']===p));return `<div><span>${esc(h)}</span><strong>${n==null?'—':rmMoney(n)}</strong></div>`;}).join('')}</div></div>`).join('')}</div>`:''}</section>`;
}

function aightHotelMatrix(g,hotels,platformMode=false){return aightHotelCardsV7(g,hotels,platformMode);}
