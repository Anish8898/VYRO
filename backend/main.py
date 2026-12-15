import asyncio
import html
import re
import csv
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from database import engine

load_dotenv()

app = FastAPI(title="VYRO API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

USDA_SEARCH_URL = "https://api.nal.usda.gov/fdc/v1/foods/search"
KATORI_CSV = Path(__file__).parent / "data" / "katori_indian_foods.csv"


def number(row, key, fallback=0):
    value = row.get(key, "")
    try:
        return float(value) if value else fallback
    except (TypeError, ValueError):
        return fallback


def search_katori(query, limit):
    if not KATORI_CSV.exists():
        return []

    matches = []
    query = query.lower()

    with KATORI_CSV.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            searchable = " ".join(
                [row.get("dish", ""), row.get("family", ""), row.get("preparation", "")]
            ).lower()

            if query not in searchable:
                continue

            serving_g = number(row, "serving_g")
            serving_ml = number(row, "serving_ml")
            serving_size = serving_g or serving_ml or 100
            serving_unit = "g" if serving_g or not serving_ml else "ml"

            kcal = number(
                row,
                "kcal",
                number(row, "kcal_per_100g") * serving_size / 100,
            )
            protein = number(
                row,
                "protein_g",
                number(row, "protein_g_per_100g") * serving_size / 100,
            )
            carbs = number(
                row,
                "carbs_g",
                number(row, "carbs_g_per_100g") * serving_size / 100,
            )
            fat = number(
                row,
                "fat_g",
                number(row, "fat_g_per_100g") * serving_size / 100,
            )

            matches.append(
                {
                    "fdc_id": None,
                    "source_id": f"katori:{row.get('slug')}:{row.get('preparation')}",
                    "name": row.get("dish", "Indian dish"),
                    "data_type": row.get("preparation", "Indian recipe estimate"),
                    "brand": None,
                    "source": "Katori Indian food dataset",
                    "serving_size": serving_size,
                    "serving_unit": serving_unit,
                    "serving_description": row.get("serving", ""),
                    "confidence": row.get("confidence", ""),
                    "nutrients": [
                        {"nutrientId": 1008, "value": kcal},
                        {"nutrientId": 1003, "value": protein},
                        {"nutrientId": 1005, "value": carbs},
                        {"nutrientId": 1004, "value": fat},
                    ],
                }
            )

            if len(matches) >= limit:
                break

    return matches


@app.get("/health")
def health_check():
    return {"status": "healthy", "app": "VYRO"}


@app.get("/health/database")
def database_health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))

    return {"status": "connected", "database": "vyro"}


@app.get("/foods/search")
async def search_foods(
    q: str = Query(min_length=2, max_length=100),
    page_size: int = Query(default=10, ge=1, le=25),
):
    api_key = os.getenv("USDA_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="USDA_API_KEY is missing from backend/.env",
        )

    indian_foods = search_katori(q, max(1, page_size // 2))

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                USDA_SEARCH_URL,
                params={"api_key": api_key},
                json={"query": q, "pageSize": page_size},
            )
            response.raise_for_status()
    except httpx.HTTPStatusError as error:
        raise HTTPException(
            status_code=502,
            detail=f"USDA returned an error: {error.response.status_code}",
        ) from error
    except httpx.RequestError as error:
        raise HTTPException(
            status_code=502,
            detail="Could not reach USDA FoodData Central.",
        ) from error

    data = response.json()
    usda_foods = [
        {
            "fdc_id": food.get("fdcId"),
            "source_id": str(food.get("fdcId", "")),
            "name": food.get("description"),
            "data_type": food.get("dataType"),
            "brand": food.get("brandOwner"),
            "source": "USDA FoodData Central",
            "serving_size": food.get("servingSize"),
            "serving_unit": food.get("servingSizeUnit"),
            "serving_description": "",
            "nutrients": food.get("foodNutrients", []),
        }
        for food in data.get("foods", [])
    ]

    remaining = max(0, page_size - len(indian_foods))
    foods = indian_foods + usda_foods[:remaining]

    return {"source": "USDA FoodData Central + Katori", "foods": foods}
WGER_API_URL = "https://wger.de/api/v2"


def wger_label(value):
    if isinstance(value, dict):
        return value.get("name") or value.get("full_name") or ""
    return str(value) if value else ""


def clean_description(value):
    text_value = re.sub(r"<[^>]*>", " ", value or "")
    return re.sub(r"\s+", " ", html.unescape(text_value)).strip()


WGER_API_URL = "https://wger.de/api/v2"


@app.get("/exercises/search")
async def search_exercises(
    q: str = Query(min_length=2, max_length=100),
    page_size: int = Query(default=15, ge=1, le=20),
):
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(
                f"{WGER_API_URL}/exerciseinfo/",
                params={
                    "name__search": q.strip(),
                    "language__code": "en",
                    "limit": page_size,
                },
            )
            response.raise_for_status()
            data = response.json()

        exercises = []

        for item in data.get("results", []):
            translations = item.get("translations", [])
            translation = next(
                (t for t in translations if t.get("language") == 2),
                translations[0] if translations else {},
            )

            license_info = item.get("license") or {}
            category_info = item.get("category") or {}

            exercises.append({
                "id": item.get("id"),
                "name": translation.get("name", "Exercise"),
                "category": category_info.get("name", ""),
                "muscles": [
                    muscle.get("name_en") or muscle.get("name", "")
                    for muscle in item.get("muscles", [])
                ],
                "equipment": [
                    equipment.get("name", "")
                    for equipment in item.get("equipment", [])
                ],
                "instructions": translation.get("description", ""),
                "license": license_info.get("short_name", ""),
                "license_url": license_info.get("url", ""),
                "license_author": item.get("license_author", ""),
                "source": "wger",
                "source_url": f"https://wger.de/api/v2/exerciseinfo/{item.get('id')}/",
            })

        return {"source": "wger", "exercises": exercises}

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"wger returned HTTP {exc.response.status_code}",
        )
    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to wger. Check your internet connection.",
        )