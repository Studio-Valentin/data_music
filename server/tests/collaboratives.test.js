// Playlists collaboratives et compteur d'abonnés d'une playlist.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { morceau, preparer } from './outils.js'
import { peutModifierMorceaux, peutModifierPlaylist, peutVoirPlaylist } from '../src/regles/visibilite.js'

let t, lou, max, bob, visiteur
async function membre(email, username, estPublic) {
  const n = t.nouveau()
  await n.inscrire(email)
  await n.appel('PUT', '/profil/username', { username })
  if (estPublic) await n.appel('PATCH', '/profil', { estPublic: true })
  return n
}
const id = (m) => encodeURIComponent(m.id)

before(async () => {
  t = await preparer()
  lou = await membre('lou@exemple.fr', 'vinyl_lou', false) // profil PRIVÉ
  max = await membre('max@exemple.fr', 'crate_max', true)
  bob = await membre('bob@exemple.fr', 'bob', true)
  visiteur = t.nouveau()
  // max est un abonné accepté de lou ; bob n'est pas abonné
  await max.appel('PUT', '/membres/vinyl_lou/abonnement')
  await lou.appel('PUT', '/abonnements/demandes/crate_max')
})
after(() => t.fermer())

test('règles : le collaborateur voit et modifie les morceaux, pas le reste', () => {
  const p = { proprietaire_id: 'lou', est_publique: 0 }
  assert.equal(peutVoirPlaylist(p, { est_public: 0 }, 'max', false, true), true)
  assert.equal(peutVoirPlaylist(p, { est_public: 0 }, null, false, true), false)
  assert.equal(peutModifierMorceaux(p, 'max', true), true)
  assert.equal(peutModifierMorceaux(p, 'max', false), false)
  assert.equal(peutModifierMorceaux(p, null, true), false)
  assert.equal(peutModifierPlaylist(p, 'max'), false)
})

test('inviter : seulement l’auteur, et seulement un abonné accepté', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'À plusieurs', morceaux: [morceau(1)] })).corps
  assert.deepEqual(p.collaborateurs, [])
  assert.equal(p.abonnes, 0)
  // bob n'est pas abonné de lou
  const refus = await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/bob`)
  assert.deepEqual([refus.statut, refus.corps.erreur], [400, 'playlist.collaborateurs.erreurs.pasAbonne'])
  // soi-même, ou un inconnu
  assert.equal((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/vinyl_lou`)).statut, 400)
  assert.equal((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/personne`)).statut, 404)
  // un autre que l'auteur ne peut pas inviter (même pas max, abonné)
  assert.equal((await max.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)).statut, 404)
  assert.equal((await visiteur.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)).statut, 401)

  const ok = await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/@Crate_Max`)
  assert.equal(ok.statut, 200)
  assert.deepEqual(ok.corps.collaborateurs, [{ username: 'crate_max' }])
  assert.ok(!JSON.stringify(ok.corps).includes('@exemple.fr'))
  // deux fois : sans effet
  assert.equal((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)).corps.collaborateurs.length, 1)
})

test('le collaborateur : voit la playlist privée, modifie les morceaux, pas le reste', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'Privée partagée', morceaux: [morceau(1), morceau(2)] })).corps
  assert.equal((await max.appel('GET', '/playlists/' + p.id)).statut, 404) // pas encore invité
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)

  const vue = (await max.appel('GET', '/playlists/' + p.id)).corps
  assert.equal(vue.collaborative, true)
  assert.equal(vue.auteur.username, 'vinyl_lou')
  // Elle apparaît dans SES playlists, avec son auteur
  const miennes = (await max.appel('GET', '/playlists')).corps
  const collab = miennes.find((x) => x.id === p.id)
  assert.deepEqual([collab.collaborative, collab.auteur], [true, { username: 'vinyl_lou' }])
  assert.equal((await lou.appel('GET', '/playlists')).corps.find((x) => x.id === p.id).collaborative, undefined)
  // Les autres ne la voient toujours pas
  assert.equal((await bob.appel('GET', '/playlists/' + p.id)).statut, 404)
  assert.equal((await visiteur.appel('GET', '/playlists/' + p.id)).statut, 404)

  // Morceaux : ajouter (on sait qui l'a ajouté), réordonner, BPM, retirer
  const ajout = await max.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(3)] })
  assert.equal(ajout.corps.ajoutes, 1)
  const parQui = Object.fromEntries(ajout.corps.playlist.morceaux.map((m) => [m.titre, m.ajoutePar]))
  assert.deepEqual(parQui, { 'Titre 1': 'vinyl_lou', 'Titre 2': 'vinyl_lou', 'Titre 3': 'crate_max' })
  assert.equal((await max.appel('PUT', `/playlists/${p.id}/ordre`, { de: 2, vers: 0 })).corps.morceaux[0].titre, 'Titre 3')
  assert.equal((await max.appel('PATCH', `/playlists/${p.id}/morceaux?morceau=${id(morceau(1))}`, { bpm: 124 })).statut, 200)
  assert.equal((await max.appel('DELETE', `/playlists/${p.id}/morceaux?morceau=${id(morceau(2))}`)).corps.morceaux.length, 2)

  // Le reste : non (comme un inconnu)
  for (const [methode, chemin, corps] of [
    ['PATCH', '', { nom: 'Piratée' }],
    ['PATCH', '', { description: 'Piratée' }],
    ['PATCH', '', { estPublique: true }],
    ['PATCH', '', { smart: true }],
    ['DELETE', ''],
    ['PUT', '/collaborateurs/bob'],
    ['DELETE', '/collaborateurs/vinyl_lou'],
  ]) {
    assert.equal((await max.appel(methode, `/playlists/${p.id}${chemin}`, corps)).statut, 404, methode + chemin)
  }
  // bob, non invité, ne modifie rien
  assert.equal((await bob.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(9)] })).statut, 404)
  const finale = (await lou.appel('GET', '/playlists/' + p.id)).corps
  assert.deepEqual([finale.nom, finale.estPublique, finale.morceaux.map((m) => m.titre)], ['Privée partagée', false, ['Titre 3', 'Titre 1']])
})

test('quitter, être retiré, et suppression des comptes', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'Éphémère', morceaux: [] })).corps
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)
  // max quitte : il n'a plus accès (playlist privée)
  assert.equal((await max.appel('DELETE', `/playlists/${p.id}/collaborateurs/crate_max`)).statut, 204)
  assert.equal((await max.appel('GET', '/playlists/' + p.id)).statut, 404)
  assert.ok(!(await max.appel('GET', '/playlists')).corps.some((x) => x.id === p.id))
  // quitter une playlist où l'on n'est pas : introuvable
  assert.equal((await max.appel('DELETE', `/playlists/${p.id}/collaborateurs/crate_max`)).statut, 404)
  // l'auteur le réinvite, puis le retire
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)
  const retire = await lou.appel('DELETE', `/playlists/${p.id}/collaborateurs/crate_max`)
  assert.deepEqual([retire.statut, retire.corps.collaborateurs], [200, []])
  assert.equal((await lou.appel('DELETE', `/playlists/${p.id}/collaborateurs/vinyl_lou`)).statut, 400)

  // Export RGPD : les collaborations y figurent
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)
  await max.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(5)] })
  const exp = (await max.appel('GET', '/compte/export')).corps
  assert.ok(exp.collaborations.some((c) => c.playlist_id === p.id))

  // Un collaborateur supprime son compte : le lien disparaît, ses morceaux restent (sans auteur)
  const tmp = await membre('tmp@exemple.fr', 'passager', true)
  await tmp.appel('PUT', '/membres/vinyl_lou/abonnement')
  await lou.appel('PUT', '/abonnements/demandes/passager')
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/passager`)
  await tmp.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(6)] })
  assert.equal((await tmp.appel('DELETE', '/compte')).statut, 204)
  const apres = (await lou.appel('GET', '/playlists/' + p.id)).corps
  assert.deepEqual(apres.collaborateurs, [{ username: 'crate_max' }])
  const m6 = apres.morceaux.find((m) => m.titre === 'Titre 6')
  assert.ok(m6, 'le morceau ajouté reste')
  assert.equal(m6.ajoutePar, null)
})

test("compteur d'abonnés d'une playlist", async () => {
  await lou.appel('PATCH', '/profil', { estPublic: true })
  const p = (await lou.appel('POST', '/playlists', { nom: 'Suivie', morceaux: [morceau(1)] })).corps
  await lou.appel('PATCH', '/playlists/' + p.id, { estPublique: true })
  assert.equal((await visiteur.appel('GET', '/playlists/' + p.id)).corps.abonnes, 0)
  await bob.appel('PUT', `/playlists/${p.id}/suivi`)
  await max.appel('PUT', `/playlists/${p.id}/suivi`)
  await max.appel('PUT', `/playlists/${p.id}/suivi`) // deux fois : compte une fois
  assert.equal((await visiteur.appel('GET', '/playlists/' + p.id)).corps.abonnes, 2)
  assert.equal((await lou.appel('GET', '/playlists')).corps.find((x) => x.id === p.id).abonnes, 2)
  assert.equal((await visiteur.appel('GET', '/membres/vinyl_lou')).corps.playlists.find((x) => x.id === p.id).abonnes, 2)
  await bob.appel('DELETE', `/playlists/${p.id}/suivi`)
  assert.equal((await lou.appel('GET', '/playlists/' + p.id)).corps.abonnes, 1)
})
