import os,json
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from .review_service import store, records, combine, representative, ai_insights, local_insights
import pandas as pd
try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent/'.env')
except ImportError: pass
ROOT=Path(__file__).resolve().parent.parent
app=FastAPI()
class Selection(BaseModel):
    keys:list[str]
    language:str='전체 언어'
    platform:str='전체 플랫폼'
    start_date: str | None = None
    end_date: str | None = None
def selected(q):
    items=records(); keys=[k for k in q.keys if k in items]
    if not keys:return None
    d=combine(items,keys)
    if q.language!='전체 언어':d=d[d['언어']==q.language]
    if q.platform!='전체 플랫폼':d=d[d['출처']==q.platform]
    if q.start_date or q.end_date:
        from datetime import date
        try:
            start = date.fromisoformat(q.start_date) if q.start_date else None
            end = date.fromisoformat(q.end_date) if q.end_date else None
            if start and end and start > end: raise ValueError()
        except ValueError:
            raise HTTPException(400, '날짜 범위를 확인하세요.')
        dates = d['작성일'].map(lambda x: pd.to_datetime(x, errors='coerce'))
        dates = dates.map(lambda x: x.date() if pd.notna(x) else None)
        mask = dates.notna()
        if start: mask &= dates.map(lambda x: x is not None and x >= start)
        if end: mask &= dates.map(lambda x: x is not None and x <= end)
        d = d.loc[mask]
    return d
@app.get('/api/files')
def files():
    return [{'key':k,'name':name,'count':len(d),'platform':', '.join(d['출처'].unique())} for k,(name,d) in records().items()]
@app.post('/api/upload')
async def upload(files:list[UploadFile]=File(...)):
    keys=[]; errors=[]
    for f in files:
        try:keys.append(store(await f.read(),f.filename or 'reviews.csv'))
        except Exception as e:errors.append(str(e))
    return {'keys':keys,'errors':errors}
@app.post('/api/summary')
def summary(q:Selection):
    d=selected(q)
    if d is None:return {'count':None,'average':None,'positive':None,'negative':None}
    def row(p):
        r=representative(d,p)
        return None if r is None else json.loads(r.to_json(force_ascii=False))
    avg=d['평점'].mean()
    return {'count':len(d),'average':float(avg) if pd.notna(avg) else None,'positive':row(True),'negative':row(False)}
@app.post('/api/insights')
def insights(q:Selection):
    d=selected(q)
    if d is None or not d['본문 있음'].any():raise HTTPException(400,'분석할 리뷰 본문이 없습니다.')
    key=os.getenv('OPENAI_API_KEY')
    notice='OpenAI API Key 미설정'
    if key:
        try:
            result,evidence=ai_insights(d,q.language,key,os.getenv('OPENAI_MODEL','gpt-4.1-mini'))
            return {'result':result,'evidence':evidence,'mode':'ai'}
        except Exception as e:
            notice='AI 호출 실패: '+type(e).__name__
    result,evidence=local_insights(d,q.language)
    return {'result':result,'evidence':evidence,'mode':'local','notice':notice}
@app.get('/api/collected')
def collected():
    paths=sorted((ROOT/'reviews').glob('*.csv'))+sorted((ROOT/'data').glob('*.csv'))
    return [{'name':p.name,'folder':p.parent.name} for p in paths]
@app.get('/api/collected/{folder}/{name}')
def download(folder:str,name:str):
    if folder not in ('reviews','data') or Path(name).name!=name or not name.lower().endswith('.csv'):raise HTTPException(404)
    p=ROOT/folder/name
    if not p.is_file():raise HTTPException(404)
    return FileResponse(p,filename=name,media_type='text/csv')
@app.post('/api/manage/delete-reviews')
def delete_reviews(q:Selection):
    from .review_service import ROOT as REVIEW_ROOT
    available=records()
    for key in set(q.keys):
        if key in available:
            (REVIEW_ROOT / f'{key}.json').unlink(missing_ok=True)
    return {'ok':True}
from .rm_web import router as rm_router
app.include_router(rm_router)
# AIGHT_PROMPT_RESTART_V1
_AIGHT_PROMPT_MARKETS = {'중국': '20~30대 여성 친구 2~3인, 쇼핑 여행. 슈페리어·디럭스 트윈, 3인 프리미어 트윈을 후보로 고려. 침대 분리, 짐 공간, 서면 쇼핑 동선. 闺蜜三人房, 双床房 등 간체 표현. 춘절 얼리버드, 치킨 쿠폰 또는 레이트 체크아웃은 제안 단계. 중국 본토 리뷰 근거 부족에 유의.', '대만': '20~40대 친구·연인 및 부산 재방문객. 프리미어 트윈(보고서 38㎡)·디럭스 트윈, 캐리어 3개 공간, 서면 생활 동선. 飯店, CP值, 姊妹淘 등 대만식 번체 사용. 3인 패키지·재방문 쿠폰은 제안 단계.', '일본': '20~30대 여성 친구(女子旅), 모녀, 推し活 및 졸업여행. 슈페리어·모던 디럭스 트윈, 프리미어 트윈, 욕조 있는 트윈 및 시네마룸 후보. 분리 침대, 욕실 문·욕조·콘센트, 2박 3일 동선. 졸업여행 특가는 제안 단계.', '러시아': '의료관광·장기 체류객과 동반자, 중앙아시아 가족. 창문 있는 디럭스 더블·모던 디럭스, 가족용 프리미어 트윈, 주니어 스위트 후보. 결제 방법, 클리닉 거리, 세탁·전자레인지 안내. 7박 요금·현금 보증금·세탁 쿠폰은 제안 단계. 창문 전망 확인. VK·Yandex 직접 광고는 법무 검토 전 보류.', '영어권': '커플, 친구 2인, K콘텐츠 팬. 디럭스 더블·모던 디럭스 더블, 시네마룸 후보. 킹베드, 밝은 객실, 서면 접근성, 야간 문화. 개방형 욕실·창문 없음·소음 등 실제 조건을 투명하게 안내. 조용한 방 보장 및 3박 할인은 제안 단계.'}
_AIGHT_PROMPT_CHANNELS = {'인스타그램': '첫 문장 후킹, 짧은 캡션, CTA, 해시태그 3~5개, 사진 또는 릴스 구성 제안.', '메일': '제목, 미리보기 문구, 인사말, 개인화 가능한 본문, 단일 예약·문의 CTA, 마무리 인사.', '뉴스레터': '제목, 도입부, 핵심 소식, 객실 또는 여행 정보, 확인된 프로모션, 예약 안내를 구획별 작성.'}
_AIGHT_PROMPT_COMMON = '마케팅방안 PDF 기반 참고 전략이다. 고급화보다 친근한 MZ 톤. 입력 키워드와 목적에 관련된 내용만 선택한다. 객실명·면적·침대·창문·욕조·욕실 문·최대 인원·운영 정책은 확인 전 확정 사실로 쓰지 않는다. 할인·쿠폰·패키지는 제안이며 실제 혜택으로 홍보하지 않는다. 미확인 정보는 [확인 필요]로 표시하고 가격·예약 링크·행사 날짜를 창작하지 않는다. 국가별 선호는 보고서의 추론이며 개인에게 일반화하지 않는다.'
class PromptRequest(BaseModel):
    channel:str
    country:str
    language:str
    purpose:str
    keywords:str
@app.post('/api/prompt/generate')
def make_prompt(q:PromptRequest):
    key=os.getenv('OPENAI_API_KEY')
    if not key:raise HTTPException(400,'OpenAI API Key 미설정')
    if not q.keywords.strip():raise HTTPException(400,'핵심 키워드 입력 필요')
    try:
        import requests
        r=requests.post('https://api.openai.com/v1/chat/completions',headers={'Authorization':'Bearer '+key},json={'model':os.getenv('OPENAI_MODEL','gpt-4.1-mini'),'messages':[{'role':'system','content':'You are ARBAN HOTEL marketing prompt design assistant. The application already supplies mandatory channel, campaign, country, fact verification and bilingual format rules. Provide only concise optional campaign-specific editorial suggestions (not promotional copy and not a complete prompt), based on the user keywords and existing PDF-derived reference strategies. Use the selected channel and purpose, natural local phrasing, and only verified details; do not assert proposed benefits or invent hotel facts, dates, prices, links or stereotypes. Do not override mandatory rules. Return ONLY valid JSON with exactly two string keys: "en" (English suggestions) and "ko" (faithful Korean translation of those suggestions). No Markdown. If no useful suggestions, use empty strings.'},{'role':'user','content':json.dumps({**q.model_dump(), '채널별 지침': _AIGHT_PROMPT_CHANNELS.get(q.channel,''), 'PDF 참고 전략': _AIGHT_PROMPT_MARKETS.get(q.country,'해당 국가 별도 전략 없음'), '검증 지침': _AIGHT_PROMPT_COMMON},ensure_ascii=False)}]},timeout=60)
        r.raise_for_status()
        return {'text':r.json()['choices'][0]['message']['content']}
    except Exception:raise HTTPException(502,'AI 프롬프트 생성 실패')
from .holiday_service import router as holiday_router
app.include_router(holiday_router)
# AIGHT_UPDATE_20261207_V3
from .native_holidays import router as aight_native_holiday_router
app.include_router(aight_native_holiday_router)

# AIGHT_UPDATE_20261208_V6
from .aight_reset_v6 import router as aight_reset_v6_router
app.include_router(aight_reset_v6_router)
from .image_prompt_v8 import router as image_prompt_v8_router
app.include_router(image_prompt_v8_router)
# AIGHT_APIFY_V21
from .apify_v21 import router as apify_v21_router
app.include_router(apify_v21_router)
from .aight_v6_management import install as aight_v6_install
aight_v6_install(app)
app.mount('/', StaticFiles(directory=ROOT/'Frontend',html=True),name='frontend')

