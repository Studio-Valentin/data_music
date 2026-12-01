#!/usr/bin/env python3
"""Client Moodio pour Claude Code/Mac. Le jeton reste dans un fichier privé local."""
import argparse
import getpass
import json
import os
from pathlib import Path
import re
import sys
import urllib.error
import urllib.request

# Les identifiants du projet ne sont pas dans Git : ils sont dans un fichier privé,
# à côté du jeton (~/.config/moodio/projet.json).
PROJET = json.loads((Path.home()/'.config/moodio/projet.json').read_text())
BASE = PROJET['base']
APPS = {'front': PROJET['front'], 'api': PROJET['api']}
DATABASE = PROJET['database']
BACKUP = PROJET['backup']

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--token-file', type=Path, default=Path.home()/'.config/moodio/coolify-token')
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('status')
    for name in ['logs', 'env-list', 'deploy']:
        p = commands.add_parser(name); p.add_argument('application', choices=APPS)
    p = commands.add_parser('env-set'); p.add_argument('key'); p.add_argument('--stdin', action='store_true')
    commands.add_parser('backup')
    commands.add_parser('stop-db')
    commands.add_parser('start-db')
    args = parser.parse_args()
    if args.token_file.stat().st_mode & 0o077:
        raise RuntimeError('Le fichier de jeton doit être en mode 600.')
    token = args.token_file.read_text().strip()
    def request(path, data=None, method=None):
        req = urllib.request.Request(BASE+path, data=json.dumps(data).encode() if data is not None else None,
            method=method, headers={'Authorization': 'Bearer '+token, 'Accept':'application/json','Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=30) as response: return json.load(response)
        except urllib.error.HTTPError as error:
            raise RuntimeError('Coolify HTTP '+str(error.code)+' ; aucune valeur secrète affichée.') from None
    if args.command == 'status':
        for name, uuid in APPS.items():
            app = request('applications/'+uuid)
            print(json.dumps({'resource':name, 'uuid':uuid, 'status':app['status'], 'url':app.get('fqdn'),
                'branch':app.get('git_branch'), 'auto_deploy':app.get('settings',{}).get('is_auto_deploy_enabled')}, ensure_ascii=False))
        db = request('databases/'+DATABASE)
        print(json.dumps({'resource':'mysql', 'uuid':DATABASE, 'status':db['status'], 'public':db.get('is_public')}, ensure_ascii=False))
    elif args.command == 'logs':
        print(json.dumps(request('applications/'+APPS[args.application]+'/logs?lines=100'), ensure_ascii=False, indent=2))
    elif args.command == 'env-list':
        for env in request('applications/'+APPS[args.application]+'/envs'):
            print(json.dumps({'key':env['key'], 'runtime':env.get('is_runtime'), 'buildtime':env.get('is_buildtime')}, ensure_ascii=False))
    elif args.command == 'env-set':
        if not re.fullmatch(r'[A-Z_][A-Z0-9_]*',args.key): raise RuntimeError('Nom de variable invalide.')
        value = sys.stdin.read().removesuffix('\n') if args.stdin else getpass.getpass('Valeur (masquée) : ')
        request('applications/'+APPS['api']+'/envs/bulk', {'data':[{'key':args.key, 'value':value,
            'is_runtime':True,'is_buildtime':False,'is_preview':False,'is_multiline':'\n' in value,'is_literal':True}]}, 'PATCH')
        print('Variable API enregistrée : '+args.key)
    elif args.command == 'stop-db':
        request('databases/'+DATABASE+'/stop', {'docker_cleanup':False}, 'POST')
        print('Arrêt du seul MySQL Moodio demandé, nettoyage global explicitement désactivé.')
    elif args.command == 'start-db':
        request('databases/'+DATABASE+'/start', {}, 'POST')
        print('Démarrage du seul MySQL Moodio demandé.')
    elif args.command == 'backup':
        request('databases/'+DATABASE+'/backups/'+BACKUP, {'backup_now':True}, 'PATCH')
        print('Sauvegarde MySQL demandée. Contrôler son succès dans Coolify avant toute intervention sensible.')
    elif args.command == 'deploy':
        uuid = APPS[args.application]
        app = request('applications/'+uuid)
        if args.application=='api' and not app.get('settings',{}).get('is_auto_deploy_enabled'):
            raise RuntimeError('API en préparation : suivre ACCES_COLLABORATEUR.md avant son activation.')
        result=request('deploy',{'uuid':uuid,'force':False},'POST')
        for d in result.get('deployments',[]): print('Déploiement demandé : '+d['deployment_uuid'])

if __name__=='__main__':
    try: main()
    except (RuntimeError,OSError) as error:
        print(str(error),file=sys.stderr);sys.exit(1)
