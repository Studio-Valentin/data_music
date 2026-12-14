import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { preparer } from './outils.js'

let t
before(async () => {
  t = await preparer({ LIMITE_RETOURS_MEMBRE: '3' })
})
after(() => t.fermer())

const avis = (plus = {}) => ({ type: 'idee', message: 'Ce serait bien d’avoir un mode sombre automatique.', page: '/disque/123', ecran: '390x844', langue: 'fr', ...plus })
const membre = async (email, username) => {
  const n = t.nouveau()
  await n.inscrire(email)
  if (username) await n.appel('PUT', '/profil/username', { username })
  return n
}

test('avis : réservé aux membres', async () => {
  const visiteur = t.nouveau()
  assert.equal((await visiteur.appel('POST', '/retours', avis())).statut, 401)
  assert.equal(await t.base('retours').first(), undefined)
})

test('avis : un membre en laisse un, rattaché à son compte, sans e-mail', async () => {
  const alice = await membre('alice@exemple.fr')
  const r = await alice.appel('POST', '/retours', avis({ type: 'probleme', contact: 'autre@exemple.fr' }))
  assert.equal(r.statut, 201)
  const ligne = await t.base('retours').first()
  assert.ok(ligne.utilisateur_id)
  assert.equal(ligne.type, 'probleme')
  assert.equal(ligne.page, '/disque/123')
  assert.equal(ligne.ecran, '390x844')
  assert.equal(ligne.repere_x, null)
  assert.equal('contact' in ligne, false)

  // Ses avis font partie de ses données… et disparaissent avec son compte.
  const donnees = (await alice.appel('GET', '/compte/export')).corps
  assert.equal(donnees.retours.length, 1)
  assert.equal((await alice.appel('DELETE', '/compte')).statut, 204)
  assert.equal(await t.base('retours').first(), undefined)
})

test('avis : le repère épinglé est gardé, ou refusé s’il est mal formé', async () => {
  const bob = await membre('bob@exemple.fr')
  const r = await bob.appel('POST', '/retours', avis({ repere: { x: 42.456, y: 1234.6, cible: 'button.btn « Créer un compte »' } }))
  assert.equal(r.statut, 201)
  const ligne = await t.base('retours').first()
  assert.equal(Number(ligne.repere_x), 42.46)
  assert.equal(ligne.repere_y, 1235)
  assert.equal(ligne.repere_cible, 'button.btn « Créer un compte »')
  for (const repere of [{ x: 120, y: 5 }, { x: 5, y: -1 }, { x: 'a', y: 5 }, { x: 5, y: 5, cible: 'x'.repeat(161) }, 'ici'])
    assert.equal((await bob.appel('POST', '/retours', avis({ repere }))).statut, 400)
  assert.equal((await t.base('retours').count({ n: '*' }).first()).n, 1)
})

test('avis : ce qui est refusé', async () => {
  const camille = await membre('camille@exemple.fr')
  const refus = async (plus, statut = 400) => assert.equal((await camille.appel('POST', '/retours', avis(plus))).statut, statut)
  await refus({ message: '   ' })
  await refus({ message: 'x'.repeat(2001) })
  await refus({ type: 'insulte' })
  await refus({ page: 'https://autre-site.example/x' })
  await refus({ page: '/a?recherche=secret' })
  // Mauvais Origin : refusé comme partout ailleurs
  assert.equal((await camille.appel('POST', '/retours', avis(), { origin: 'https://autre-site.example' })).statut, 403)
  // Un champ facultatif mal formé est ignoré, pas fatal
  assert.equal((await camille.appel('POST', '/retours', avis({ ecran: 'grand', langue: 'xx' }))).statut, 201)
})

test('avis : nombre limité par membre, sauf pour carlito', async () => {
  const denis = await membre('denis@exemple.fr', 'denis')
  const statuts = []
  for (let i = 0; i < 5; i++) statuts.push((await denis.appel('POST', '/retours', avis())).statut)
  assert.deepEqual(statuts, [201, 201, 201, 429, 429])
  // La limite est PAR MEMBRE : un autre membre n'est pas bloqué
  const elsa = await membre('elsa@exemple.fr', 'elsa')
  assert.equal((await elsa.appel('POST', '/retours', avis())).statut, 201)
  // carlito : aucune limite
  const carlito = await membre('carlito@exemple.fr', 'carlito')
  for (let i = 0; i < 8; i++) assert.equal((await carlito.appel('POST', '/retours', avis())).statut, 201)
})
