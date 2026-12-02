import pandas as pd
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "data" / "rm"

files = sorted(FOLDER.glob("RM_*.csv"))

if not files:
    raise FileNotFoundError("수집된 RM CSV 파일이 없습니다.")

df = pd.read_csv(files[-1], encoding="utf-8-sig")

df["1박요금"] = pd.to_numeric(df["1박요금"], errors="coerce")
df = df.dropna(subset=["1박요금"])

# 호텔별 최저가
hotel_prices = df[df["데이터구분"] == "호텔 최저가"]

hotel_summary = hotel_prices.groupby("호텔명")["1박요금"].min()

# 객실별 상세 데이터
rooms = df[df["데이터구분"].isin([
    "객실별 요금", "객실별 상품"
])].copy()

rooms = rooms[
    rooms["객실명"].notna() &
    (rooms["객실명"] != "객실명 미제공")
]

# 객실 등급 분류
def room_grade(name):
    name = str(name).lower()

    grades = {
        "스위트": ["suite", "스위트"],
        "프리미어": ["premier", "프리미어"],
        "디럭스": ["deluxe", "디럭스"],
        "슈페리어": ["superior", "슈페리어"],
        "스탠다드": ["standard", "스탠다드"],
        "스튜디오": ["studio", "스튜디오"]
    }

    for grade, words in grades.items():
        if any(word in name for word in words):
            return grade

    return "등급 미확인"

rooms["객실등급"] = rooms["객실명"].apply(room_grade)

# 객실과 특수 상품 구분
def product_type(row):
    text = str(row["객실명"]).lower()

    if any(word in text for word in [
        "패키지", "package", "쿠폰", "coupon",
        "막걸리", "casino", "카지노",
        "late check", "늦은 체크인"
    ]):
        return "특수 상품"

    return "일반 상품 추정"

rooms["상품구분"] = rooms.apply(product_type, axis=1)

rooms = rooms.drop_duplicates()

# 객실명별 요금 요약
room_summary = rooms.groupby([
    "호텔명",
    "객실명",
    "객실등급",
    "객실유형",
    "상품구분",
    "세금조건"
], dropna=False).agg(
    최저요금=("1박요금", "min"),
    최고요금=("1박요금", "max"),
    평균요금=("1박요금", "mean"),
    예약플랫폼수=("예약플랫폼", "nunique")
).reset_index()

room_summary["평균요금"] = (
    room_summary["평균요금"].round().astype(int)
)

# 유사 객실 비교 후보
normal = room_summary[
    (room_summary["상품구분"] == "일반 상품 추정") &
    (room_summary["객실등급"] != "등급 미확인") &
    (room_summary["객실유형"] != "미확인") &
    (room_summary["세금조건"] != "세금 여부 미확인")
]

own = normal[normal["호텔명"] == "아르반호텔"]
others = normal[normal["호텔명"] != "아르반호텔"]

results = []

for _, room in own.iterrows():
    matches = others[
        (others["객실등급"] == room["객실등급"]) &
        (others["객실유형"] == room["객실유형"]) &
        (others["세금조건"] == room["세금조건"])
    ]

    if matches.empty:
        continue

    avg = matches.groupby("호텔명")["최저요금"].min().mean()
    price = room["최저요금"]

    difference = price - avg
    percent = difference / avg * 100 if avg else 0

    if percent > 10:
        advice = "가격 차이 및 시설 경쟁력 검토"
    elif percent < -10:
        advice = "예약 수요 확인 후 인상 가능성 검토"
    else:
        advice = "현재 요금 유지 검토"

    results.append({
        "아르반객실명": room["객실명"],
        "객실등급": room["객실등급"],
        "객실유형": room["객실유형"],
        "아르반요금": price,
        "경쟁호텔평균": round(avg),
        "가격차이": round(difference),
        "가격차이율(%)": round(percent, 2),
        "비교호텔수": matches["호텔명"].nunique(),
        "요금조정제안": advice,
        "비교상태": "유사 객실 후보 - 세부 예약 조건 확인 필요"
    })

comparison = pd.DataFrame(results, columns=[
    "아르반객실명", "객실등급", "객실유형",
    "아르반요금", "경쟁호텔평균", "가격차이",
    "가격차이율(%)", "비교호텔수",
    "요금조정제안", "비교상태"
])

# 분석 결과 저장
OUTPUT = FOLDER / "analysis"
OUTPUT.mkdir(exist_ok=True)

hotel_summary.to_csv(
    OUTPUT / "호텔별_최저가.csv",
    encoding="utf-8-sig"
)

room_summary.to_csv(
    OUTPUT / "객실별_요금.csv",
    index=False,
    encoding="utf-8-sig"
)

comparison.to_csv(
    OUTPUT / "경쟁호텔_객실비교.csv",
    index=False,
    encoding="utf-8-sig"
)

print("\n========== 호텔별 최저가 ==========")
print(hotel_summary)

print("\n========== 객실별 요금 ==========")
print(room_summary.to_string(index=False))

print("\n========== 경쟁 호텔 비교 ==========")
print(comparison.to_string(index=False))

print("\n분석 완료")
print(f"저장 위치: {OUTPUT}")