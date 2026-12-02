import os
import json
import requests
import pandas as pd

from pathlib import Path
from datetime import datetime, timedelta
from dotenv import load_dotenv
from getpass import getpass

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

API_KEY = os.getenv("SERPAPI_API_KEY")

if not API_KEY:
    API_KEY = getpass("SerpApi API Key 입력: ")

HOTELS = [
    ("아르반호텔", "Arban Hotel Busan", ["arban", "아르반"]),
    ("라이온호텔", "Lion Hotel Seomyeon Busan", ["lion", "라이온"]),
    ("하운드호텔", "Hound Hotel Seomyeon Busan", ["hound", "하운드"]),
    ("레니스호텔", "Lenith Hotel Seomyeon Busan", ["lenith", "레니스"]),
    ("덴바스타호텔", "Denbasta Central Hotel Seomyeon", ["denbasta", "덴바스타"])
]

CHECK_IN = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
CHECK_OUT = (datetime.now() + timedelta(days=2)).strftime("%Y-%m-%d")

ADULTS = 2

OUTPUT = ROOT / "data" / "rm"
OUTPUT.mkdir(parents=True, exist_ok=True)


def request_hotels(**kwargs):
    params = {
        "engine": "google_hotels",
        "api_key": API_KEY,
        "check_in_date": CHECK_IN,
        "check_out_date": CHECK_OUT,
        "adults": ADULTS,
        "currency": "KRW",
        "gl": "kr",
        "hl": "ko",
        **kwargs
    }

    response = requests.get(
        "https://serpapi.com/search.json",
        params=params,
        timeout=90
    )

    data = response.json()

    if "error" in data:
        raise RuntimeError(data["error"])

    if response.status_code != 200:
        raise RuntimeError(f"HTTP 오류: {response.status_code}")

    return data


def find_hotel(query, aliases):
    data = request_hotels(q=query)

    if data.get("name"):
        candidates = [data]
    else:
        candidates = data.get("properties", [])

    for hotel in candidates:
        name = hotel.get("name", "").lower()

        if any(alias.lower() in name for alias in aliases):
            return hotel

    return None


def get_price(data):
    rate = data.get("rate_per_night") or {}

    if rate.get("extracted_after_taxes_fees") is not None:
        return rate["extracted_after_taxes_fees"], "세금 포함"

    if rate.get("extracted_before_taxes_fees") is not None:
        return rate["extracted_before_taxes_fees"], "세금 별도"

    return rate.get("extracted_display_price",
                    rate.get("extracted_lowest")), "세금 여부 미확인"


def room_type(name):
    name = name.lower()

    groups = {
        "스위트": ["suite", "스위트"],
        "트리플": ["triple", "트리플"],
        "패밀리": ["family", "패밀리"],
        "트윈": ["twin", "트윈"],
        "더블": ["double", "더블"],
        "킹": ["king", "킹"],
        "퀸": ["queen", "퀸"],
        "싱글": ["single", "싱글"]
    }

    for category, keywords in groups.items():
        if any(word in name for word in keywords):
            return category

    return "미확인"


def collect_prices(hotel_name, details):
    rows = []

    def add_row(room, source, offer, price_type, base_room=None):
        base_room = base_room or {}
        price, tax = get_price(offer)

        if price is None:
            return

        rows.append({
            "호텔명": hotel_name,
            "체크인": CHECK_IN,
            "체크아웃": CHECK_OUT,
            "투숙인원": ADULTS,
            "객실명": room,
            "객실유형": room_type(room),
            "예약플랫폼": source,
            "1박요금": price,
            "세금조건": tax,
            "데이터구분": price_type,
            "객실수용인원": base_room.get("num_guests"),
            "침대정보": json.dumps(
                base_room.get("beds", []),
                ensure_ascii=False
            ),
            "포함사항": json.dumps(
                offer.get("inclusions", []),
                ensure_ascii=False
            ),
            "수집일시": datetime.now().isoformat(
                timespec="seconds"
            )
        })

    add_row(
        "객실명 미제공",
        "Google Hotels",
        details,
        "호텔 최저가"
    )

    prices = (
        details.get("prices", []) +
        details.get("featured_prices", [])
    )

    for platform in prices:
        source = platform.get("source", "미확인")

        add_row(
            "객실명 미제공",
            source,
            platform,
            "플랫폼 요금"
        )

        for room in platform.get("rooms", []):
            name = room.get("name", "객실명 미제공")

            add_row(name, source, room, "객실별 요금", room)

            for rate in room.get("rates", []):
                add_row(name, source, rate, "객실별 상품", room)

    return rows


all_rows = []

for hotel_name, query, aliases in HOTELS:
    print(f"\n[수집 시작] {hotel_name}")

    try:
        hotel = find_hotel(query, aliases)

        if not hotel:
            print("호텔을 찾지 못했습니다.")
            continue

        token = hotel.get("property_token")

        if token and not hotel.get("prices"):
            details = request_hotels(property_token=token)
        else:
            details = hotel

        rows = collect_prices(hotel_name, details)
        all_rows.extend(rows)

        room_count = sum(
            row["데이터구분"] in ["객실별 요금", "객실별 상품"]
            for row in rows
        )

        print(f"요금 데이터: {len(rows)}개")
        print(f"객실별 요금 데이터: {room_count}개")

        # API 원본 데이터 저장
        raw_path = OUTPUT / f"{hotel_name}_raw.json"

        raw_path.write_text(
            json.dumps(details, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )

    except Exception as e:
        print(f"수집 실패: {e}")


if all_rows:
    df = pd.DataFrame(all_rows)

    df = df.drop_duplicates(
        subset=[c for c in df.columns if c != "수집일시"]
    )

    df = df.sort_values(["호텔명", "객실명", "1박요금"])

    filename = OUTPUT / f"RM_{CHECK_IN}.csv"

    df.to_csv(
        filename,
        index=False,
        encoding="utf-8-sig"
    )

    print("\n========== 수집 완료 ==========")
    print(df[[
        "호텔명",
        "객실명",
        "예약플랫폼",
        "1박요금",
        "데이터구분"
    ]].to_string(index=False))

    print(f"\n전체 데이터: {len(df)}개")
    print(f"저장 위치: {filename}")

else:
    print("수집된 데이터가 없습니다.")