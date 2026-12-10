#!/usr/bin/env bash
# =============================================================
# tester-conteneur.sh — Vérifie que le conteneur du site se comporte bien.
# Lancé par GitHub à chaque Pull Request (.github/workflows/verification.yml).
#
# Usage : bash deploiement/tester-conteneur.sh http://127.0.0.1:8080
# =============================================================
set -euo pipefail
base="${1:-http://127.0.0.1:8080}"
echecs=0

# verifier "description" "valeur attendue (expression)" "valeur obtenue"
verifier() {
  if grep -qiE -- "$2" <<< "$3"; then
    echo "OK    $1"
  else
    echo "ECHEC $1 (attendu : $2)"
    echo "      obtenu : $3"
    echecs=$((echecs + 1))
  fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$base$1"; }
entetes() { curl -s -D - -o /dev/null "$base$1" | tr -d '\r'; }

# Le conteneur met un instant à démarrer : on attend au plus 20 secondes.
for _ in $(seq 1 20); do
  [ "$(code /sante || true)" = "200" ] && break
  sleep 1
done

verifier "contrôle de santé" '^200$' "$(code /sante)"
verifier "page d'accueil" '^200$' "$(code /)"
verifier "route React rechargée (/playlist/abc)" '^200$' "$(code /playlist/abc)"
verifier "route React : contenu HTML" 'id="root"' "$(curl -s "$base/connexion")"
verifier "fichier inexistant dans /assets/ : 404" '^404$' "$(code /assets/inexistant.js)"

accueil="$(entetes /)"
verifier "index.html jamais gardé en cache" '^cache-control: no-cache$' "$accueil"
verifier "Referrer-Policy compatible avec YouTube" '^referrer-policy: strict-origin-when-cross-origin$' "$accueil"
verifier "nosniff" '^x-content-type-options: nosniff$' "$accueil"
verifier "anti-iframe" '^x-frame-options: SAMEORIGIN$' "$accueil"
verifier "noindex (démo)" '^x-robots-tag: noindex' "$accueil"

credits="$(entetes /credits.html)"
verifier "crédits : page servie" '^200$' "$(code /credits.html)"
verifier "crédits : lien GetSongBPM" 'href="https://getsongbpm.com"' "$(curl -s "$base/credits.html")"
verifier "crédits : en-têtes de sécurité présents" '^x-content-type-options: nosniff$' "$credits"
if grep -qi '^x-robots-tag' <<< "$credits"; then
  echo "ECHEC crédits : pas de noindex / nofollow (backlink GetSongBPM)"
  echecs=$((echecs + 1))
else
  echo "OK    crédits : pas de noindex / nofollow (backlink GetSongBPM)"
fi

script="$(curl -s "$base/" | grep -oE '/assets/[^"]+\.js' | head -1)"
verifier "script principal trouvé" '^/assets/.+\.js$' "$script"
fichier="$(entetes "$script")"
verifier "assets gardés un an" '^cache-control: public, max-age=31536000, immutable$' "$fichier"
verifier "assets : en-têtes de sécurité présents" '^x-content-type-options: nosniff$' "$fichier"
verifier "compression gzip" '^content-encoding: gzip$' "$(curl -s -H 'Accept-Encoding: gzip' -D - -o /dev/null "$base$script" | tr -d '\r')"

absent="$(entetes /assets/inexistant.js)"
if grep -qi 'immutable' <<< "$absent"; then
  echo "ECHEC une erreur 404 ne doit pas être gardée en cache"
  echecs=$((echecs + 1))
else
  echo "OK    une erreur 404 n'est pas gardée en cache"
fi

if [ "$echecs" -gt 0 ]; then
  echo "$echecs vérification(s) en échec"
  exit 1
fi
echo "Tout est bon."
