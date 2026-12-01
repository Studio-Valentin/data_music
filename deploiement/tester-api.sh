#!/usr/bin/env bash
# =============================================================
# tester-api.sh — Teste l'IMAGE de l'API avec une vraie base MySQL 8.4.
# Lancé par GitHub (il faut Docker). Usage : bash deploiement/tester-api.sh moodio-api
#
# Vérifie : démarrage sans root, migrations, relance sans effet, sauvegarde
# et restauration, refus de démarrer si une migration échoue.
# =============================================================
set -euo pipefail
image="${1:-moodio-api}"
reseau=moodio-test
base=moodio-test-mysql
temp="$(mktemp -d)"
nettoyer() {
  docker rm -f api $base >/dev/null 2>&1 || true
  docker volume rm moodio-test-sauvegardes >/dev/null 2>&1 || true
  docker network rm $reseau >/dev/null 2>&1 || true
  rm -rf "$temp"
}
trap nettoyer EXIT
echec() { echo "ECHEC $1"; docker logs --tail 40 api 2>&1 || true; exit 1; }
ok() { echo "OK    $1"; }

docker network create $reseau >/dev/null
docker run -d --name $base --network $reseau -e MYSQL_ROOT_PASSWORD=racine-test -e MYSQL_DATABASE=data_music \
  -e MYSQL_USER=data_music_app -e MYSQL_PASSWORD=mot-de-passe-test mysql:8.4 \
  --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci >/dev/null
sql() { docker exec -i -e MYSQL_PWD=racine-test $base mysql -uroot -N -h127.0.0.1 "$@"; }
pret=non
for _ in $(seq 1 90); do sql -e 'SELECT 1' data_music >/dev/null 2>&1 && pret=oui && break; sleep 1; done
[ $pret = oui ] || echec "MySQL ne démarre pas"

cat >"$temp/env" <<'VARIABLES'
NODE_ENV=production
PORT=3000
API_PREFIX=/api
PUBLIC_URL=https://exemple.test
TRUST_PROXY=1
MYSQL_HOST=moodio-test-mysql
MYSQL_PORT=3306
MYSQL_DATABASE=data_music
MYSQL_USER=data_music_app
MYSQL_PASSWORD=mot-de-passe-test
MYSQL_CHARSET=utf8mb4
MYSQL_POOL_MAX=5
SESSION_SECRET=test-session-0000000000000000000000000000
CSRF_SECRET=test-csrf-000000000000000000000000000000
INVITATION_CODE=test
UPLOADS_DIR=/app/storage/photos
MIGRATIONS_DIR=/app/database/migrations
MIGRATION_BACKUP_DIR=/app/storage/migration-backups
MIGRATION_BACKUP_KEEP=7
MIGRATION_MIN_FREE_BYTES=1073741824
VARIABLES
# Même mémoire qu'en production
lancer() { docker rm -f api >/dev/null 2>&1 || true; docker run -d --name api --network $reseau --memory 256m --env-file "$temp/env" -v moodio-test-sauvegardes:/app/storage/migration-backups "$@" >/dev/null; }
appel() { docker exec api curl -s "$@"; }
attendre_sante() { for _ in $(seq 1 60); do [ "$(appel http://127.0.0.1:3000/api/sante 2>/dev/null)" = '{"etat":"ok"}' ] && return 0; sleep 1; done; return 1; }

[ "$(docker run --rm --entrypoint id "$image" -u)" = "1000" ] && ok "utilisateur 1000, sans root" || echec "mauvais utilisateur"

lancer "$image"
attendre_sante && ok "premier démarrage : migrations appliquées, santé en JSON" || echec "l'API ne démarre pas"
attendues="$(ls server/database/migrations/*.cjs | wc -l | tr -d ' ')"
[ "$(sql data_music -e 'SELECT COUNT(*) FROM knex_migrations')" = "$attendues" ] && ok "toutes les migrations sont notées" || echec "migrations manquantes"

reponse="$(appel -X POST -H 'Origin: https://exemple.test' -H 'Content-Type: application/json' -d '{"email":"test@exemple.fr","motDePasse":"mot-de-passe-long","invitation":"test"}' http://127.0.0.1:3000/api/inscription)"
grep -q '"email":"test@exemple.fr"' <<<"$reponse" && ok "inscription dans le conteneur (Argon2, 256 Mio)" || echec "inscription : $reponse"

# Comme Coolify : --entrypoint imposé, le CMD de l'image est ignoré.
lancer --entrypoint /app/ops/backend-entrypoint.sh "$image"
attendre_sante || echec "relance"
[ "$(sql data_music -e 'SELECT COUNT(*) FROM utilisateurs')" = "1" ] && ok "relance à la façon de Coolify : aucune donnée perdue" || echec "données perdues"

# Sauvegarde avant migration + migration qui échoue : le serveur ne démarre pas.
mkdir -p "$temp/migrations"
cp server/database/migrations/*.cjs "$temp/migrations/"
echo "exports.up = () => { throw new Error('échec volontaire') }; exports.down = async () => {}" >"$temp/migrations/99999999_9999_echec.cjs"
chmod -R a+rX "$temp"
lancer -v "$temp/migrations:/app/database/migrations:ro" "$image"
sleep 20
[ "$(appel http://127.0.0.1:3000/api/sante 2>/dev/null || true)" = '{"etat":"ok"}' ] && echec "le serveur a démarré malgré une migration en échec"
ok "migration en échec : le serveur ne démarre pas"
[ "$(sql data_music -e 'SELECT COUNT(*) FROM utilisateurs')" = "1" ] && ok "migration en échec : données intactes" || echec "données perdues"

# La sauvegarde faite juste avant se restaure-t-elle ? (dans une base jetable)
docker run --rm --user 1000 --entrypoint sh -v moodio-test-sauvegardes:/s "$image" -c 'f=$(ls -t /s/*.gz /s/*/*.gz 2>/dev/null | head -1); [ -n "$f" ] && gzip -dc "$f"' >"$temp/dump.sql" || echec "aucune sauvegarde trouvée"
grep -qiE 'CREATE DATABASE|^USE ' "$temp/dump.sql" && echec "la sauvegarde désigne une base : restauration dangereuse"
sql -e 'CREATE DATABASE restauration'
sql restauration <"$temp/dump.sql"
[ "$(sql restauration -e "SELECT email FROM utilisateurs")" = "test@exemple.fr" ] && ok "sauvegarde restaurée dans une base jetable" || echec "restauration"
echo "Tout est bon."
