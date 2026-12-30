"""AIGHT Apify integration (V30 - Per-request header token, no credentials persisted)."""
import csv, io, json, math, os, threading, time, re
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel
from . import review_service as rs
from .rm_web import F as RM_ROOT

router = APIRouter(prefix='/api/apify')
ROOT = rs.ROOT.parent
STATE = ROOT / 'apify_review_state.json'
FALLBACK_TOKEN = None
LOCK = threading.Lock()
KST = timezone(timedelta(hours=9))
MOCK_MODE = os.environ.get('AIGHT_MOCK_APIFY', '0') == '1'

NAMES = ('Google Maps', 'Tripadvisor', 'Trip.com')
CONFIG = {
    'Google Maps': ('compass~google-maps-reviews-scraper', 50, .15, 'google'),
    'Tripadvisor': ('maxcopell~tripadvisor-reviews', 50, .15, 'tripadvisor'),
    'Trip.com': ('Y60CBfEPblopOe9P3', 50, .15, 'trip'),
}
HOTEL_SLUGS = {
    '아르반호텔': 'arban',
    '덴바스타호텔': 'a-plus-motel-busan',
    '라이온호텔': 'lion',
    '레니스호텔': 'lenith-seo-myeon',
    '하운드호텔': 'hound',
    '부산비즈니스호텔': 'busan-business-busan',
}
REVIEW_COLUMNS = ['리뷰 ID', '작성일', '평점', '리뷰 원문', '리뷰 번역문', '출처']
RM_COLUMNS = ['호텔명', '객실명', '1박요금', '체크인', '체크아웃', '인원', '출처', '데이터구분', '총요금', '통화', '조회일시']

def configure(token):
    global FALLBACK_TOKEN
    FALLBACK_TOKEN = token

def resolve_token(header_token):
    t = (header_token or '').strip() or (FALLBACK_TOKEN or '').strip()
    return t or None

def fail(message):
    raise HTTPException(400, message)

def request(path, token, payload=None):
    if not token:
        fail('Apify 토큰을 먼저 연결하세요.')
    req = Request(
        'https://api.apify.com/v2/' + path,
        data=None if payload is None else json.dumps(payload).encode(),
        headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'}
    )
    try:
        with urlopen(req, timeout=45) as response:
            return json.load(response)
    except HTTPError as e:
        if e.code in (401, 403):
            fail('Apify 토큰 또는 권한을 확인하세요.')
        if e.code == 402:
            fail('Apify 크레딧 또는 사용 한도 초과.')
        fail('Apify 응답 오류 (HTTP ' + str(e.code) + '). Runs에서 실행 상태를 확인하세요.')
    except (URLError, TimeoutError, ValueError):
        fail('Apify 연결 오류. Runs에서 기존 실행 상태를 먼저 확인하세요.')

def budget(token, require_idle=False):
    if MOCK_MODE:
        return 5.0
    d = request('users/me/limits', token)['data']
    try:
        ceiling = min(5.0, float(d['limits']['maxMonthlyUsageUsd']))
        used = float(d['current']['monthlyUsageUsd'])
        if not math.isfinite(used) or not math.isfinite(ceiling):
            raise ValueError()
        if require_idle and int(d['current']['activeActorJobCount']) > 0:
            fail('Apify에서 다른 작업이 실행 중입니다. 완료 후 다시 시도하세요.')
        return max(0, ceiling - used)
    except (KeyError, TypeError, ValueError):
        fail('Apify 월 사용량을 확인할 수 없어 수집을 중단했습니다.')

def credit(token):
    if not token and not MOCK_MODE:
        return None
    if MOCK_MODE:
        return 250
    try:
        import json, urllib.request
        url = f"https://serpapi.com/account.json?api_key={token.strip()}"
        with urllib.request.urlopen(url, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        left = data.get("total_searches_left")
        if left is None:
            left = data.get("plan_searches_left")
        return int(left) if left is not None else None
    except Exception:
        return None

def mock_reviews(actor, cutoff):
    new_day = (cutoff + timedelta(days=2)).isoformat() if cutoff else '2026-12-05'
    old_day = (cutoff - timedelta(days=2)).isoformat() if cutoff else '2026-11-01'
    if actor == 'compass~google-maps-reviews-scraper':
        return [
            {'title': 'Arban Hotel Busan', 'reviewId': 'mock_gm_new_1', 'publishedAtDate': new_day, 'stars': 5, 'text': '가상 신규 구글 리뷰입니다.', 'textTranslated': ''},
            {'title': 'Arban Hotel Busan', 'reviewId': 'mock_gm_old_1', 'publishedAtDate': old_day, 'stars': 4, 'text': '기준일 이전 리뷰(제외 대상).', 'textTranslated': ''},
        ]
    if actor == 'maxcopell~tripadvisor-reviews':
        return [
            {'id': 'mock_ta_new_1', 'publishedDate': new_day, 'rating': 4, 'text': '가상 신규 트립어드바이저 리뷰입니다.'},
            {'id': 'mock_ta_old_1', 'publishedDate': old_day, 'rating': 3, 'text': '기준일 이전 리뷰(제외 대상).'},
        ]
    return [
        {'id': 'mock_trip_new_1', 'createDate': new_day, 'rating': 9, 'content': '가상 신규 트립닷컴 리뷰입니다.', 'translatedContent': ''},
        {'id': 'mock_trip_old_1', 'createDate': old_day, 'rating': 8, 'content': '기준일 이전 리뷰(제외 대상).', 'translatedContent': ''},
    ]

def run(actor, inputs, cap, token, limit=50, cutoff=None):
    if MOCK_MODE:
        return mock_reviews(actor, cutoff)[:limit], False
    remaining = budget(token, True)
    if remaining < cap + .03:
        fail('잔여 크레딧 부족: 해당 수집은 실행하지 않았습니다.')
    query = urlencode({'maxTotalChargeUsd': cap, 'timeout': 300})
    job = request('acts/' + actor + '/runs?' + query, token, inputs)['data']
    deadline = time.monotonic() + 330
    while job.get('status') not in ('SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'):
        if time.monotonic() > deadline:
            fail('실행 확인 시간 초과. Apify Runs에서 확인하세요.')
        time.sleep(3)
        job = request('actor-runs/' + job['id'], token)['data']
    if job['status'] != 'SUCCEEDED':
        fail('Apify 실행 미완료: ' + job['status'] + '. Runs 확인 필요.')
    data = request('datasets/' + job['defaultDatasetId'] + '/items?clean=true&limit=' + str(limit), token)
    if not isinstance(data, list):
        fail('수집 결과 형식 오류.')
    cost = job.get('usageTotalUsd')
    try:
        capped = cost is not None and float(cost) >= cap - .002
    except (TypeError, ValueError):
        capped = False
    return data[:limit], capped

def timestamp():
    return datetime.now(KST).isoformat(timespec='seconds')

def read_state():
    if not STATE.exists():
        return {}
    try:
        data = json.loads(STATE.read_text(encoding='utf-8'))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}

def atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_bytes(data)
    temp.replace(path)

def csv_bytes(rows, fields):
    out = io.StringIO(newline='')
    w = csv.DictWriter(out, fieldnames=fields, extrasaction='ignore')
    w.writeheader()
    w.writerows(rows)
    return out.getvalue().encode('utf-8-sig')

def day(value):
    try:
        if isinstance(value, (int, float)):
            return datetime.fromtimestamp(value / (1000 if value > 10**11 else 1), timezone.utc).date()
        v = str(value or '').strip()
        if v.isdigit() and len(v) in (10, 13):
            return day(int(v))
        return date.fromisoformat(v[:10])
    except (ValueError, TypeError, OverflowError, OSError):
        return None

def clean_id(value):
    if value is None:
        return ''
    s = str(value).strip()
    return s[:-2] if re.fullmatch(r'\d+\.0', s) else s

def normalize(name, item):
    if name == 'Google Maps':
        title = str(item.get('title') or '').lower()
        if title and 'arban' not in title and '아르반' not in title:
            return None
        ident, d, r, text, translated = (item.get(k) for k in ('reviewId', 'publishedAtDate', 'stars', 'text', 'textTranslated'))
    elif name == 'Tripadvisor':
        ident, d, r, text = (item.get(k) for k in ('id', 'publishedDate', 'rating', 'text'))
        translated = ''
    else:
        ident = item.get('id') or item.get('reviewId') or item.get('commentId')
        d = item.get('createDate') or item.get('publishedDate') or item.get('date') or item.get('postDate')
        r = item.get('rating') if item.get('rating') is not None else item.get('score')
        text = item.get('content') or item.get('text') or ''
        translated = item.get('translatedContent') or item.get('textTranslated') or ''
    ident = clean_id(ident)
    dt = day(d)
    try:
        rating = float(r) / (2 if name == 'Trip.com' else 1)
    except (ValueError, TypeError):
        rating = 0
    if not ident or not dt or not 1 <= rating <= 5:
        return None
    return {
        '리뷰 ID': ident,
        '작성일': dt.isoformat(),
        '평점': rating,
        '리뷰 원문': text if isinstance(text, str) else '',
        '리뷰 번역문': translated if isinstance(translated, str) else '',
        '출처': name,
    }

def review_input(name, limit):
    limit = min(int(limit), 50)
    if name == 'Google Maps':
        return {
            'language': 'en',
            'maxReviews': limit,
            'personalData': False,
            'reviewsSort': 'newest',
            'startUrls': [{'url': 'https://www.google.com/maps/search/Arban+Hotel+Busan'}],
        }
    if name == 'Tripadvisor':
        return {
            'disableMachineTranslations': True,
            'maxItemsPerQuery': limit,
            'reviewRatings': ['ALL_REVIEW_RATINGS'],
            'reviewsLanguages': ['ALL_REVIEW_LANGUAGES'],
            'scrapeReviewerInfo': False,
            'startUrls': [{'url': 'https://www.tripadvisor.com/Hotel_Review-g297884-d9731832-Reviews-Arban_Hotel-Busan.html'}],
        }
    return {
        'includeHotelInsights': False,
        'onlyWithMedia': False,
        'startUrls': [{'url': 'https://www.trip.com/hotels/busan-hotel-detail-4396607/arban-hotel/'}],
    }

def history(name, records):
    ids = set()
    dates = []
    for _, frame in records.values():
        for row in frame.to_dict('records'):
            if row.get('출처') != name:
                continue
            ident = clean_id(row.get('리뷰 ID'))
            if ident:
                ids.add(ident)
            d = day(row.get('작성일'))
            if d:
                dates.append(d)
    return ids, max(dates, default=None)

def save_reviews(name, rows):
    stamp = datetime.now(KST).strftime('%Y%m%d_%H%M%S_%f')
    filename = 'arban_' + CONFIG[name][3] + '_' + stamp + '.csv'
    raw = csv_bytes(rows, REVIEW_COLUMNS)
    frame = rs.prepare(raw, filename)
    if len(frame) != len(rows):
        fail('리뷰 ID 변환 오류.')
    frame['리뷰 ID'] = [r['리뷰 ID'] for r in rows]
    key = 'apify_' + CONFIG[name][3] + '_' + stamp
    content = {
        'name': filename,
        'language_version': rs.LANG_VERSION,
        'rows': json.loads(frame.to_json(orient='records', force_ascii=False)),
    }
    atomic(ROOT.parent / 'reviews' / filename, raw)
    atomic(rs.ROOT / (key + '.json'), json.dumps(content, ensure_ascii=False).encode('utf-8'))
    return key

@router.get('/status')
def status(x_aight_apify_token: str | None = Header(default=None), x_aight_serpapi_token: str | None = Header(default=None)):
    x_aight_apify_token = x_aight_serpapi_token or x_aight_apify_token
    state = read_state()
    token = resolve_token(x_aight_apify_token)
    return {'credit': credit(token), 'platforms': {n: state.get(n, {}) for n in NAMES}, 'keys': list(rs.records())}

def serp_key(header_token):
    return (header_token or '').strip()

def serp_request(**params):
    req = Request('https://serpapi.com/search.json?' + urlencode(params))
    try:
        with urlopen(req, timeout=45) as resp:
            return json.load(resp)
    except HTTPError as e:
        fail('SerpApi 응답 오류 (HTTP ' + str(e.code) + '). API 키와 잔여 횟수를 확인하세요.')
    except (URLError, TimeoutError, ValueError):
        fail('SerpApi 연결 오류.')

@router.post('/review')
def reviews(x_aight_apify_token: str | None = Header(default=None), x_aight_serpapi_token: str | None = Header(default=None)):
    x_aight_apify_token = x_aight_serpapi_token or x_aight_apify_token
    key = serp_key(x_aight_apify_token)
    if not key:
        fail('본인 SerpApi API 키를 먼저 입력하고 연결하세요.')
    if not LOCK.acquire(False):
        fail('다른 수집 진행 중입니다.')
    try:
        state = read_state()
        items = rs.records()
        notices = []
        succeeded = 0
        for name in ('Google Maps', 'Tripadvisor', 'Trip.com'):
            old = state.get(name, {})
            ids, latest = history(name, items)
            baseline = day(old.get('watermark')) if old.get('watermark') and ids else latest
            cutoff = baseline - timedelta(days=1) if baseline else None
            try:
                converted = []
                if name == 'Google Maps':
                    place_res = serp_request(engine='google_maps', q='Arban Hotel Busan', hl='en', gl='kr', api_key=key)
                    place_id = (place_res.get('place_results') or {}).get('data_id')
                    if not place_id and place_res.get('local_results'):
                        place_id = place_res['local_results'][0].get('data_id')
                    if not place_id:
                        fail('Google Maps 호텔 ID를 찾지 못했습니다.')
                    rev_res = serp_request(engine='google_maps_reviews', data_id=place_id, sort_by='newestFirst', hl='en', api_key=key)
                    for x in (rev_res.get('reviews') or []):
                        ident = clean_id(x.get('review_id'))
                        dt = day(x.get('iso_date') or x.get('iso_date_of_last_edit'))
                        rating = float(x.get('rating') or 0)
                        txt = x.get('snippet') or (x.get('extracted_snippet') or {}).get('original') or ''
                        if ident and dt and 1 <= rating <= 5:
                            converted.append({'리뷰 ID': ident, '작성일': dt.isoformat(), '평점': rating, '리뷰 원문': str(txt), '리뷰 번역문': '', '출처': name})
                elif name == 'Tripadvisor':
                    ta_res = serp_request(engine='tripadvisor', q='Arban Hotel Busan', api_key=key)
                    loc = next((x for x in (ta_res.get('places') or []) if 'arban' in str(x.get('title', '')).lower()), None)
                    if not loc:
                        fail('Tripadvisor 호텔을 찾지 못했습니다.')
                    for x in (loc.get('reviews') if isinstance(loc.get('reviews'), list) else []):
                        ident = clean_id(x.get('id') or x.get('review_id'))
                        dt = day(x.get('published_date') or x.get('date'))
                        rating = float(x.get('rating') or 0)
                        txt = x.get('text') or x.get('snippet') or ''
                        if ident and dt and 1 <= rating <= 5:
                            converted.append({'리뷰 ID': ident, '작성일': dt.isoformat(), '평점': rating, '리뷰 원문': str(txt), '리뷰 번역문': '', '출처': name})
                else:
                    import hashlib, re
                    rev_res = serp_request(engine='google_hotels_reviews', property_token='ChkIgvHXq9X6mfNsGg0vZy8xMWJ6X184Nm1fEAE', source_number=84, sort_by=2, hl='ko', gl='kr', api_key=key)
                    units = {'분': 0, '시간': 0, '일': 1, '주': 7, '주일': 7, '개월': 30, '달': 30, '년': 365}
                    for x in (rev_res.get('reviews') or []):
                        m = re.search(r'(\d+|한)\s*(분|시간|주일|주|일|개월|달|년)\s*전', str(x.get('date', '')))
                        rating = float(x.get('rating') or 0)
                        txt = str(x.get('snippet') or '')
                        if x.get('source') == 'Trip.com' and m and txt and 1 <= rating <= 5:
                            count = 1 if m.group(1) == '한' else int(m.group(1))
                            dt = date.today() - timedelta(days=count * units[m.group(2)])
                            ident = clean_id('trip' + hashlib.sha1((str(rating) + txt).encode()).hexdigest())
                            converted.append({'리뷰 ID': ident, '작성일': dt.isoformat(), '평점': rating, '리뷰 원문': txt, '리뷰 번역문': '', '출처': name})

                valid = [x for x in converted if cutoff is None or day(x['작성일']) >= cutoff]
                fresh = []
                for row in valid:
                    if row['리뷰 ID'] not in ids:
                        ids.add(row['리뷰 ID'])
                        fresh.append(row)
                if fresh:
                    save_reviews(name, fresh)
                dates = [day(x['작성일']) for x in valid if day(x['작성일'])]
                watermark = max(([baseline] if baseline else []) + dates, default=None)
                state[name] = {
                    'lastCollectedAt': timestamp(),
                    'newCount': len(fresh),
                    'status': '완료' if converted else '결과 없음',
                    'watermark': watermark.isoformat() if watermark else None,
                }
                atomic(STATE, json.dumps(state, ensure_ascii=False).encode())
                succeeded += 1
            except HTTPException as e:
                state[name] = {**old, 'newCount': 0, 'status': '오류: ' + str(e.detail)}
                notices.append(name + ': ' + str(e.detail))
        atomic(STATE, json.dumps(state, ensure_ascii=False).encode())
        return {
            'ok': True,
            'platforms': state,
            'keys': list(rs.records()),
            'credit': None,
            'message': '수집 완료 (SerpApi)' if succeeded and not notices else ' / '.join(notices) or '일부 수집 완료',
        }
    finally:
        LOCK.release()

class Stay(BaseModel):
    start: date
    end: date

def slug_of(url):
    path = urlparse(str(url or '')).path.lower()
    match = re.search(r'/hotel/kr/([^/.]+)', path)
    return match.group(1) if match else None

def parse_rates(data, start, end):
    nights = max(1, (end - start).days)
    slug_map = {s: n for n, s in HOTEL_SLUGS.items()}
    rows = []
    for x in data:
        if not isinstance(x, dict):
            continue
        name = slug_map.get(slug_of(x.get('hotelUrl') or x.get('url')))
        if not name:
            continue
        room = str(x.get('roomName') or x.get('room') or '').strip()
        if not room:
            continue
        cur = str(x.get('currency') or 'KRW').upper()
        if cur != 'KRW':
            continue
        guests = x.get('guestsInRate') or x.get('maxGuests') or 2
        try:
            if int(guests) > 2:
                continue
            total = float(x.get('priceWithTaxes') or x.get('price') or 0)
            if not math.isfinite(total) or total <= 0:
                continue
        except (TypeError, ValueError):
            continue
        rows.append({
            '호텔명': name, '객실명': room, '1박요금': round(total / nights),
            '체크인': str(start), '체크아웃': str(end), '인원': 2, '출처': 'Booking.com',
            '데이터구분': '객실별 요금', '총요금': total, '통화': 'KRW', '조회일시': timestamp(),
        })
    return rows

# AIGHT_RM_LOCALIZED_20261230
@router.post('/rm')
def rm(q: Stay, x_aight_apify_token: str | None = Header(default=None), x_aight_serpapi_token: str | None = Header(default=None)):
    key = serp_key(x_aight_serpapi_token or x_aight_apify_token)
    if q.start < datetime.now(KST).date() or not 1 <= (q.end - q.start).days <= 90:
        fail('체크인/체크아웃 날짜를 확인하세요. 최대 90박입니다.')
    if not key:
        fail('본인 SerpApi API 키를 먼저 입력하고 연결하세요.')
    if not LOCK.acquire(False):
        fail('다른 수집 진행 중입니다.')
    registered = _hmread()
    hotels = {x['name']: (x['query'], x['pattern'], x.get('token')) for x in registered}
    nights = (q.end - q.start).days
    params = dict(engine='google_hotels', api_key=key, check_in_date=str(q.start),
                  check_out_date=str(q.end), adults=2, currency='KRW', gl='kr', hl='ko',
                  geo_search='true', no_cache='true')
    # Only major booking OTAs and the hotel's own verified booking website.
    providers = ('Agoda', 'Booking.com', 'Trip.com', 'Hotels.com', 'Expedia')
    def source(o, pattern):
        src = str(o.get('source') or '').strip()
        norm = re.sub(r'\s+', '', src.lower())
        for p in providers:
            base = p.lower()
            if norm == base or norm == base + '.kr' or norm == base + '.co.kr':
                return p
        if norm in ('expedia.co.kr', 'expedia.com', 'expedia.kr'):
            return 'Expedia'
        if norm in ('agoda.com', 'agoda.co.kr', 'agoda.kr'):
            return 'Agoda'
        if o.get('official') is True or re.search(pattern, src, re.I):
            return src or '호텔 공식 홈페이지'
        return None
    def number(rate, names):
        if not isinstance(rate, dict):
            return None
        for k in names:
            v = rate.get(k)
            if isinstance(v, bool) or v is None:
                continue
            try:
                f = float(v)
                if math.isfinite(f) and f > 0:
                    return round(f)
            except (TypeError, ValueError, OverflowError):
                pass
        return None
    def amount(obj):
        # Korean Google Hotels display basis as in the actual browser; use
        # matching total_rate when supplied, not rounded nightly * nights.
        rate = obj.get('rate_per_night') or {}
        for suffix in ('display_price', 'lowest', 'after_taxes_fees'):
            p = number(rate, ('extracted_' + suffix,))
            if p is not None:
                total = number(obj.get('total_rate'), ('extracted_' + suffix,))
                return p, total
        return None, None
    def verified_name(obj, pattern):
        return isinstance(obj, dict) and bool(re.search(pattern, str(obj.get('name') or ''), re.I))
    def objects(value):
        return [x for x in value if isinstance(x, dict)] if isinstance(value, list) else []
    def collect_offers(h, pattern):
        found = []
        def add(obj, src, room=''):
            price, total = amount(obj)
            if price is None:
                return
            try:
                if obj.get('num_guests') is not None and int(obj['num_guests']) < 2:
                    return
            except (TypeError, ValueError):
                pass
            room = str(room or '').strip()
            if room.lower() in ('객실명 미제공', '미확인', 'unknown', 'n/a', 'none', '-', 'nan'):
                room = ''
            found.append((price, src, room, total))
        for o in objects(h.get('prices')) + objects(h.get('featured_prices')):
            src = source(o, pattern)
            if not src:
                continue
            add(o, src)
            for room in objects(o.get('rooms')):
                try:
                    if room.get('num_guests') is not None and int(room['num_guests']) < 2:
                        continue
                except (TypeError, ValueError):
                    pass
                rn = room.get('name') or ''
                add(room, src, rn)
                for rate in objects(room.get('rates')):
                    add(rate, src, rn)
        # A hotel-level rate has no confirmed seller. Never assign it to an
        # allowed OTA unless that OTA actually supplies the same price above.
        return found
    try:
        rows, missing, errors = [], [], []
        matched = 0
        for name, (query, pattern, saved_token) in hotels.items():
            try:
                j = serp_request(property_token=saved_token, **params) if saved_token else serp_request(q=query, **params)
                if not isinstance(j, dict) or j.get('error'):
                    errors.append(name)
                    missing.append(name)
                    continue
                candidates = ([j] if j.get('name') else []) + objects(j.get('properties'))
                h = next((x for x in candidates if verified_name(x, pattern)), None)
                if h is None:
                    errors.append(name)
                    missing.append(name)
                    continue
                matched += 1
                offers = collect_offers(h, pattern)
                token = h.get('property_token') if not saved_token else None
                if token:
                    try:
                        detail = serp_request(property_token=token, **params)
                        if isinstance(detail, dict) and not detail.get('error') and verified_name(detail, pattern):
                            offers.extend(collect_offers(detail, pattern))
                        else:
                            errors.append(name)
                    except Exception:
                        errors.append(name)
                # De-duplicate the same provider/price/room, preferring a
                # provider-supplied total to a missing total.
                unique = {}
                for price, src, room, total in offers:
                    k = (src, price, room)
                    if k not in unique or (unique[k][3] is None and total is not None):
                        unique[k] = (price, src, room, total)
                if not unique:
                    missing.append(name)
                    continue
                best_price, best_src, best_room, total = min(
                    unique.values(), key=lambda x: (x[0], not bool(x[2]), x[3] is None,
                                                    x[3] if x[3] is not None else math.inf, x[1], x[2]))
                rows.append({
                    '호텔명': name, '객실명': best_room or '객실명 미제공',
                    '1박요금': best_price, '체크인': str(q.start), '체크아웃': str(q.end),
                    '인원': 2, '출처': best_src, '예약플랫폼': best_src,
                    '데이터구분': '주요 OTA 및 공식 홈페이지 최저가',
                    '총요금': total, '통화': 'KRW', '조회일시': timestamp(),
                })
            except Exception:
                errors.append(name)
                missing.append(name)
        if rows:
            # Preserve previous CSVs, including an older run for the same dates.
            filename = 'RM_' + str(q.start) + '_' + str(q.end) + '_serpapi_' + datetime.now(KST).strftime('%Y%m%d_%H%M%S_%f') + '.csv'
            atomic(RM_ROOT / filename, csv_bytes(rows, RM_COLUMNS))
        message = f'조회 완료: {len(rows)}/{len(hotels)}개 호텔' if matched else '호텔 요금 조회 실패'
        if missing:
            message += ' / 요금 조회 불가: ' + ', '.join(dict.fromkeys(missing))
        return {'ok': bool(matched), 'rows': rows, 'missing': list(dict.fromkeys(missing)),
                'errors': list(dict.fromkeys(errors)), 'credit': None, 'message': message}
    finally:
        LOCK.release()


# AIGHT_RM_HOTELS_20261230
import json as _hmjson
import threading as _hmthread
from datetime import timedelta as _hmdelta
_hmlock = _hmthread.RLock()
_hmpath = RM_ROOT.parent / 'rm_hotels.json'
_hmdefaults = [
 ('아르반호텔','아르반호텔 부산','아르반|arban'),
 ('덴바스타호텔','덴바스타 센트럴 호텔 서면','덴바스타|denbasta'),
 ('라이온호텔','라이온호텔 부산','라이온|라이언|lion'),
 ('레니스호텔','서면 레니스호텔','레니스|lenith'),
 ('하운드호텔','하운드호텔 서면','하운드|hound'),
 ('부산비즈니스호텔','부산비즈니스호텔','부산\\s*비즈니스|busan\\s*business')]
_hmcandidates = {}
def _hmread():
    with _hmlock:
        if _hmpath.exists():
            return _hmjson.loads(_hmpath.read_text(encoding='utf-8'))
        return [dict(id='default-'+str(i),name=n,query=q,pattern=p,token='',address='',grade='',fixed=i==0) for i,(n,q,p) in enumerate(_hmdefaults)]
def _hmwrite(items):
    _hmpath.parent.mkdir(parents=True,exist_ok=True)
    atomic(_hmpath,_hmjson.dumps(items,ensure_ascii=False,indent=2).encode('utf-8'))
@router.get('/rm-hotels')
def _hmlist():
    return {'hotels':_hmread()}
@router.post('/rm-hotels/search')
def _hmsearch(body: dict, x_aight_serpapi_token: str | None=Header(default=None), x_aight_apify_token: str | None=Header(default=None)):
    key=serp_key(x_aight_serpapi_token or x_aight_apify_token)
    if not key: fail('SerpApi API 키를 연결하세요.')
    query=str(body.get('query','')).strip()
    if not query or len(query)>200: fail('호텔명을 확인하세요.')
    today=datetime.now(KST).date()
    result=serp_request(q=query,engine='google_hotels',api_key=key,check_in_date=str(today),check_out_date=str(today+_hmdelta(days=1)),adults=2,currency='KRW',gl='kr',hl='ko',geo_search='true',no_cache='true')
    if not isinstance(result,dict) or result.get('error'): fail('호텔 검색 실패')
    import uuid
    found=[]
    with _hmlock:
        _hmcandidates.clear()
        for h in ([result] if result.get('name') else [])+(result.get('properties') or []):
            if not isinstance(h,dict) or not h.get('name') or not h.get('property_token'): continue
            if h.get('type') == 'vacation rental': continue
            token=h['property_token']; name=h['name']; ident=uuid.uuid4().hex
            address=h.get('address') or ''
            coords=h.get('gps_coordinates') or {}
            item=dict(id=ident,name=name,query=name,pattern='^'+re.escape(name)+'$',token=token,address=address,grade=h.get('hotel_class') or h.get('extracted_hotel_class') or '',fixed=False,coordinates=coords)
            _hmcandidates[ident]=item; found.append(item)
    return {'hotels':found}
@router.post('/rm-hotels/add')
def _hmadd(body: dict):
    with _hmlock:
        item=_hmcandidates.get(str(body.get('id','')))
        if not item: fail('호텔을 다시 검색하세요.')
        items=_hmread()
        if any(x['name']==item['name'] or (x.get('token') and x['token']==item['token']) for x in items): fail('이미 등록된 호텔입니다.')
        # Legacy entries have no token: replace only on explicit selection.
        replace=body.get('replace')
        if replace:
            old=next((x for x in items if x['id']==replace),None)
            if not old or old.get('token'): fail('기존 호텔을 확인하세요.')
            if old['fixed']: fail('아르반호텔은 변경할 수 없습니다.')
            items=[item if x['id']==replace else x for x in items]
        else: items.append(item)
        _hmwrite(items)
        return {'hotels':items}
@router.post('/rm-hotels/delete')
def _hmdelete(body: dict):
    with _hmlock:
        items=_hmread(); ident=body.get('id')
        if any(x['id']==ident and x['fixed'] for x in items): fail('아르반호텔은 삭제할 수 없습니다.')
        items=[x for x in items if x['id']!=ident]; _hmwrite(items)
        return {'hotels':items}
