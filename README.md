<p align="center">
  <img src="./assets/AIGHT_Slogan.png" width="100%" alt="AIGHT Slogan">
</p>

**AI와 RIGHT(정답, 올바른 방향)** 의 결합으로, AI 기술을 활용해 마케팅의 새로운 방향과 정답을 제시하는 팀입니다.

---

## 🏨 About Project

### AI 기반 호텔 마케팅 및 운영 지원 시스템

AIGHT는 아르반호텔의 고객 리뷰 분석, 경쟁 호텔 요금 비교, 맞춤형 마케팅 프롬프트 제작, 캐릭터 이미지 생성을 하나의 웹사이트에서 지원하는 시스템입니다.

AI 기술과 데이터를 활용하여 호텔의 반복적인 마케팅 업무를 줄이고 효율적인 운영을 지원합니다.

---

## ✨ Key Features

| 기능 | 주요 내용 |
|:---|:---|
| 📊 리뷰 분석 | Google Maps, Trip.com, Tripadvisor 리뷰 수집 및 분석, 마케팅 활용 방안 제안 |
| 💰 호텔 요금 비교 (RM) | 아르반호텔과 경쟁 호텔의 객실별 요금 비교 |
| 📝 프롬프트 제작 | 타깃 국가, 언어, 홍보 채널별 맞춤형 프롬프트 생성 및 보관 |
| 🎨 캐릭터 제작 | 아리 & 루의 의상, 포즈 및 활동을 변경한 AI 이미지 생성 및 보관 |
| ⚙️ 설정 | 저장된 파일 및 프롬프트 삭제, 데이터 초기화 |

---

## 🔄 Workflow

```mermaid
flowchart TD
    A["AIGHT"]

    A --> B["리뷰 분석"]
    A --> C["호텔 요금 비교"]
    A --> D["프롬프트 제작"]
    A --> E["캐릭터 제작"]
    A --> F["설정"]

    B --> B1["리뷰 수집 및 분석"]
    B1 --> B2["마케팅 인사이트"]

    C --> C1["객실 요금 수집"]
    C1 --> C2["경쟁 호텔 요금 비교"]

    D --> D1["맞춤형 프롬프트 생성"]
    D1 --> D2["프롬프트 보관"]

    E --> E1["AI 이미지 생성"]
    E1 --> E2["캐릭터 보관"]

    F --> F1["파일 및 데이터 관리"]
```

---

## 🛠️ Tools & Technologies

| 구분 | 활용 기술 및 도구 |
|:---|:---|
| AI | OpenAI API, Prompt Engineering |
| 데이터 수집 | Python, Playwright |
| 데이터 분석 및 관리 | Pandas, CSV |
| UI/UX 디자인 | Figma |
| 개발 환경 | Visual Studio Code |
| 협업 및 버전 관리 | Notion, GitHub |

---

## 🎯 Expected Outcomes

- 반복적인 호텔 마케팅 업무 감소
- 고객 리뷰 기반 맞춤형 마케팅 전략 수립
- 경쟁 호텔 요금 비교를 통한 가격 조정 지원
- 국가별 맞춤형 홍보 콘텐츠 제작
- 아리 & 루를 활용한 호텔 브랜드 이미지 강화

---

<p align="center">
  <sub><b>“We make AI right” — AI로 마케팅의 새로운 정답을 만들다.</b></sub>
</p>

## 실행 방법

AIGHT 신규 UI
기존 AIGHT 폴더의 Frontend 및 Backend 폴더에 이 압축파일의 내용을 병합하세요. 기존 파일 삭제 불필요. AIGHT 루트에서 실행:
python3 -m pip install -r requirements.txt
python3 -m uvicorn Backend.aight_api:app --port 8000
http://127.0.0.1:8000
AI 인사이트는 AIGHT/.env에 OPENAI_API_KEY=발급받은키 설정 필요. 기존 리뷰 수집 CSV는 reviews 또는 data 폴더에 넣거나 화면에서 직접 업로드. CSV 필수 열: 리뷰 원문, 평점. 수집기 자동 실행은 미연동. 디자인 미완성 페이지는 빈 화면.
