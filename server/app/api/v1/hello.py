# app/api/v1/hello.py
from fastapi import APIRouter, Query
from typing import Optional

from app.models.hello import HelloRequest, HelloResponse
from app.services.hello_service import HelloService

router = APIRouter()

@router.get("/hello", response_model=HelloResponse)
async def get_hello(
    name: Optional[str] = Query(None, description="Your name")
):
    """Get a hello message"""
    return HelloService.get_greeting(name)

@router.post("/hello", response_model=HelloResponse)
async def post_hello(request: HelloRequest):
    """Post a custom greeting"""
    return HelloService.create_custom_greeting(request)

@router.get("/hello/health")
async def hello_health():
    """Check if hello service is working"""
    return {"status": "hello-service-ok"}