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

Før første start kan du kopiere `.env.example` til `.env` og udfylde værdierne:

```bash
cp .env.example .env
```

Derefter redigerer du `.env` med dine egne værdier.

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
- `ADMIN_USERNAME`: Brugernavn til lokal admin-login.
- `ADMIN_PASSWORD`: Kodeord til lokal admin-login.
- `SESSION_SECRET`: Secret til signering af login-session-cookie.
- `SECURE_COOKIES`: Sæt til `true` hvis appen kun kører bag HTTPS. Lad den være `false` ved simpel HTTP-deploy.

### Hurtig test

```bash
curl -sSf http://localhost:5000/api/certificates
```

