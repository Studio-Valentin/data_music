// Playlists collaboratives (invitation à accepter), notifications et compteur
// d'abonnés d'une playlist.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { morceau, preparer } from './outils.js'
import { peutInviterCollaborateur, peutModifierMorceaux, peutModifierPlaylist, peutVoirPlaylist } from '../src/regles/visibilite.js'

let t, lou, max, bob, discret, visiteur
async function membre(email, username, estPublic) {
  const n = t.nouveau()
  await n.inscrire(email)
  await n.appel('PUT', '/profil/username', { username })
  if (estPublic) await n.appel('PATCH', '/profil', { estPublic: true })
  return n
}
const id = (m) => encodeURIComponent(m.id)
// lou invite max, et max accepte : il devient collaborateur
async function inviterEtAccepter(p, invite = max, username = 'crate_max') {
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/${username}`)
  assert.equal((await invite.appel('PUT', `/invitations/${p.id}`)).statut, 200)
}

before(async () => {
  t = await preparer()
  lou = await membre('lou@exemple.fr', 'vinyl_lou', false) // profil PRIVÉ
  max = await membre('max@exemple.fr', 'crate_max', true)
  bob = await membre('bob@exemple.fr', 'bob', true)
  discret = await membre('discret@exemple.fr', 'discret', false) // privé, ne suit pas lou
  visiteur = t.nouveau()
  // max est un abonné accepté de lou ; bob (public) et discret (privé) ne le sont pas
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
  // Inviter : un abonné accepté, ou un profil public ; jamais soi-même
  assert.equal(peutInviterCollaborateur('lou', { id: 'max', est_public: 0 }, true), true)
  assert.equal(peutInviterCollaborateur('lou', { id: 'bob', est_public: 1 }, false), true)
  assert.equal(peutInviterCollaborateur('lou', { id: 'eve', est_public: 0 }, false), false)
  assert.equal(peutInviterCollaborateur('lou', { id: 'lou', est_public: 1 }, true), false)
})

test('inviter : seulement l’auteur ; un abonné accepté ou un profil public', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'À plusieurs', morceaux: [morceau(1)] })).corps
  assert.deepEqual([p.collaborateurs, p.invitations], [[], []])
  assert.equal(p.abonnes, 0)
  // discret : profil privé qui ne suit pas lou
  const refus = await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/discret`)
  assert.deepEqual([refus.statut, refus.corps.erreur], [400, 'playlist.collaborateurs.erreurs.nonInvitable'])
  // soi-même, ou un inconnu
  assert.equal((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/vinyl_lou`)).statut, 400)
  assert.equal((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/personne`)).statut, 404)
  // un autre que l'auteur ne peut pas inviter (même pas max, abonné)
  assert.equal((await max.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)).statut, 404)
  assert.equal((await visiteur.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)).statut, 401)

  // Invité : en attente tant qu'il n'a pas accepté (l'auteur seul le voit)
  const ok = await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/@Crate_Max`)
  assert.equal(ok.statut, 200)
  assert.deepEqual([ok.corps.collaborateurs, ok.corps.invitations], [[], [{ username: 'crate_max' }]])
  assert.ok(!JSON.stringify(ok.corps).includes('@exemple.fr'))
  // bob : pas abonné, mais profil public → invitable
  assert.deepEqual((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/bob`)).corps.invitations.map((i) => i.username), ['crate_max', 'bob'])
  // deux fois : sans effet
  assert.equal((await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)).corps.invitations.length, 2)
  // les autres ne voient pas les invitations
  assert.equal((await lou.appel('PATCH', '/profil', { estPublic: true })).statut, 200)
  await lou.appel('PATCH', '/playlists/' + p.id, { estPublique: true })
  const vueVisiteur = (await visiteur.appel('GET', '/playlists/' + p.id)).corps
  assert.deepEqual([vueVisiteur.collaborateurs, vueVisiteur.invitations], [[], undefined])
  await lou.appel('PATCH', '/profil', { estPublic: false })
  // l'auteur annule l'invitation de bob
  assert.deepEqual((await lou.appel('DELETE', `/playlists/${p.id}/collaborateurs/bob`)).corps.invitations, [{ username: 'crate_max' }])
})

test('invitation : notification, voir avant de répondre, accepter ou refuser', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'À décider', morceaux: [morceau(1)] })).corps
  const avant = (await max.appel('GET', '/notifications')).corps.invitations
  await lou.appel('PUT', `/playlists/${p.id}/collaborateurs/crate_max`)
  // Notification (dans l'application) et liste de mes invitations
  assert.equal((await max.appel('GET', '/notifications')).corps.invitations, avant + 1)
  const invitations = (await max.appel('GET', '/invitations')).corps
  const mienne = invitations.find((i) => i.id === p.id)
  assert.deepEqual([mienne.nom, mienne.auteur, mienne.morceaux.length], ['À décider', { username: 'vinyl_lou' }, 1])
  // Invité : il voit la playlist privée, mais ne modifie rien tant qu'il n'a pas accepté
  const vue = (await max.appel('GET', '/playlists/' + p.id)).corps
  assert.deepEqual([vue.invitation, vue.collaborative], [true, false])
  assert.equal((await max.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(9)] })).statut, 404)
  assert.equal((await max.appel('PATCH', `/playlists/${p.id}/morceaux?morceau=${id(morceau(1))}`, { bpm: 120 })).statut, 404)
  assert.equal((await max.appel('DELETE', `/playlists/${p.id}/morceaux?morceau=${id(morceau(1))}`)).statut, 404)
  assert.ok(!(await max.appel('GET', '/playlists')).corps.some((x) => x.id === p.id))
  // Personne d'autre ne peut répondre à sa place
  assert.equal((await bob.appel('PUT', `/invitations/${p.id}`)).statut, 404)
  assert.equal((await visiteur.appel('GET', '/invitations')).statut, 401)
  assert.equal((await visiteur.appel('GET', '/notifications')).statut, 401)

  // Accepter : il collabore, la notification disparaît
  assert.deepEqual((await max.appel('PUT', `/invitations/${p.id}`)).corps, { acceptee: true })
  assert.equal((await max.appel('GET', '/notifications')).corps.invitations, avant)
  assert.equal((await max.appel('PUT', `/invitations/${p.id}`)).statut, 404) // déjà acceptée
  assert.equal((await max.appel('GET', '/playlists/' + p.id)).corps.collaborative, true)
  assert.equal((await max.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(9)] })).corps.ajoutes, 1)
  assert.deepEqual((await lou.appel('GET', '/playlists/' + p.id)).corps.collaborateurs, [{ username: 'crate_max' }])

  // Refuser : l'invitation disparaît, la playlist privée redevient invisible
  const q = (await lou.appel('POST', '/playlists', { nom: 'Non merci', morceaux: [] })).corps
  await lou.appel('PUT', `/playlists/${q.id}/collaborateurs/crate_max`)
  assert.equal((await max.appel('DELETE', `/invitations/${q.id}`)).statut, 204)
  assert.equal((await max.appel('GET', '/playlists/' + q.id)).statut, 404)
  assert.deepEqual((await lou.appel('GET', '/playlists/' + q.id)).corps.invitations, [])

  // Demandes d'abonnement : comptées aussi
  const n0 = (await lou.appel('GET', '/notifications')).corps
  await discret.appel('PUT', '/membres/vinyl_lou/abonnement')
  const n1 = (await lou.appel('GET', '/notifications')).corps
  assert.deepEqual([n1.demandes, n1.total], [n0.demandes + 1, n0.total + 1])
  await lou.appel('DELETE', '/abonnements/demandes/discret')
})

test('le collaborateur : voit la playlist privée, modifie les morceaux, pas le reste', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'Privée partagée', morceaux: [morceau(1), morceau(2)] })).corps
  assert.equal((await max.appel('GET', '/playlists/' + p.id)).statut, 404) // pas encore invité
  await inviterEtAccepter(p)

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
  await inviterEtAccepter(p)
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
  await inviterEtAccepter(p)
  await max.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(5)] })
  const exp = (await max.appel('GET', '/compte/export')).corps
  assert.ok(exp.collaborations.some((c) => c.playlist_id === p.id))

  // Un collaborateur supprime son compte : le lien disparaît, ses morceaux restent (sans auteur)
  const tmp = await membre('tmp@exemple.fr', 'passager', true)
  await tmp.appel('PUT', '/membres/vinyl_lou/abonnement')
  await lou.appel('PUT', '/abonnements/demandes/passager')
  await inviterEtAccepter(p, tmp, 'passager')
  await tmp.appel('POST', `/playlists/${p.id}/morceaux`, { morceaux: [morceau(6)] })
  assert.equal((await tmp.appel('DELETE', '/compte')).statut, 204)
  const apres = (await lou.appel('GET', '/playlists/' + p.id)).corps
  assert.deepEqual(apres.collaborateurs, [{ username: 'crate_max' }])
  const m6 = apres.morceaux.find((m) => m.titre === 'Titre 6')
  assert.ok(m6, 'le morceau ajouté reste')
  assert.equal(m6.ajoutePar, null)
})

test('création : publique si demandé, privée sinon (imports)', async () => {
  const publique = (await lou.appel('POST', '/playlists', { nom: 'Ouverte', morceaux: [], estPublique: true })).corps
  const privee = (await lou.appel('POST', '/playlists', { nom: 'Fermée', morceaux: [] })).corps
  assert.deepEqual([publique.estPublique, privee.estPublique], [true, false])
  assert.equal((await lou.appel('POST', '/playlists', { nom: 'Bizarre', morceaux: [], estPublique: 'oui' })).statut, 400)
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
