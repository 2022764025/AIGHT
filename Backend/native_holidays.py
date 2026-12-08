"""Public holiday calendar with explicit native-language locale per country."""
from functools import lru_cache
from fastapi import APIRouter, Query, HTTPException
import holidays

router = APIRouter()
COUNTRIES = {'KR': 'ko', 'CN': 'zh_CN', 'TW': 'zh_TW', 'JP': 'ja', 'US': 'en_US', 'RU': 'ru'}

@lru_cache(maxsize=24)
def year_events(year: int):
    rows = []
    for country, locale in COUNTRIES.items():
        cal = holidays.country_holidays(country, years=year, language=locale, observed=True)
        for date in sorted(cal):
            if date.year != year:
                continue
            names = cal.get_list(date) if hasattr(cal, 'get_list') else [cal[date]]
            for name in names:
                rows.append({'date': date.isoformat(), 'country': country, 'name': ('성탄절' if country == 'KR' and date.month == 12 and date.day == 25 else str(name).replace('기독탄신일', '성탄절') if country == 'KR' else str(name))})
    return tuple(sorted(rows, key=lambda r: (r['date'], list(COUNTRIES).index(r['country']), r['name'])))

@router.get('/api/aight/native-holidays')
def native_holidays(year: int = Query(..., ge=1900, le=2100), month: int = Query(..., ge=1, le=12)):
    prefix = f'{year:04d}-{month:02d}-'
    try:
        return {'events': [r for r in year_events(year) if r['date'].startswith(prefix)]}
    except Exception as exc:
        raise HTTPException(status_code=503, detail='공휴일을 불러오지 못했습니다.') from exc
