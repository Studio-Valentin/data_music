#!/bin/sh
# Démarrage du conteneur de l'API : sauvegarde et migrations, PUIS le serveur.
# Si les migrations échouent, le serveur n'est pas lancé.
set -eu
# Coolify impose --entrypoint : Docker ignore alors le CMD de l'image, et ce
# script ne reçoit aucun argument. On lance dans ce cas le serveur lui-même.
if [ "$#" -eq 0 ]; then
    set -- node /app/src/index.js
fi
ops_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
node "$ops_dir/migrate.cjs"
exec "$@"
