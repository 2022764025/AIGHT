
"""Country holiday names in the local language and verified English equivalents."""
from functools import lru_cache
from pathlib import Path
import gettext
import unicodedata
from fastapi import APIRouter, Query, HTTPException
import holidays

router = APIRouter()
COUNTRIES = {'KR': 'ko', 'CN': 'zh_CN', 'TW': 'zh_TW', 'JP': 'ja', 'US': 'en_US', 'RU': 'ru'}

def names_on(cal, date):
    if date not in cal:
        return []
    return list(dict.fromkeys(str(x).strip() for x in (
        cal.get_list(date) if hasattr(cal, 'get_list') else cal[date].split('; ')
    ) if str(x).strip()))

def is_english(name):
    return bool(name and any(c.isalpha() for c in name)
                and all(not c.isalpha() or 'LATIN' in unicodedata.name(c, '') for c in name))

@lru_cache(maxsize=12)
def catalog_pairs(country, locale):
    """Use the installed holidays translation catalogs, without positional pairing."""
    mappings = {}
    root = Path(holidays.__file__).resolve().parent / 'locale'
    for path in (root / locale / 'LC_MESSAGES').glob('*.mo'):
        if path.stem.upper() not in (country, country + '_HOLIDAYS'):
            continue
        try:
            with path.open('rb') as f:
                catalog = gettext.GNUTranslations(f)
            english = gettext.translation(path.stem, localedir=str(root), languages=['en_US'], fallback=True)
            for key, value in catalog._catalog.items():
                if isinstance(key, str) and key and isinstance(value, str):
                    translated = english.gettext(key)
                    if is_english(translated):
                        mappings.setdefault(value, set()).add(translated)
        except (OSError, ValueError, EOFError):
            continue
    return mappings

def pair_names(native, english, known):
    english = [x for x in english if is_english(x)]
    if len(native) == len(english) == 1:
        return {native[0]: english[0]}
    pairs = {}
    for name in native:
        if name in english:
            pairs[name] = name
            continue
        candidates = set(english) & known.get(name, set())
        if len(candidates) == 1:
            pairs[name] = next(iter(candidates))
    # Avoid ambiguous many-to-one translations; unmatched entries stay native-only.
    return {k:v for k,v in pairs.items() if list(pairs.values()).count(v) == 1}

@lru_cache(maxsize=24)
def year_events(year: int):
    rows = []
    for country, locale in COUNTRIES.items():
        local = holidays.country_holidays(country, years=year, language=locale, observed=True)
        try:
            english = holidays.country_holidays(country, years=year, language='en_US', observed=True)
        except (ValueError, NotImplementedError):
            english = {}
        known = {k:set(v) for k,v in catalog_pairs(country, locale).items()}
        for date in local:
            ns, es = names_on(local,date), names_on(english,date)
            if len(ns) == len(es) == 1 and is_english(es[0]):
                known.setdefault(ns[0],set()).add(es[0])
        for date in sorted(local):
            if date.year != year:
                continue
            ns = names_on(local,date)
            pairs = pair_names(ns,names_on(english,date),known)
            for original in ns:
                name = original.replace('기독탄신일','성탄절') if country == 'KR' else original
                en = pairs.get(original, '')
                if country == 'US' or en.casefold() == name.casefold():
                    en = ''
                rows.append({'date':date.isoformat(),'country':country,'name':name,'english':en})
    return tuple(sorted(rows,key=lambda r:(r['date'],list(COUNTRIES).index(r['country']),r['name'])))

@router.get('/api/aight/native-holidays')
def native_holidays(year: int = Query(..., ge=1900, le=2100), month: int = Query(..., ge=1, le=12)):
    prefix = f'{year:04d}-{month:02d}-'
    try:
        return {'events':[r for r in year_events(year) if r['date'].startswith(prefix)]}
    except Exception as exc:
        raise HTTPException(status_code=503,detail='공휴일을 불러오지 못했습니다.') from exc
