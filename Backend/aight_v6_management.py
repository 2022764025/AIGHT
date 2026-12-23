"""AIGHT V6: local review metadata and password-protected personal API-key vault."""
from pathlib import Path
from contextlib import contextmanager
from datetime import datetime, timezone
from threading import RLock
from collections import defaultdict, deque
from urllib.parse import urlencode, urlsplit
from urllib.request import Request as URLRequest, build_opener, HTTPRedirectHandler
import hashlib, hmac, json, os, secrets, sqlite3, time, unicodedata, re

from fastapi import APIRouter, HTTPException, Request, Response
from starlette.concurrency import iterate_in_threadpool, run_in_threadpool
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag

router = APIRouter(prefix='/api/aight/v6')
# Outside the Git project and static files; no plaintext API key or password is persisted.
PROJECT = Path(__file__).resolve().parent.parent
PRIVATE = Path.home() / '.aight_private' / hashlib.sha256(str(PROJECT).encode()).hexdigest()[:16]
DB = PRIVATE / 'management.sqlite3'
NAMES = ('Google Maps', 'Tripadvisor', 'Trip.com')
COOKIE = 'aight_v6_session'
TTL = 8 * 60 * 60
LOCK = RLock()
SESSIONS = {}
DIRECT_SESSIONS = {}  # Session identity only; never includes an API key.
ATTEMPTS = defaultdict(deque)

def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')

@contextmanager
def database():
    PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    if os.name != 'nt':
        PRIVATE.chmod(0o700)
    if not DB.exists():
        try:
            fd = os.open(DB, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            os.close(fd)
        except FileExistsError:
            pass
    if os.name != 'nt':
        DB.chmod(0o600)
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    c.execute('PRAGMA secure_delete=ON')
    try:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, canonical TEXT NOT NULL UNIQUE,
            auth_salt BLOB NOT NULL, verifier BLOB NOT NULL, admin INTEGER NOT NULL DEFAULT 0,
            vault_salt BLOB, nonce BLOB, ciphertext BLOB, updated TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS activity (
            id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, name TEXT NOT NULL,
            action TEXT NOT NULL, outcome TEXT NOT NULL, count INTEGER,
            os_name TEXT, browser_name TEXT
        );
        """)
        # Legacy V6 administrator was created by CLI, not by vault registration.
        with LOCK, c:
            columns={r['name'] for r in c.execute('PRAGMA table_info(users)')}
            if 'vault_registered' not in columns:
                c.execute('ALTER TABLE users ADD COLUMN vault_registered INTEGER NOT NULL DEFAULT 0')
                c.execute('UPDATE users SET vault_registered=1 WHERE admin=0 OR ciphertext IS NOT NULL')
            # V6 CLI-only administrator rows had no opt-in vault. Remove those empty
            # bootstrap accounts, retaining all opted-in cards, encrypted keys and logs.
            c.execute('DELETE FROM users WHERE admin=1 AND vault_registered=0 AND ciphertext IS NULL')
            c.execute('UPDATE users SET admin=0 WHERE admin=1')
            c.execute('CREATE TABLE IF NOT EXISTS auth_attempts (kind TEXT, label TEXT, at REAL)')
            c.execute('CREATE INDEX IF NOT EXISTS auth_attempts_lookup ON auth_attempts(kind,label,at)')
            # Additive migration: old records remain intact and their device fields stay NULL.
            activity_columns={r['name'] for r in c.execute('PRAGMA table_info(activity)')}
            if 'os_name' not in activity_columns:
                c.execute('ALTER TABLE activity ADD COLUMN os_name TEXT')
            if 'browser_name' not in activity_columns:
                c.execute('ALTER TABLE activity ADD COLUMN browser_name TEXT')
        with c:
            yield c
    finally:
        c.close()

# Store only coarse, allowlisted OS/browser labels. Never retain the raw User-Agent,
# IP address, device identifier, URL, request headers, API key or password in activity.
OS_NAMES = frozenset(('macOS','Windows','iOS','iPadOS','Android','ChromeOS','Linux','확인 불가'))
BROWSER_NAMES = frozenset(('Chrome','Edge','Safari','Firefox','Opera','Samsung Internet','Whale','Chromium','Internet Explorer','확인 불가'))

def client_labels(headers):
    ua = str(headers.get('user-agent',''))[:4096].lower()
    # Client hints (when sent by a browser) supplement the User-Agent. Accept fixed names only.
    hint = str(headers.get('sec-ch-ua-platform',''))[:80].strip().strip('"').lower()
    known_platforms = {'macos':'macOS','windows':'Windows','android':'Android',
                       'ios':'iOS','ipados':'iPadOS','chrome os':'ChromeOS','chromium os':'ChromeOS','linux':'Linux'}
    if 'windows phone' in ua:
        os_name = 'Windows'
    elif 'ipad' in ua:
        os_name = 'iPadOS'
    elif 'iphone' in ua or 'ipod' in ua:
        os_name = 'iOS'
    elif 'android' in ua:
        os_name = 'Android'
    elif 'cros' in ua:
        os_name = 'ChromeOS'
    elif 'windows' in ua:
        os_name = 'Windows'
    elif 'macintosh' in ua or 'mac os x' in ua:
        # iPads using desktop-mode UA can report macOS; do not guess hardware.
        os_name = known_platforms.get(hint,'macOS') if hint in ('ios','ipados') else 'macOS'
    elif 'linux' in ua:
        os_name = known_platforms.get(hint,'Linux')
    else:
        os_name = known_platforms.get(hint,'확인 불가')

    if any(x in ua for x in ('edg/','edga/','edgios/','edge/')):
        browser = 'Edge'
    elif any(x in ua for x in ('opr/','opera/','opera mini','opios/')):
        browser = 'Opera'
    elif 'samsungbrowser/' in ua:
        browser = 'Samsung Internet'
    elif 'whale/' in ua:
        browser = 'Whale'
    elif 'firefox/' in ua or 'fxios/' in ua:
        browser = 'Firefox'
    elif 'chromium/' in ua:
        browser = 'Chromium'
    elif 'chrome/' in ua or 'crios/' in ua:
        browser = 'Chrome'
    elif 'safari/' in ua and 'version/' in ua:
        browser = 'Safari'
    elif 'msie ' in ua or 'trident/' in ua:
        browser = 'Internet Explorer'
    else:
        browser = '확인 불가'
    return os_name,browser

def audit(name, action, outcome='완료', count=None, *, labels=None):
    os_name, browser = labels if labels is not None else (None,None)
    if os_name is not None and os_name not in OS_NAMES:
        os_name = '확인 불가'
    if browser is not None and browser not in BROWSER_NAMES:
        browser = '확인 불가'
    with database() as c:
        c.execute('INSERT INTO activity(at,name,action,outcome,count,os_name,browser_name) VALUES(?,?,?,?,?,?,?)',
                  (now(), name or '미인증 방문자', action, outcome, count, os_name, browser))

def safe_audit(*args, req=None):
    try:
        audit(*args, labels=client_labels(req.headers) if req is not None else None)
    except Exception:
        # An audit failure must not change the existing result of a paid collection.
        pass

def secure(req):
    host = req.url.hostname
    if req.url.scheme != 'https' and (host not in ('localhost', '127.0.0.1', '::1') or not req.client or req.client.host not in ('127.0.0.1', '::1')):
        raise HTTPException(403, 'API 관리에는 HTTPS 또는 localhost 연결이 필요합니다.')
    origin = req.headers.get('origin')
    expected = f'{req.url.scheme}://{req.url.netloc}'
    if origin and origin.rstrip('/') != expected.rstrip('/'):
        raise HTTPException(403, '허용되지 않은 요청입니다.')
    if req.headers.get('sec-fetch-site') == 'cross-site':
        raise HTTPException(403, '허용되지 않은 요청입니다.')

async def payload(req):
    secure(req)
    try:
        if 'application/json' not in req.headers.get('content-type', '').lower():
            raise ValueError()
        raw = await req.body()
        if len(raw) > 16000:
            raise ValueError()
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError()
        return data
    except Exception:
        raise HTTPException(400, '입력값을 확인하세요.') from None

def password(value, new=False):
    if not isinstance(value, str) or not 1 <= len(value) <= 128:
        raise HTTPException(400, '비밀번호를 확인하세요.')
    if new and not re.fullmatch(r'[0-9]{4}', value):
        raise HTTPException(400, '비밀번호는 숫자 4자리로 설정하세요.')
    return value

def display_name(value):
    if not isinstance(value, str):
        raise HTTPException(400, '이름을 입력하세요.')
    name = unicodedata.normalize('NFKC', value).strip()
    if not 1 <= len(name) <= 40 or not all(c.isalnum() or c in ' _-.' for c in name):
        raise HTTPException(400, '이름은 1~40자의 문자, 숫자, 공백으로 입력하세요.')
    return name, name.casefold()

def key_value(value, optional=False):
    if not isinstance(value, str):
        raise HTTPException(400, 'API 키를 확인하세요.')
    value = value.strip()
    if optional and not value:
        return ''
    if not 8 <= len(value) <= 1024 or any(ord(x) < 33 or ord(x) > 126 for x in value):
        raise HTTPException(400, 'API 키를 확인하세요.')
    return value

def pepper():
    # Separate local server secret; old V6 verifiers remain readable.
    path=PRIVATE/'pin_secret'
    with LOCK:
        try:
            fd=os.open(path,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
        except FileExistsError:
            pass
        else:
            with os.fdopen(fd,'wb') as f:
                f.write(secrets.token_bytes(32))
                f.flush()
                os.fsync(f.fileno())
        value=path.read_bytes()
        if os.name!='nt': path.chmod(0o600)
        if len(value)!=32: raise HTTPException(500,'보관함 서버 암호화 설정을 확인하세요.')
        return value

def new_salt():
    return b'V7'+secrets.token_bytes(16)

def derived(pw, salt, purpose):
    material=pw.encode()
    if len(salt)==18 and salt.startswith(b'V7'):
        material=hmac.new(pepper(),purpose+material,hashlib.sha256).digest()
    return hashlib.scrypt(material, salt=purpose + salt, n=32768, r=8, p=1, dklen=32, maxmem=96*1024*1024)

def encrypt(uid, pw, value):
    if not value:
        return None, None, None
    salt, nonce = new_salt(), secrets.token_bytes(12)
    k = derived(pw, salt, b'aight-v6-vault:')
    return salt, nonce, AESGCM(k).encrypt(nonce, value.encode(), uid.encode())

def decrypt(row, pw):
    if row['ciphertext'] is None:
        return ''
    try:
        k = derived(pw, row['vault_salt'], b'aight-v6-vault:')
        return AESGCM(k).decrypt(row['nonce'], row['ciphertext'], row['id'].encode()).decode()
    except (InvalidTag, ValueError, UnicodeError):
        raise HTTPException(409, '암호화된 키를 읽을 수 없습니다.') from None

def create_user(name, pw, value=''):
    name, canonical = display_name(name)
    pw = password(pw, True)
    uid = secrets.token_hex(16)
    auth = new_salt()
    try:
        with database() as c:
            verifier = derived(pw, auth, b'aight-v6-auth:')
            salt, nonce, encrypted = encrypt(uid, pw, value)
            c.execute('INSERT INTO users(id,name,canonical,auth_salt,verifier,admin,vault_salt,nonce,ciphertext,updated,vault_registered) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                      (uid, name, canonical, auth, verifier, 0, salt, nonce, encrypted, now(), 1))
    except sqlite3.IntegrityError:
        raise HTTPException(409, '이미 등록된 사용자 이름입니다.') from None
    return uid

def user_row(uid):
    if not isinstance(uid, str) or len(uid) != 32:
        return None
    with database() as c:
        return c.execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone()

def session_user(req):
    sid = req.cookies.get(COOKIE, '')
    if not sid or len(sid) > 100:
        return None
    digest = hashlib.sha256(sid.encode()).digest()
    with LOCK:
        entry = SESSIONS.get(digest)
        if not entry or entry[1] < time.monotonic():
            SESSIONS.pop(digest, None)
            return None
    return user_row(entry[0])

def direct_identity(req):
    sid=req.cookies.get(COOKIE,'')
    if not sid or len(sid)>100:return None
    digest=hashlib.sha256(sid.encode()).digest()
    with LOCK:
        entry=DIRECT_SESSIONS.get(digest)
        if not entry or entry[1]<time.monotonic():
            DIRECT_SESSIONS.pop(digest,None)
            return None
        return dict(entry[0])

def audit_identity(req):
    row=session_user(req)
    if row:return row['name']
    direct=direct_identity(req)
    return direct['name']+' (직접 입력)' if direct else None

def public(row):
    return {'id': row['id'], 'name': row['name'],
            'hasKey': row['ciphertext'] is not None, 'updated': row['updated']}

def revoke(uid):
    with LOCK:
        for sid, entry in list(SESSIONS.items()):
            if entry[0] == uid:
                SESSIONS.pop(sid, None)

def revoke_current(req):
    sid = req.cookies.get(COOKIE, '')
    if sid:
        with LOCK:
            digest=hashlib.sha256(sid.encode()).digest()
            SESSIONS.pop(digest, None)
            DIRECT_SESSIONS.pop(digest, None)

def start_session(req, response, row):
    revoke_current(req)
    sid = secrets.token_urlsafe(32)
    with LOCK:
        current = time.monotonic()
        for old, entry in list(SESSIONS.items()):
            if entry[1] < current:
                SESSIONS.pop(old, None)
        SESSIONS[hashlib.sha256(sid.encode()).digest()] = (row['id'], current+TTL)
    response.set_cookie(COOKIE, sid, httponly=True, samesite='strict',
                        secure=req.url.scheme == 'https', max_age=TTL, path='/')

def start_direct_session(req,response,name):
    revoke_current(req)
    sid=secrets.token_urlsafe(32)
    identity={'id':secrets.token_hex(16),'name':name}
    with LOCK:
        current=time.monotonic()
        for old,entry in list(DIRECT_SESSIONS.items()):
            if entry[1]<current:DIRECT_SESSIONS.pop(old,None)
        DIRECT_SESSIONS[hashlib.sha256(sid.encode()).digest()]=(identity,current+TTL)
    response.set_cookie(COOKIE,sid,httponly=True,samesite='strict',secure=req.url.scheme=='https',max_age=TTL,path='/')
    return identity

def throttle(req, who, maximum=5, window=300):
    address = req.client.host if req.client else 'unknown'
    t = time.time()
    with LOCK, database() as c:
        c.execute('BEGIN IMMEDIATE')
        c.execute('DELETE FROM auth_attempts WHERE at<?',(t-window,))
        for kind,label,limit in [('ip',address,maximum*6),('account',who,maximum)]:
            n=c.execute('SELECT COUNT(*) FROM auth_attempts WHERE kind=? AND label=?',(kind,label)).fetchone()[0]
            if n>=limit:
                raise HTTPException(429,'인증 시도 횟수를 초과했습니다. 5분 후 다시 시도하세요.')
        c.executemany('INSERT INTO auth_attempts VALUES(?,?,?)',[('ip',address,t),('account',who,t)])

def clear_attempts(uid):
    with database() as c:
        c.execute("DELETE FROM auth_attempts WHERE kind='account' AND label=?",(uid,))

def verify(req, data):
    uid = data.get('id')
    pw = password(data.get('password'))
    who=str(uid)[:80]
    throttle(req,who)
    row = user_row(uid)
    if row is None or not hmac.compare_digest(derived(pw, row['auth_salt'], b'aight-v6-auth:'), row['verifier']):
        raise HTTPException(401, '사용자 또는 비밀번호가 올바르지 않습니다.')
    clear_attempts(who)
    return row, pw

def owner(req, row):
    current=session_user(req)
    if not current or current['id']!=row['id']:
        raise HTTPException(403,'등록한 본인만 수정하거나 삭제할 수 있습니다.')

@router.get('/users')
def users(req: Request):
    secure(req)
    with database() as c:
        rows = c.execute('SELECT * FROM users WHERE vault_registered=1 ORDER BY name COLLATE NOCASE').fetchall()
    current = session_user(req)
    # Display names and key registration status only. No encrypted payload is exposed.
    return {'users': [public(r) for r in rows], 'me': public(current) if current else None, 'direct':direct_identity(req)}

@router.post('/register')
async def register(req: Request, response: Response):
    data = await payload(req)
    name, canonical = display_name(data.get('name'))
    throttle(req, 'register:'+canonical, maximum=4)
    pw = password(data.get('password'), True)
    value = key_value(data.get('key',''), True)
    uid = await run_in_threadpool(create_user, name, pw, value)
    row = user_row(uid)
    start_session(req, response, row)
    safe_audit(row['name'], '사용자 등록', req=req)
    return {'user': public(row)}

@router.post('/unlock')
async def unlock(req: Request, response: Response):
    data = await payload(req)
    row, pw = await run_in_threadpool(verify, req, data)
    if not row['vault_registered']:
        raise HTTPException(403,'등록된 사용자 카드가 없습니다.')
    # Do not implicitly reveal keys when just authenticating.
    reveal = data.get('reveal') is True
    result = {'user': public(row)}
    if reveal:
        result['key'] = await run_in_threadpool(decrypt, row, pw)
    start_session(req, response, row)
    safe_audit(row['name'], 'API 키 잠금 해제' if reveal else '로그인', req=req)
    return result

@router.post('/edit')
async def edit(req: Request, response: Response):
    data = await payload(req)
    row, pw = await run_in_threadpool(verify, req, data)
    owner(req,row)
    if not row['vault_registered']:
        raise HTTPException(404,'등록된 사용자 카드가 없습니다.')
    name, canonical = display_name(data.get('name',row['name']))
    renamed = name != row['name']
    credentials_changed = bool(data.get('key') or data.get('newPassword'))
    if not renamed and not credentials_changed:
        raise HTTPException(400,'변경할 내용을 입력하세요.')
    # A name-only edit preserves the existing id, password verifier and encrypted key.
    if credentials_changed:
        value = key_value(data['key']) if data.get('key') else await run_in_threadpool(decrypt,row,pw)
        new_pw = password(data['newPassword'], True) if data.get('newPassword') else pw
        salt, nonce, encrypted = await run_in_threadpool(encrypt, row['id'], new_pw, value)
        auth = new_salt()
        verifier = await run_in_threadpool(derived, new_pw, auth, b'aight-v6-auth:')
    else:
        auth,verifier,salt,nonce,encrypted=(row[k] for k in ('auth_salt','verifier','vault_salt','nonce','ciphertext'))
    try:
        with LOCK, database() as c:
            # Prevent a simultaneous edit from being overwritten by stale values.
            current=c.execute('SELECT * FROM users WHERE id=?',(row['id'],)).fetchone()
            if current is None or any(current[k]!=row[k] for k in ('name','canonical','verifier','ciphertext')):
                raise HTTPException(409,'사용자 정보가 변경되었습니다. 다시 시도하세요.')
            c.execute('UPDATE users SET name=?,canonical=?,auth_salt=?,verifier=?,vault_salt=?,nonce=?,ciphertext=?,updated=? WHERE id=?',
                      (name,canonical,auth,verifier,salt,nonce,encrypted,now(),row['id']))
    except sqlite3.IntegrityError:
        raise HTTPException(409,'이미 등록된 사용자 이름입니다.') from None
    updated = user_row(row['id'])
    if credentials_changed:
        revoke(row['id'])
        start_session(req, response, updated)
    if renamed:
        safe_audit(updated['name'], '사용자 이름 수정', req=req)
    if credentials_changed:
        safe_audit(updated['name'], 'API 보관함 수정', req=req)
    return {'user': public(updated),'credentialsChanged':credentials_changed}

@router.post('/delete')
async def delete(req: Request, response: Response):
    data = await payload(req)
    row, _ = await run_in_threadpool(verify, req, data)
    owner(req,row)
    if not row['vault_registered']:
        raise HTTPException(404,'등록된 사용자 카드가 없습니다.')
    with database() as c:
        c.execute('DELETE FROM users WHERE id=?',(row['id'],))
    revoke(row['id'])
    response.delete_cookie(COOKIE,path='/')
    safe_audit(row['name'],'사용자 카드 삭제', req=req)
    return {'ok':True,'user':None}

@router.post('/logout')
async def logout(req: Request, response: Response):
    await payload(req)
    who=audit_identity(req)
    revoke_current(req)
    response.delete_cookie(COOKIE, path='/')
    if who:
        safe_audit(who, '로그아웃', req=req)
    return {'ok': True}

@router.get('/history')
def activity(req: Request):
    secure(req)
    # No administrator system. Local owner can open directly. On a remotely hosted
    # demo require a normal registered-user session rather than publishing names.
    local=req.url.hostname in ('localhost','127.0.0.1','::1') and req.client and req.client.host in ('127.0.0.1','::1')
    if not local and not session_user(req):
        raise HTTPException(403,'외부 접속에서는 사용자 카드에서 로그인 후 기록을 확인하세요.')
    with database() as c:
        rows = c.execute('SELECT id,at,name,action,outcome,count,os_name AS os,browser_name AS browser FROM activity ORDER BY id DESC LIMIT 300').fetchall()
    return {'rows': [dict(r) for r in rows]}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def account_lookup(value):
    # SerpApi official Account API. Does not consume search quota. Never log the query/response.
    try:
        url = 'https://serpapi.com/account.json?' + urlencode({'api_key': value})
        req = URLRequest(url, headers={'Accept':'application/json'})
        with build_opener(NoRedirect()).open(req, timeout=15) as response:
            item = json.loads(response.read(1024*1024))
        left = item.get('total_searches_left')
        if isinstance(left, bool) or not isinstance(left, (int,float)) or left < 0:
            raise ValueError()
        return int(left)
    except Exception:
        raise HTTPException(400, 'SerpApi 연결을 확인하세요. API 키 또는 네트워크 오류입니다.') from None

@router.post('/connect')
async def connect(req: Request,response:Response):
    data = await payload(req)
    name,_=display_name(data.get('name'))
    value = key_value(data.get('key'))
    if name==value:
        raise HTTPException(400,'사용자 이름과 API 키를 구분해서 입력하세요.')
    # Manual name is an unverified session label, never vault registration.
    who=name+' (직접 입력)'
    try:
        remaining = await run_in_threadpool(account_lookup, value)
    except HTTPException:
        safe_audit(who, 'API 연결', '실패', req=req)
        raise
    direct=start_direct_session(req,response,name)
    safe_audit(who, 'API 연결', req=req)
    return {'credit': remaining, 'user':None,'direct':direct}

@router.post('/connect-saved')
async def connect_saved(req:Request,response:Response):
    data=await payload(req)
    row,pw=await run_in_threadpool(verify,req,data)
    if not row['vault_registered'] or row['ciphertext'] is None:
        raise HTTPException(400,'저장된 API 키가 없습니다.')
    value=await run_in_threadpool(decrypt,row,pw)
    try:
        remaining=await run_in_threadpool(account_lookup,value)
    except HTTPException:
        safe_audit(row['name'],'API 연결','실패', req=req)
        raise
    current=user_row(row['id'])
    if not current or current['verifier']!=row['verifier'] or current['ciphertext']!=row['ciphertext']:
        raise HTTPException(409,'사용자 정보가 변경되었습니다. 다시 연결하세요.')
    # Only after successful validation does the active authenticated user change.
    start_session(req,response,current)
    safe_audit(current['name'],'API 연결', req=req)
    # Existing collector accepts the key in memory-only HTTP headers; no plaintext
    # file, database, localStorage, URL or audit log is written by this route.
    return {'credit':remaining,'user':public(current),'direct':None,'key':value}

@router.post('/disconnect')
async def disconnect(req: Request,response:Response):
    await payload(req)
    who=audit_identity(req)
    # One disconnect action ends both API use and the current authenticated session.
    revoke_current(req)
    response.delete_cookie(COOKIE,path='/')
    if who:
        safe_audit(who,'API 연결 해제', req=req)
    return {'ok':True}

@router.post('/credit')
async def credit(req: Request):
    data=await payload(req)
    return {'credit':await run_in_threadpool(account_lookup,key_value(data.get('key')))}

def review_metadata():
    from . import review_service as rs
    items=rs.records()
    state={}
    try:
        from .apify_v21 import read_state
        state=read_state()
    except (ImportError, AttributeError, OSError, ValueError):
        pass
    if not isinstance(state,dict): state={}
    import pandas as pd
    frames=[frame for _,frame in items.values() if not frame.empty and '출처' in frame]
    data=pd.concat(frames,ignore_index=True) if frames else pd.DataFrame()
    result={}
    for name in NAMES:
        rows=data.loc[data['출처']==name].copy() if not data.empty else pd.DataFrame()
        if '리뷰 ID' in rows:
            ids=rows['리뷰 ID'].fillna('').astype(str).str.strip()
            rows=rows.loc[~(ids.ne('') & ids.duplicated())]
        dates=[]
        if '작성일' in rows:
            for val in rows['작성일']:
                try:
                    dt=pd.to_datetime(val,errors='coerce')
                    if pd.notna(dt): dates.append(dt.date().isoformat())
                except (ValueError,TypeError,OverflowError):
                    pass
        # Keep Trip.com state from the collector, including unsupported/unavailable status.
        p=state.get(name,{})
        if not isinstance(p,dict):p={}
        n=p.get('newCount')
        result[name]={'count':len(rows),'firstDate':min(dates,default=None),'lastDate':max(dates,default=None),
                      'newCount':n if isinstance(n,int) and n>=0 else None,
                      'lastCollectedAt':p.get('lastCollectedAt'),'status':p.get('status')}
    return {'platforms':result,'keys':list(items),'total':sum(p['count'] for p in result.values())}

@router.get('/reviews')
def reviews():
    # Read existing local data; no scraper call and no watermark changes.
    return review_metadata()

def install(app):
    app.include_router(router)
    @app.middleware('http')
    async def v6_audit(req, call_next):
        path=req.url.path
        tracked=path in ('/api/apify/review','/api/apify/rm') and req.method=='POST'
        visiting=path=='/' and req.method=='GET'
        who=None
        if tracked or visiting:
            try:
                who=await run_in_threadpool(audit_identity,req)
            except Exception:
                pass
        try:
            response=await call_next(req)
        except Exception:
            if tracked:
                await run_in_threadpool(safe_audit,who,'리뷰 수집' if path.endswith('/review') else '호텔 요금 비교','실패', req=req)
            raise
        if path.startswith('/api/aight/v6/'):
            response.headers['Cache-Control']='no-store'
            response.headers['Pragma']='no-cache'
        if visiting:
            await run_in_threadpool(safe_audit,who,'사이트 접속','완료' if response.status_code<400 else '실패', req=req)
        if tracked:
            outcome='완료' if 200<=response.status_code<300 else '실패'
            count=None
            # Preserve the original response exactly; inspect only known non-secret fields.
            if 'application/json' in response.headers.get('content-type','') and hasattr(response,'body_iterator'):
                raw=b''.join([part async for part in response.body_iterator])
                response.body_iterator=iterate_in_threadpool(iter([raw]))
                try:
                    item=json.loads(raw)
                    if item.get('ok') is False: outcome='실패'
                    if path.endswith('/review'):
                        nums=[v.get('newCount') for v in (item.get('platforms') or {}).values() if isinstance(v,dict)]
                        nums=[n for n in nums if type(n) is int and n>=0]
                        if nums: count=sum(nums)
                    elif isinstance(item.get('rows'),list): count=len(item['rows'])
                except (ValueError,TypeError,AttributeError):
                    pass
            await run_in_threadpool(safe_audit,who,'리뷰 수집' if path.endswith('/review') else '호텔 요금 비교',outcome,count, req=req)
        return response


@router.post('/history-delete')
async def history_delete(req: Request):
    data=await payload(req)
    throttle(req,'history-delete')
    pw=data.get('password')
    if not isinstance(pw,str) or len(pw)>128 or not hmac.compare_digest(hashlib.pbkdf2_hmac('sha256',pw.encode(),b'aight-history-v11',200000).hex(),'a0c84b2768001c737f50a1d073bb8749b82e84ee0eb291e60a204200f8368bb1'):
        raise HTTPException(403,'비밀번호가 일치하지 않습니다.')
    clear_attempts('history-delete')
    mode=data.get('mode')
    if mode=='verify': return {'ok':True}
    with LOCK, database() as c:
        if mode=='all': result=c.execute('DELETE FROM activity')
        elif mode=='selected':
            ids=data.get('ids')
            if not isinstance(ids,list) or not ids or len(ids)>300 or any(type(i) is not int or i<=0 for i in ids):
                raise HTTPException(400,'삭제할 기록을 선택하세요.')
            result=c.execute('DELETE FROM activity WHERE id IN ('+','.join('?' for _ in ids)+')',ids)
        else: raise HTTPException(400,'잘못된 요청입니다.')
        count=result.rowcount
    return {'ok':True,'deleted':count}
