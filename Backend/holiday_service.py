from functools import lru_cache
from fastapi import APIRouter, HTTPException
import holidays

router = APIRouter(prefix='/api/holidays')
COUNTRIES = {'KR':'한국','CN':'중국','TW':'대만','JP':'일본','US':'미국','RU':'러시아'}

@lru_cache(maxsize=32)
def annual(year):
    rows = []
    for code, country in COUNTRIES.items():
        calendar = holidays.country_holidays(code, years=year, language='en_US')
        for day, name in sorted(calendar.items()):
            rows.append({'date':day.isoformat(), 'country':code, 'country_name':country, 'name':name})
    return sorted(rows, key=lambda r:(r['date'],r['country']))

@router.get('/{year}')
def get_holidays(year: int):
    if not 2000 <= year <= 2100:
        raise HTTPException(400, '2000~2100년을 선택하세요.')
    return {'year':year, 'holidays':annual(year)}
