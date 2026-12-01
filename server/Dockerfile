# =============================================================
# server/Dockerfile — Fabrique l'image de l'API (utilisée par Coolify).
#
# ⚠️ Elle se construit depuis la RACINE du dépôt :
#     docker build -f server/Dockerfile -t moodio-api .
#
# Au démarrage, backend-entrypoint.sh sauvegarde la base puis applique les
# migrations en attente ; le serveur n'est lancé qu'en cas de succès.
# =============================================================

# ---------- 1. Dépendances ----------
FROM node:24-bookworm-slim AS dependances
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---------- 2. mysqldump officiel, de la même famille que la base ----------
# (celui des paquets Debian ou Alpine vient de MariaDB : il diffère de MySQL 8.4)
FROM mysql:8.4 AS mysql

# ---------- 3. API ----------
FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app

# libssl3 et zlib : nécessaires à mysqldump. curl : contrôle de santé.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl gzip libssl3 zlib1g \
  && rm -rf /var/lib/apt/lists/*
COPY --from=mysql /usr/bin/mysqldump /usr/local/bin/mysqldump
# Si une bibliothèque manque, la construction échoue ici, pas en production.
RUN mysqldump --version

COPY --from=dependances /app/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY server/database/migrations ./database/migrations
COPY deploiement/phase2/knexfile.cjs deploiement/phase2/migrate.cjs deploiement/phase2/backend-entrypoint.sh /app/ops/
RUN chmod +x /app/ops/backend-entrypoint.sh \
  && mkdir -p /app/storage/photos /app/storage/migration-backups \
  && chown -R 1000:1000 /app/storage

# Utilisateur "node" (1000:1000) : pas de droits root, et propriétaire des volumes.
USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=300s --retries=6 \
  CMD curl -fsS -o /dev/null http://127.0.0.1:3000/api/sante || exit 1

ENTRYPOINT ["/app/ops/backend-entrypoint.sh"]
CMD ["node", "src/index.js"]
