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
    try:
        return round(budget(token), 4)
    except HTTPException:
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
def status(x_aight_apify_token: str | None = Header(default=None)):
    state = read_state()
    token = resolve_token(x_aight_apify_token)
    return {'credit': credit(token), 'platforms': {n: state.get(n, {}) for n in NAMES}, 'keys': list(rs.records())}

@router.post('/review')
def reviews(x_aight_apify_token: str | None = Header(default=None)):
    token = resolve_token(x_aight_apify_token)
    if not token and not MOCK_MODE:
        fail('Apify 토큰을 먼저 입력하고 연결하세요.')
    if not LOCK.acquire(False):
        fail('다른 수집 진행 중입니다.')
    try:
        budget(token, True)
        state = read_state()
        items = rs.records()
        notices = []
        succeeded = 0
        for name in NAMES:
            actor, limit, cap, slug = CONFIG[name]
            old = state.get(name, {})
            ids, latest = history(name, items)
            baseline = day(old.get('watermark')) if old.get('watermark') and ids else latest
            cutoff = baseline - timedelta(days=1) if baseline else None
            try:
                data, capped = run(actor, review_input(name, limit), cap, token, limit=limit, cutoff=cutoff)
                converted = [normalize(name, x) for x in data if isinstance(x, dict)]
                converted = [x for x in converted if x]
                if data and not converted:
                    fail('리뷰 ID, 날짜, 평점 또는 호텔 확인 실패.')
                valid = [x for x in converted if x and (cutoff is None or day(x['작성일']) >= cutoff)]
                fresh = []
                for row in valid:
                    ident = row['리뷰 ID']
                    if ident not in ids:
                        ids.add(ident)
                        fresh.append(row)
                if fresh:
                    save_reviews(name, fresh)
                limited = capped or len(data) >= limit
                dates = [day(x['작성일']) for x in valid]
                watermark = max(([baseline] if baseline else []) + dates, default=None)
                if limited and baseline:
                    watermark = baseline
                status_text = '일부 수집 (한도)' if limited else '완료'
                state[name] = {
                    'lastCollectedAt': timestamp(),
                    'newCount': len(fresh),
                    'status': status_text,
                    'watermark': watermark.isoformat() if watermark else None,
                }
                if limited:
                    notices.append(name + ' 수집 한도 도달')
                atomic(STATE, json.dumps(state, ensure_ascii=False).encode())
                succeeded += 1
            except HTTPException as e:
                state[name] = {**old, 'newCount': 0, 'status': '오류: ' + str(e.detail)}
                notices.append(name + ': ' + str(e.detail))
        keys = list(rs.records())
        prefix = '[MOCK] ' if MOCK_MODE else ''
        return {
            'ok': True,
            'platforms': state,
            'keys': keys,
            'credit': credit(token),
            'message': prefix + ('수집 완료' if succeeded == 3 and not notices else ' / '.join(notices) or '일부 수집 완료'),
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

@router.post('/rm')
def rm(q: Stay, x_aight_apify_token: str | None = Header(default=None)):
    token = resolve_token(x_aight_apify_token)
    if not token and not MOCK_MODE:
        fail('Apify 토큰을 먼저 입력하고 연결하세요.')
    if q.start < datetime.now(KST).date() or not 1 <= (q.end - q.start).days <= 90:
        fail('체크인/체크아웃 날짜를 확인하세요. 최대 90박입니다.')
    if not LOCK.acquire(False):
        fail('다른 수집 진행 중입니다.')
    try:
        urls = ['https://www.booking.com/hotel/kr/' + slug + '.html' for slug in HOTEL_SLUGS.values()]
        data, capped = run(
            'sleepmodesystems~booking-rooms-scraper',
            {'properties': urls, 'checkIn': str(q.start), 'checkOut': str(q.end),
             'days': 1, 'adults': 2, 'rooms': 1, 'currency': 'KRW', 'visitorCountry': 'KR'},
            .35, token, limit=200
        )
        rows = parse_rates(data, q.start, q.end)
        best = {}
        for r in rows:
            h = r['호텔명']
            if h not in best or r['1박요금'] < best[h]['1박요금']:
                best[h] = r
        rows = list(best.values())
        found = {x['호텔명'] for x in rows}
        missing = [n for n in HOTEL_SLUGS if n not in found]
        if rows:
            filename = 'RM_' + str(q.start) + '_' + str(q.end) + '_apify.csv'
            atomic(RM_ROOT / filename, csv_bytes(rows, RM_COLUMNS))
        status_label = '수집 실패' if not found else '조회 완료'
        message = f'{status_label}: {len(found)}/6개 호텔'
        if missing:
            message += ' / 누락: ' + ', '.join(missing)
        if capped:
            message += ' / 수집 비용 한도 도달'
        return {'ok': bool(found), 'rows': rows, 'credit': credit(token), 'message': message}
    finally:
        LOCK.release()
