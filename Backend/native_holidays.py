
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

# AIGHT_UPDATE_20261222_V16
# Sources: https://www.consultant.ru/law/ref/calendar/proizvodstvennye/2026/
# https://www.consultant.ru/law/ref/calendar/proizvodstvennye/2027/
# https://www.kashi.gov.cn/ksdqxzgs/c115966/202511/563700be05434fc6b7cc5e032476ffe9.shtml
# https://www.shanghai.gov.cn/nw17239/20261114/ae2a0b85227b4109ab777dfc3b8c6638.html
# https://astro.kasi.re.kr/kor/life/post/calendarData?year=2027
# https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html
# https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/
from datetime import date, timedelta

CN_BREAKS = {
    2026: [('01-01','01-03','元旦','New Year’s Day'),('02-15','02-23','春节','Spring Festival'),('04-04','04-06','清明节','Qingming Festival'),('05-01','05-05','劳动节','Labor Day'),('06-19','06-21','端午节','Dragon Boat Festival'),('09-25','09-27','中秋节','Mid-Autumn Festival'),('10-01','10-07','国庆节','National Day')],
    2027: [('01-01','01-03','元旦','New Year’s Day'),('02-05','02-13','春节','Spring Festival'),('04-03','04-05','清明节','Qingming Festival'),('05-01','05-05','劳动节','Labor Day'),('06-09','06-09','端午节','Dragon Boat Festival'),('09-15','09-15','中秋节','Mid-Autumn Festival'),('10-01','10-07','国庆节','National Day')],
}
CN_WORK = {2026: ['01-04','02-14','02-28','05-09','09-20','10-10'],
           2027: ['01-31','02-14','05-08','09-26','10-09']}
RU_MOVE = {2026: {'01-09':'01-03','12-31':'01-04'},
           2027: {'11-05':'01-02','12-31':'01-03','02-22':'02-20'}}
RU_SUB = {2026: {'03-09':'03-08','05-11':'05-09'},
          2027: {'05-03':'05-01','05-10':'05-09','06-14':'06-12'}}
RU_WORK = {2026: [], 2027: ['02-20']}

def row(day, country, name, english='', kind='holiday', **extra):
    return dict(date=str(day), country=country, name=name, english=english, kind=kind, **extra)

def iso(year, mmdd):
    return date.fromisoformat(f'{year}-{mmdd}')

def ru_annual(year):
    fixed = {f'01-{d:02}': ('Новогодние каникулы','New Year Holidays') for d in [1,2,3,4,5,6,8]}
    fixed.update({'01-07':('Рождество Христово','Orthodox Christmas Day'),
                  '02-23':('День защитника Отечества','Defender of the Fatherland Day'),
                  '03-08':('Международный женский день','International Women’s Day'),
                  '05-01':('Праздник Весны и Труда','Spring and Labor Day'),
                  '05-09':('День Победы','Victory Day'),
                  '06-12':('День России','Russia Day'),
                  '11-04':('День народного единства','National Unity Day')})
    out = [row(iso(year,d),'RU',*names) for d,names in fixed.items()]
    for d,src in RU_SUB[year].items():
        n,e = fixed[src]
        out.append(row(iso(year,d),'RU',n+' (выходной)',e+' (observed)','substitute'))
    for d,src in RU_MOVE[year].items():
        source = iso(year,src)
        out.append(row(iso(year,d),'RU',f'Выходной (перенос с {source:%d.%m.%Y})',f'Day off (transferred from {source:%Y-%m-%d})','substitute'))
    for d in RU_WORK[year]:
        dest = next(v for v,src in RU_MOVE[year].items() if src==d)
        target = iso(year,dest)
        out.append(row(iso(year,d),'RU',f'Рабочий день (перенос на {target:%d.%m.%Y})',f'Working day (rest day moved to {target:%Y-%m-%d})','workday'))
    return out

def cn_annual(year, base):
    # Retain verified native/English names for statutory and observed holidays.
    # Fill every remaining day of the officially announced holiday periods.
    by_date={}
    for r in base:
        by_date.setdefault(r['date'],[]).append(r)
    out=[]
    for start,end,n,e in CN_BREAKS[year]:
        day, last = iso(year,start), iso(year,end)
        while day <= last:
            existing = by_date.get(str(day),[])
            if existing:
                # Library's transferred holiday labels can differ by release.
                # The official date range, not the library, controls inclusion.
                for r in existing:
                    out.append(dict(r,kind='substitute' if '调休' in r['name'] or '补假' in r['name'] or 'observed' in r['english'].lower() or 'substitut' in r['english'].lower() else 'holiday'))
            else:
                out.append(row(day,'CN',n+'假期',e+' holiday period','holiday_period'))
            day += timedelta(days=1)
    out.extend(row(iso(year,d),'CN','调休上班','Make-up workday','workday') for d in CN_WORK[year])
    return out

def classify(r):
    n,e=r['name'],r['english'].lower()
    kind='substitute' if any(x in n for x in ('대체','振替休日','补假','调休','перенесено','(выходной)')) or any(x in e for x in ('observed','alternative holiday','substitut','transferred')) or (r['country']=='US' and '(observed)' in n.lower()) else 'holiday'
    if r['country']=='JP' and '国民の休日' in n:
        kind='citizen_holiday'
    return dict(r,kind=kind,scope='federal' if r['country']=='US' else 'national')

def state_events(year, state):
    if not state:return []
    federal = holidays.country_holidays('US',years=[year-1,year,year+1],language='en_US',observed=True)
    local = holidays.country_holidays('US',subdiv=state,years=[year-1,year,year+1],language='en_US',observed=True)
    return [row(d,'US',n,kind='state_holiday',scope='state',state=state)
            for d in sorted(local) if d.year==year
            for n in names_on(local,d) if n not in names_on(federal,d)]

# Preserve pre-v16 language matching for ordinary dates.
_original_year_events = year_events
@lru_cache(maxsize=48)
def year_events(year, state=''):
    base=[classify(r) for r in _original_year_events(year)]
    # Preserve Taiwan, and all previously-supported years. Only use explicit
    # government-announced calendars where the year has been checked.
    if year in CN_BREAKS:
        cn=cn_annual(year,[r for r in base if r['country']=='CN'])
        base=[r for r in base if r['country']!='CN']+cn
    if year in RU_MOVE:
        base=[r for r in base if r['country']!='RU']+ru_annual(year)
    # Other years: only display make-up workdays actually available in the
    # library, not guessed workdays. UI explicitly marks these years unverified.
    for country,locale in [('CN','zh_CN'),('RU','ru')]:
        if year in CN_BREAKS:continue
        cal=holidays.country_holidays(country,years=year,language=locale,observed=True)
        for d in sorted(getattr(cal,'weekend_workdays',set())):
            if d.year!=year:continue
            base=[r for r in base if not (r['country']==country and r['date']==str(d))]
            base.append(row(d,country,* (('调休上班','Make-up workday') if country=='CN' else ('Рабочий день','Make-up workday')),kind='workday'))
    base.extend(state_events(year,state))
    return tuple(sorted(base,key=lambda r:(r['date'],list(COUNTRIES).index(r['country']),r['name'])))

@router.get('/api/aight/native-holidays')
def native_holidays(year: int = Query(..., ge=1900, le=2100), month: int = Query(...,ge=1,le=12), us_state: str = ''):
    if us_state and us_state not in holidays.country_holidays('US').subdivisions:
        raise HTTPException(400,detail='Invalid US state')
    prefix=f'{year:04d}-{month:02d}-'
    try:
        return {'events':[r for r in year_events(year,us_state) if r['date'].startswith(prefix)],
                'annual_schedule_verified':year in CN_BREAKS}
    except Exception as exc:
        raise HTTPException(503,detail='공휴일을 불러오지 못했습니다.') from exc
