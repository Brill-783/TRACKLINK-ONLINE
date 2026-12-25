
# FastAPI — ONE endpoint for homepage, replaces many /api/* calls.
# Cache in-memory 5s, single DB/query round-trip. Drop into backend/ and mount it.
# pip: fastapi
from fastapi import APIRouter, Depends
from datetime import datetime, timedelta, timezone
import time
router = APIRouter()
_cache = {"ts": 0, "data": None}
TTL = 5  # seconds — homepage polls feel instant, DB not hammered

@router.get("/api/home-summary")
def home_summary(user=Depends(lambda: None)):
    now = time.time()
    if _cache["data"] and now - _cache["ts"] < TTL:
        return _cache["data"]
    # TODO: replace with your real Traccar queries:
    # devices = db.devices(user); positions = db.latest_positions(device_ids)
    # Build fleet counts + offline list + today/yesterday distances in ONE query each.
    data = {"fleet": {"total": 0, "moving": 0, "parked": 0, "expired": 0, "offline": 0},
            "units": [], "offlineUnits": [], "generatedAt": datetime.now(timezone.utc).isoformat()}
    _cache.update({"ts": now, "data": data})
    return data
