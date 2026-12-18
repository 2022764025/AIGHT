import os,json, re
from pathlib import Path
from datetime import date,datetime
import pandas as pd
import requests
from fastapi import APIRouter,HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
router=APIRouter(prefix='/api/rm')
F=Path(__file__).resolve().parents[1]/'data'/'rm'
HOTELS={'아르반호텔':('Arban Hotel Busan','arban|아르반'),'라이온호텔':('Lion Hotel Seomyeon Busan','lion|라이온'),'하운드호텔':('Hound Hotel Seomyeon Busan','hound|하운드'),'레니스호텔':('Lenith Hotel Seomyeon Busan','lenith|레니스'),'덴바스타호텔':('Denbasta Central Hotel Seomyeon','denbasta|덴바스타')}
HOTELS['부산비즈니스호텔'] = ('Busan Business Hotel Seomyeon', 'business|비즈니스')
class Query(BaseModel):
    start:date
    end:date
    adults:int=2
    hotels:list[str]
def path(name):
    if Path(name).name!=name or not name.startswith('RM_') or not name.endswith('.csv') or not (F/name).is_file():raise HTTPException(404,'파일 없음')
    return F/name
@router.get('/files')
def files():return sorted([p.name for p in F.glob('RM_*.csv')],reverse=True)
@router.get('/download/{name}')
def download(name:str):return FileResponse(path(name),filename=name)
def analyze(p):
    d=pd.read_csv(p,encoding='utf-8-sig'); d['1박요금']=pd.to_numeric(d['1박요금'],errors='coerce');d=d[d['1박요금']>0].copy()
    return {'name':p.name,'rows':json.loads(d.to_json(orient='records',force_ascii=False))}
@router.get('/result/{name}')
def result(name:str):return analyze(path(name))
@router.post('/collect')
def collect(q:Query):
    if q.start<date.today() or q.end<=q.start or not 1<=q.adults<=6:raise HTTPException(400,'숙박 날짜와 인원을 확인하세요.')
    names=list(dict.fromkeys(['아르반호텔']+q.hotels))
    if len(names)<2 or any(n not in HOTELS for n in names):raise HTTPException(400,'경쟁 호텔을 선택하세요.')
    key=os.getenv('SERPAPI_API_KEY') or os.getenv('SERPAPI_KEY')
    if not key:raise HTTPException(400,'AIGHT/.env에 SERPAPI_API_KEY를 설정하세요. 기존 CSV는 바로 분석할 수 있습니다.')
    F.mkdir(parents=True,exist_ok=True); rows=[];errors=[]
    def req(**kw):
        r=requests.get('https://serpapi.com/search.json',params=dict(engine='google_hotels',api_key=key,check_in_date=str(q.start),check_out_date=str(q.end),adults=q.adults,currency='KRW',gl='kr',hl='ko',**kw),timeout=60)
        if r.status_code!=200:raise ValueError('API 응답 오류 '+str(r.status_code))
        j=r.json()
        if j.get('error'):raise ValueError('API 검색 오류')
        return j
    for name in names:
        query,pattern=HOTELS[name]; before=len(rows)
        try:
            j=req(q=query); candidates=[j] if j.get('name') else j.get('properties',[])
            h=next((x for x in candidates if re.search(pattern,x.get('name',''),re.I)),None)
            if not h:raise ValueError('호텔 식별 실패')
            if h.get('property_token') and not any(x.get('rooms') for x in h.get('prices',[])):h=req(property_token=h['property_token'])
            def add(o,kind,source='Google Hotels',room='객실명 미제공',base=None):
                rate=o.get('rate_per_night') or {}; base=base or {}; price=None
                for k,tax in [('extracted_after_taxes_fees','세금 포함'),('extracted_before_taxes_fees','세금 별도'),('extracted_display_price','세금 여부 미확인'),('extracted_lowest','세금 여부 미확인')]:
                    if rate.get(k) is not None:price=rate[k];break
                if price is None:return
                typ=next((t for t,p in [('스위트','suite|스위트'),('트리플','triple|트리플'),('패밀리','family|패밀리'),('트윈','twin|트윈'),('더블','double|더블'),('킹','king|킹'),('퀸','queen|퀸'),('싱글','single|싱글')] if re.search(p,room,re.I)), '미확인')
                rows.append({'호텔명':name,'체크인':str(q.start),'체크아웃':str(q.end),'투숙인원':q.adults,'객실명':room,'객실유형':typ,'예약플랫폼':source,'1박요금':price,'세금조건':tax,'데이터구분':kind,'객실수용인원':base.get('num_guests'),'침대정보':json.dumps(base.get('beds',[]),ensure_ascii=False),'포함사항':json.dumps(o.get('inclusions',[]),ensure_ascii=False),'수집일시':datetime.now().isoformat(timespec='seconds')})
            add(h,'호텔 최저가')
            for p in (h.get('prices') or [])+(h.get('featured_prices') or []):
                s=p.get('source','미확인');add(p,'플랫폼 요금',s)
                for room in p.get('rooms') or []:
                    rn=room.get('name','객실명 미제공');add(room,'객실별 요금',s,rn,room)
                    for offer in room.get('rates') or []:add(offer,'객실별 상품',s,rn,room)
            if len(rows)==before:errors.append(name+': 요금 미제공')
        except Exception as e:errors.append(name+': '+(str(e) if isinstance(e,ValueError) else type(e).__name__))
    if not rows:raise HTTPException(502,' / '.join(errors) or '요금 없음')
    p=F/f'RM_{q.start}_{datetime.now():%Y%m%d_%H%M%S}.csv';pd.DataFrame(rows).drop_duplicates().to_csv(p,index=False,encoding='utf-8-sig');return {**analyze(p),'errors':errors}
