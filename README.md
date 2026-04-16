## Docker (single container og Docker Compose)

Appen er en Node/Express server der også serverer den byggede frontend.

### Build image

```bash
docker build -t oces3-cert:latest .
```

### Kør med Docker Compose

DB-filen er SQLite og ligger som default i containeren på `/data/oces3.db`.

```bash
docker compose up -d --build
```

Compose-filen opretter en navngiven volume, `oces3_data`, så databasen bevares mellem restarts og redeploys.
Hvis port `5000` allerede er optaget på serveren, kan du vælge en anden host-port:

```bash
APP_PORT=5006 docker compose up -d --build
```

### Stop / opdater Compose deployment

```bash
docker compose down
docker compose up -d --build
```

### Kør med `docker run` på server

Hvis du hellere vil køre uden Compose:

```bash
mkdir -p /srv/oces3-cert

docker run -d --name oces3-cert \
  -p 5000:5000 \
  -e NODE_ENV=production \
  -e PORT=5000 \
  -e DB_PATH=/data/oces3.db \
  -v /srv/oces3-cert:/data \
  --restart unless-stopped \
  oces3-cert:latest
```

### Miljøvariabler

- `PORT`: Port appen lytter på (default `5000`).
- `DB_PATH`: Path til SQLite DB-filen (default `"/data/oces3.db"` i production).

### Hurtig test

```bash
curl -sSf http://localhost:5000/api/certificates
```

