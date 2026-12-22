#!/usr/bin/env python3
"""AIGHT Apify V29. Run from the existing AIGHT directory."""
import argparse
import getpass
import os
import shutil
import sys
from datetime import datetime
from pathlib import Path


def patch(root: Path):
    service = root / 'Backend/apify_v21.py'
    if not service.is_file():
        raise SystemExit('AIGHT 폴더에서 실행하세요 (Backend/apify_v21.py 없음): ' + str(service))

    compile(BACKEND, str(service), 'exec')

    backup = root.parent / ('AIGHT_apify_backup_v29_' + datetime.now().strftime('%Y%m%d_%H%M%S_%f'))
    dst = backup / service.relative_to(root)
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(service, dst)

    try:
        service.write_text(BACKEND, encoding='utf-8')
    except BaseException:
        shutil.copy2(dst, service)
        raise

    print('Apify V29 적용 완료 (Backend/apify_v21.py 교체). 기존 리뷰 2,687개·UI·RM 기능 유지.')
    print('코드 백업:', backup)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--install-only', action='store_true', help='파일 교체만 수행하고 서버는 시작하지 않음')
    parser.add_argument('--mock', action='store_true', help='유료 Apify API 호출 없이 무료 가상 응답 모드로 서버 실행')
    args = parser.parse_args()

    root = Path.cwd()
    patch(root)
    if args.install_only:
        return

    sys.path.insert(0, str(root))
    import uvicorn

    if args.mock:
        os.environ['AIGHT_MOCK_APIFY'] = '1'
        print('[MOCK MODE] 유료 Apify API를 호출하지 않습니다.')
        from Backend import apify_v21
        apify_v21.configure('mock-token')
        uvicorn.run('Backend.aight_api:app', host='127.0.0.1', port=8000)
        return

    if not sys.stdin.isatty():
        raise SystemExit('터미널에서 직접 실행하세요.')

    from Backend import apify_v21
    secret = getpass.getpass('Apify API 토큰 입력 (화면에 표시되지 않음): ').strip()
    if not secret:
        raise SystemExit('토큰을 입력하지 않아 서버를 시작하지 않습니다.')
    apify_v21.configure(secret)
    del secret
    try:
        uvicorn.run('Backend.aight_api:app', host='127.0.0.1', port=8000)
    finally:
        apify_v21.configure(None)


BACKEND = """\"\"\"AIGHT local-only Apify integration (V29). No credentials persisted.\"\"\"
import csv, io, json, math, os, threading, time, re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from . import review_service as rs
from .rm_web import F as RM_ROOT

router = APIRouter(prefix='/api/apify')
ROOT = rs.ROOT.parent
STATE = ROOT / 'apify_review_state.json'
TOKEN = None
LOCK = threading.Lock()
KST = timezone(timedelta(hours=9))
MOCK_MODE = os.environ.get('AIGHT_MOCK_APIFY', '0') == '1'

NAMES = ('Google Maps', 'Tripadvisor', 'Trip.com')
# (actor_id, max_limit, max_charge_usd, slug)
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
    global TOKEN
    TOKEN = token

def fail(message):
    raise HTTPException(400, message)

def request(path, payload=None):
    if not TOKEN:
        fail('Apify 토큰 미입력. 연동 실행 파일로 서버를 시작하세요.')
    req = Request(
        'https://api.apify.com/v2/' + path,
        data=None if payload is None else json.dumps(payload).encode(),
        headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'}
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
        fail('Apify 연결 오류. 중복 실행 방지를 위해 Runs에서 기존 실행 상태를 먼저 확인하세요.')

def budget(require_idle=False):
    if MOCK_MODE:
        return 5.0
    d = request('users/me/limits')['data']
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

def credit():
    try:
        return round(budget(), 4)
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

def run(actor, inputs, cap, limit=50, cutoff=None):
    if MOCK_MODE:
        return mock_reviews(actor, cutoff)[:limit], False
    remaining = budget(True)
    if remaining < cap + .03:
        fail('잔여 크레딧 부족: 해당 수집은 실행하지 않았습니다.')
    query = urlencode({'maxTotalChargeUsd': cap, 'timeout': 300})
    job = request('acts/' + actor + '/runs?' + query, inputs)['data']
    deadline = time.monotonic() + 330
    while job.get('status') not in ('SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'):
        if time.monotonic() > deadline:
            fail('실행 확인 시간 초과. Apify Runs에서 확인하세요.')
        time.sleep(3)
        job = request('actor-runs/' + job['id'])['data']
    if job['status'] != 'SUCCEEDED':
        fail('Apify 실행 미완료: ' + job['status'] + '. Runs 확인 필요.')
    data = request('datasets/' + job['defaultDatasetId'] + '/items?clean=true&limit=' + str(limit))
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
        if not isinstance(data, dict):
            raise ValueError()
        return data
    except (OSError, ValueError):
        fail('이전 수집 기록을 읽을 수 없습니다.')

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
        ident, d, r, text, translated = (item.get(k) for k in ('id', 'createDate', 'rating', 'content', 'translatedContent'))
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
    # 공식 기본 Input JSON 스키마 기준 (최대 50개 하드 리밋)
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
    # Trip.com (Y60CBfEPblopOe9P3)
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
def status():
    state = read_state()
    return {'credit': credit(), 'platforms': {n: state.get(n, {}) for n in NAMES}, 'keys': list(rs.records()) if state else []}

@router.post('/review')
def reviews():
    if not LOCK.acquire(False):
        fail('다른 수집 진행 중입니다.')
    try:
        budget(True)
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
                data, capped = run(actor, review_input(name, limit), cap, limit=limit, cutoff=cutoff)
                converted = [normalize(name, x) for x in data if isinstance(x, dict)]
                if data and (not converted or not all(converted)):
                    fail('리뷰 ID, 날짜, 평점 또는 호텔 확인 실패. 결과 일부가 누락될 수 있어 저장하지 않았습니다.')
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
            'credit': credit(),
            'message': prefix + ('수집 완료' if succeeded == 3 and not notices else ' / '.join(notices) or '일부 수집 완료'),
        }
    finally:
        LOCK.release()

class Stay(BaseModel):
    start: date
    end: date

def slug_of(url):
    path = urlparse(str(url or '')).path.lower()
    match = re.search(r'/hotel/kr/([^/.]+)(?:\.[^/]*)?$', path)
    return match.group(1) if match else None

def parse_rates(data, start, end):
    nights = (end - start).days
    slug_map = {s: n for n, s in HOTEL_SLUGS.items()}
    rows = []
    for x in data:
        if not isinstance(x, dict):
            continue
        name = slug_map.get(slug_of(x.get('hotelUrl')))
        room = x.get('roomName')
        if not name or not room or x.get('currency') != 'KRW':
            continue
        if day(x.get('checkIn')) != start or day(x.get('checkOut')) != end:
            continue
        try:
            if int(x.get('guestsInRate') or 0) != 2:
                continue
            total = float(x['priceWithTaxes'])
            if not math.isfinite(total) or total <= 0:
                continue
        except (TypeError, ValueError, KeyError):
            continue
        rows.append({
            '호텔명': name, '객실명': str(room), '1박요금': round(total / nights),
            '체크인': str(start), '체크아웃': str(end), '인원': 2, '출처': 'Booking.com',
            '데이터구분': '객실별 요금', '총요금': total, '통화': 'KRW', '조회일시': timestamp(),
        })
    return rows

@router.post('/rm')
def rm(q: Stay):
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
            .35, limit=100
        )
        rows = parse_rates(data, q.start, q.end)
        found = {x['호텔명'] for x in rows}
        missing = [n for n in HOTEL_SLUGS if n not in found]
        if rows:
            filename = 'RM_' + str(q.start) + '_' + str(q.end) + '_apify.csv'
            atomic(RM_ROOT / filename, csv_bytes(rows, RM_COLUMNS))
        message = '조회 완료: ' + str(len(found)) + '/6개 호텔'
        if missing:
            message += ' / 요금 확인 불가: ' + ', '.join(missing)
        if capped:
            message += ' / 수집 비용 한도 도달'
        return {'ok': True, 'rows': rows, 'credit': credit(), 'message': message}
    finally:
        LOCK.release()
"""

if __name__ == '__main__':
    main()
