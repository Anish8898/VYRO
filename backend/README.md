# VYRO backend

VYRO's backend is a FastAPI service for health checks, food search, and exercise search. It connects to PostgreSQL, combines the bundled Katori Indian food catalog with USDA FoodData Central results, and fetches exercise information from wger.

## Requirements

- Python 3.10 or newer
- PostgreSQL with a database named `vyro`
- A USDA FoodData Central API key for food search
- Internet access for USDA and wger searches

## Setup and run

From the repository root, create and activate the virtual environment, install dependencies, and configure the environment file:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` with your local PostgreSQL connection string and USDA key:

```env
DATABASE_URL=postgresql+psycopg://YOUR_USER:YOUR_PASSWORD@localhost:5432/vyro
USDA_API_KEY=your_usda_fooddata_central_key
```

Keep `.env` private; do not commit API keys or database credentials.

Start the API from the `backend` directory:

```bash
uvicorn main:app --reload
```

The server runs at `http://127.0.0.1:8000`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Check that the API is responding. |
| `GET` | `/health/database` | Check the PostgreSQL connection. |
| `GET` | `/foods/search?q=chicken&page_size=10` | Search the local Katori catalog and USDA FoodData Central. |
| `GET` | `/exercises/search?q=bench%20press&page_size=15` | Search the wger exercise catalog. |

Food search requires `USDA_API_KEY`. Database health requires `DATABASE_URL`. Exercise search and USDA results need an internet connection. Indian food entries are read from `data/katori_indian_foods.csv`.
