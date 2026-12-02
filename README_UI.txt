AIGHT 신규 UI
기존 AIGHT 폴더의 Frontend 및 Backend 폴더에 이 압축파일의 내용을 병합하세요. 기존 파일 삭제 불필요. AIGHT 루트에서 실행:
python3 -m pip install -r requirements_ui.txt
python3 -m uvicorn Backend.aight_api:app --port 8000
http://127.0.0.1:8000
AI 인사이트는 AIGHT/.env에 OPENAI_API_KEY=발급받은키 설정 필요. 기존 리뷰 수집 CSV는 reviews 또는 data 폴더에 넣거나 화면에서 직접 업로드. CSV 필수 열: 리뷰 원문, 평점. 수집기 자동 실행은 미연동. 디자인 미완성 페이지는 빈 화면.
