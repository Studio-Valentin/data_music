# =============================================================
# Dockerfile — Fabrique l'image Docker du site (utilisée par Coolify).
#
# Deux étapes :
#   1. "construction" : Node installe les dépendances et lance vite build ;
#   2. "site"         : nginx sert le dossier dist/. Node, le code source et
#      node_modules ne sont PAS dans l'image finale (plus légère, plus sûre).
#
# Le conteneur écoute sur le port 8080, à l'intérieur de Docker seulement :
# c'est le proxy de Coolify qui reçoit les visiteurs et gère le HTTPS.
# =============================================================

# ---------- 1. Construction ----------
FROM node:24-alpine AS construction
WORKDIR /app

# On copie d'abord la liste des dépendances : tant qu'elle ne change pas,
# Docker réutilise l'installation précédente (construction plus rapide).
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# 'api' = vrais comptes (serveur) ; 'demo' = tout dans le navigateur.
ARG VITE_MODE_DONNEES=api
ENV VITE_MODE_DONNEES=$VITE_MODE_DONNEES
RUN npm run build

# ---------- 2. Site ----------
# Version "unprivileged" de nginx : elle tourne sans les droits root.
FROM nginxinc/nginx-unprivileged:stable-alpine AS site

COPY deploiement/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construction /app/dist /usr/share/nginx/html

EXPOSE 8080

# Docker (et Coolify) vérifient ainsi que le site répond.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/sante || exit 1
