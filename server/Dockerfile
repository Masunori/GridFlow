# server/Dockerfile
FROM python:3.14.6-slim

WORKDIR /app

# Install system dependencies if needed (e.g., for some Python packages)
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application
COPY . .

# Expose the port
EXPOSE 8000

# Run the server with uvicorn
CMD ["python", "run.py"]