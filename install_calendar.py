from pathlib import Path
import shutil
import sys

src = Path(__file__).resolve().parent
root = Path(sys.argv[1]).expanduser().resolve() if len(sys.argv)>1 else Path.cwd()
changes = {}
def edit(name, pairs):
    p = root/name
    s = p.read_text(encoding='utf-8')
    for old,new in pairs:
        if new in s: continue
        if s.count(old)<1: raise SystemExit(f'기존 코드가 예상과 다릅니다: {name}: {old[:80]}')
        s=s.replace(old,new)
    changes[p]=s
edit('Frontend/app.js', [
    ("['settings', '설정', [[", "['holiday', '국가별 공휴일', []], ['settings', '설정', [["),
    ("const icon = k =>", "icons.holiday = '<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M7 3v4M17 3v4M3 10h18\"/>';\nconst icon = k =>"),
    ("'아리 & 루 이미지 생성', '서비스 환경 및 데이터 관리'", "'아리 & 루 이미지 생성', '국가별 공휴일 및 연휴 확인', '서비스 환경 및 데이터 관리'"),
    ("${group()}.webp", "${group()==='holiday'?'review':group()}.webp"),
    ("${e.dataset.group}.webp", "${e.dataset.group==='holiday'?'review':e.dataset.group}.webp"),
    ("page === 'rm' ? rmPage() : extraPage()", "page === 'rm' ? rmPage() : page === 'holiday' ? holidayPage() : extraPage()"),
    ("if (page === 'rm') bindRM()", "if (page === 'rm') bindRM(); if (page === 'holiday') bindHoliday()")
])
# group() mascot replacement occurs twice in original; handled separately below if needed.
edit('Backend/aight_api.py', [("app.mount('/',", "from .holiday_service import router as holiday_router\napp.include_router(holiday_router)\napp.mount('/',")])
p=root/'requirements_ui.txt'; s=p.read_text(encoding='utf-8'); changes[p]=s.rstrip()+'\n'+''.join(x+'\n' for x in ['holidays>=0.60','requests'] if not any(line.strip().split('>=')[0].split('==')[0]==x.split('>=')[0] for line in s.splitlines()))
p=root/'Frontend/app.js'; changes[p]+='\n'+(src/'Frontend/holiday.js').read_text(encoding='utf-8') if 'function holidayPage()' not in changes[p] else ''
# holiday declarations must exist before initial render; insert before first top-level render call.
s=changes[p]; marker='\nconst holidayCountries =';
if marker in s:
    original, extension=s.split(marker,1)
    import re
    # move extension to the very top: it depends only on built-in APIs during initialization.
    changes[p]='const holidayCountries ='+extension+'\n'+original
p=root/'Frontend/style.css'; s=p.read_text(encoding='utf-8'); changes[p]=s if '.holiday-filter{' in s else s+'\n'+(src/'Frontend/holiday.css').read_text(encoding='utf-8')
p=root/'Backend/holiday_service.py'; changes[p]=(src/'Backend/holiday_service.py').read_text(encoding='utf-8')
backup=root/'calendar_backup'; backup.mkdir(exist_ok=True)
for p,s in changes.items():
    if p.exists():
        dest=backup/p.relative_to(root); dest.parent.mkdir(parents=True,exist_ok=True)
        if not dest.exists(): shutil.copy2(p,dest)
    p.write_text(s,encoding='utf-8')
print('공휴일 달력 적용 완료. 기존 파일 백업: ',backup)
