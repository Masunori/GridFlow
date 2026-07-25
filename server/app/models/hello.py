# app/models/hello.py
from pydantic import BaseModel
from typing import Optional

class HelloRequest(BaseModel):
    name: Optional[str] = None
    greeting: Optional[str] = "Hello"
    language: Optional[str] = "en"

class HelloResponse(BaseModel):
    message: str
    timestamp: Optional[str] = None
    language: Optional[str] = "en"