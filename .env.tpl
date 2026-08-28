# CertManager production — secrets resolve via 1Password at deploy time.
# Usage: op run --env-file=.env.tpl -- docker compose up -d --build

ADMIN_USERNAME=admin
ADMIN_PASSWORD=op://Hetzner/CertManager/ADMIN_PASSWORD
SESSION_SECRET=op://Hetzner/CertManager/SESSION_SECRET
SECURE_COOKIES=true
PORT=5006
