# How to run GridFlow

1. Ensure Docker and PostgreSQL is installed.
2. In Terminal, run
```sh
docker compose -f docker-compose.dev.yml up --build
```

The client is on port 3000, the server is on port 8000, the database is on port 5433 (local machine) mapped to port 5432 (container).

> - Go to `https://localhost:3000` for the website.
> - In the terminal, type `curl https://localhost:8000/health` to check if the server is on.
> - Also in the terminal, type `docker exec -it postgres-db-dev psql -U ev_user -d ev_db -c "SELECT 'connected'"` to check if the database is connected.