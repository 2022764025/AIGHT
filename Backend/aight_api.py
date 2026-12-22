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
def selected(q):
    items=records(); keys=[k for k in q.keys if k in items]
    if not keys:return None
    d=combine(items,keys)
    if q.language!='전체 언어':d=d[d['언어']==q.language]
    if q.platform!='전체 플랫폼':d=d[d['출처']==q.platform]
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
        r=requests.post('https://api.openai.com/v1/chat/completions',headers={'Authorization':'Bearer '+key},json={'model':os.getenv('OPENAI_MODEL','gpt-4.1-mini'),'messages':[{'role':'system','content':'당신은 호텔 마케팅 프롬프트 설계자입니다. 홍보 문안 자체가 아니라 다른 AI에 복사하여 사용할 수 있는 구체적인 한국어 프롬프트를 작성하세요. 역할, 목표, 타깃 시장, 작성 언어, 핵심 소재, 채널별 형식, 홍보 목적에 맞는 구성, 사실 검증, 행동 유도, 한국어 검토 번역 및 출력 형식을 포함하세요. 미확인 호텔 정보나 국가별 고정관념을 만들지 마세요.'},{'role':'user','content':json.dumps(q.model_dump(),ensure_ascii=False)}]},timeout=60)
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
app.mount('/', StaticFiles(directory=ROOT/'Frontend',html=True),name='frontend')

