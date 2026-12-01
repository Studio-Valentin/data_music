#!/usr/bin/env bash
# =============================================================
# base-locale.sh — Une base MySQL 8.4 de développement, sur le Mac.
#
# Pas besoin de Docker, de Homebrew ni de mot de passe administrateur :
# on télécharge l'archive officielle de MySQL et on la range dans .local/
# (ignoré par Git). Rien n'est installé ailleurs sur l'ordinateur.
#
#   bash server/scripts/base-locale.sh demarrer    installe si besoin, puis démarre
#   bash server/scripts/base-locale.sh arreter     arrête la base
#   bash server/scripts/base-locale.sh etat        indique si elle tourne
#
# La base n'écoute que sur 127.0.0.1 (ce Mac), port 3310. Le mot de passe
# ci-dessous n'est donc pas un secret : il n'ouvre rien d'autre.
# Pour tout effacer : arrêter, puis supprimer le dossier .local/mysql.
# =============================================================
set -euo pipefail

VERSION=8.4.3 # dernière version 8.4 fournie pour macOS 14 sur processeur Intel
PORT=3310
racine="$(cd "$(dirname "$0")/../.." && pwd)"
dossier="$racine/.local/mysql"
programmes="$dossier/programmes"
donnees="$dossier/donnees"
# Adresse courte : un "socket" ne peut pas dépasser 103 caractères sur macOS.
socket="/tmp/moodio-mysql-$(id -u).sock"

tourne() { [ -x "$programmes/bin/mysqladmin" ] && "$programmes/bin/mysqladmin" --no-defaults -uroot --socket="$socket" ping >/dev/null 2>&1; }

installer() {
  [ -x "$programmes/bin/mysqld" ] && return
  if [ "$(uname -s)" != "Darwin" ]; then
    echo "Ce script est prévu pour macOS."
    exit 1
  fi
  case "$(uname -m)" in x86_64) puce=x86_64 ;; arm64) puce=arm64 ;; *) echo "Processeur non prévu"; exit 1 ;; esac
  nom="mysql-$VERSION-macos14-$puce.tar.gz"
  adresse="https://cdn.mysql.com/archives/mysql-8.4/$nom"
  mkdir -p "$dossier"
  echo "Téléchargement de MySQL $VERSION (environ 170 Mo)…"
  curl -fsSL -o "$dossier/$nom" "$adresse"
  # L'empreinte publiée par MySQL prouve que le fichier est arrivé entier.
  attendue="$(curl -fsSL "$adresse.md5" | grep -oE '[a-f0-9]{32}' | head -1)"
  obtenue="$(md5 -q "$dossier/$nom")"
  if [ -z "$attendue" ] || [ "$attendue" != "$obtenue" ]; then
    echo "Empreinte incorrecte : fichier supprimé."
    rm -f "$dossier/$nom"
    exit 1
  fi
  mkdir -p "$programmes"
  tar -xzf "$dossier/$nom" -C "$programmes" --strip-components 1
  rm -f "$dossier/$nom"
}

demarrer() {
  installer
  if tourne; then echo "La base tourne déjà (port $PORT)."; return; fi
  if [ ! -d "$donnees" ]; then
    echo "Création de la base…"
    "$programmes/bin/mysqld" --no-defaults --initialize-insecure --datadir="$donnees" >"$dossier/creation.log" 2>&1
  fi
  "$programmes/bin/mysqld" --no-defaults --datadir="$donnees" --port=$PORT --bind-address=127.0.0.1 \
    --socket="$socket" --mysqlx=OFF --skip-log-bin --pid-file="$dossier/mysql.pid" \
    --innodb-buffer-pool-size=64M >"$dossier/mysql.log" 2>&1 &
  for _ in $(seq 1 60); do tourne && break; sleep 1; done
  if ! tourne; then echo "La base ne démarre pas : voir $dossier/mysql.log"; exit 1; fi
  "$programmes/bin/mysql" --no-defaults -uroot --socket="$socket" <<'SQL'
CREATE DATABASE IF NOT EXISTS data_music CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS data_music_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'data_music_app'@'%' IDENTIFIED BY 'local-seulement';
GRANT ALL ON data_music.* TO 'data_music_app'@'%';
GRANT ALL ON data_music_test.* TO 'data_music_app'@'%';
SQL
  echo "Base prête : 127.0.0.1:$PORT"
}

case "${1:-}" in
  demarrer) demarrer ;;
  arreter) if tourne; then "$programmes/bin/mysqladmin" --no-defaults -uroot --socket="$socket" shutdown; echo "Base arrêtée."; else echo "La base ne tourne pas."; fi ;;
  etat) if tourne; then echo "La base tourne (port $PORT)."; else echo "La base ne tourne pas."; fi ;;
  *) echo "Usage : $0 demarrer | arreter | etat"; exit 1 ;;
esac
