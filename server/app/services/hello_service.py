# app/services/hello_service.py
from datetime import datetime
from typing import Optional

from app.models.hello import HelloRequest, HelloResponse

class HelloService:
    """Business logic for hello endpoint"""
    
    @staticmethod
    def get_greeting(name: Optional[str] = None) -> HelloResponse:
        """Generate a greeting message"""
        if name:
            message = f"Hello, {name}!"
        else:
            message = "Hello, World!"
        
        return HelloResponse(
            message=message,
            timestamp=datetime.now().isoformat(),
            language="en"
        )
    
    @staticmethod
    def create_custom_greeting(request: HelloRequest) -> HelloResponse:
        """Create a custom greeting"""
        if request.name:
            message = f"{request.greeting}, {request.name}!"
        else:
            message = f"{request.greeting}, World!"
        
        return HelloResponse(
            message=message,
            timestamp=datetime.now().isoformat(),
            language=request.language or "en"
        )