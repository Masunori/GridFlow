# app/api/v1/router.py
from fastapi import APIRouter

from app.api.v1 import hello, chargers, grid #, users, items

api_router = APIRouter()

# Include all endpoint routers
api_router.include_router(hello.router, tags=["hello"])
# api_router.include_router(users.router, prefix="/users", tags=["users"])
# api_router.include_router(items.router, prefix="/items", tags=["items"])
api_router.include_router(chargers.router, prefix="/chargers", tags=["chargers"])
api_router.include_router(grid.router, prefix="/grid", tags=["grid"])
