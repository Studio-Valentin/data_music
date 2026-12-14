import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { preparer } from './outils.js'

let t
before(async () => {
  t = await preparer({ LIMITE_RETOURS_ADRESSE: '6' })
})
after(() => t.fermer())

const avis = (plus = {}) => ({ type: 'idee', message: 'Ce serait bien d’avoir un mode sombre automatique.', page: '/disque/123', ecran: '390x844', langue: 'fr', ...plus })

test('avis : un visiteur peut en laisser un, avec un e-mail facultatif', async () => {
  const visiteur = t.nouveau()
  const r = await visiteur.appel('POST', '/retours', avis({ contact: ' Visiteur@Exemple.fr ' }))
  assert.equal(r.statut, 201)
  const ligne = await t.base('retours').first()
  assert.equal(ligne.utilisateur_id, null)
  assert.equal(ligne.contact, 'visiteur@exemple.fr')
  assert.equal(ligne.page, '/disque/123')
  assert.equal(ligne.ecran, '390x844')
  assert.equal(ligne.type, 'idee')
})

test('avis : un membre est identifié par son compte, sans e-mail en plus', async () => {
  const alice = t.nouveau()
  await alice.inscrire('alice@exemple.fr')
  const r = await alice.appel('POST', '/retours', avis({ type: 'probleme', contact: 'autre@exemple.fr' }))
  assert.equal(r.statut, 201)
  const ligne = await t.base('retours').where({ type: 'probleme' }).first()
  assert.ok(ligne.utilisateur_id)
  assert.equal(ligne.contact, null)

  // Ses avis font partie de ses données… et disparaissent avec son compte.
  const donnees = (await alice.appel('GET', '/compte/export')).corps
  assert.equal(donnees.retours.length, 1)
  assert.equal(donnees.retours[0].type, 'probleme')
  assert.equal((await alice.appel('DELETE', '/compte')).statut, 204)
  assert.equal(await t.base('retours').where({ type: 'probleme' }).first(), undefined)
})

test('avis : ce qui est refusé', async () => {
  const visiteur = t.nouveau()
  const refus = async (plus, statut = 400) => assert.equal((await visiteur.appel('POST', '/retours', avis(plus))).statut, statut)
  await refus({ message: '   ' })
  await refus({ message: 'x'.repeat(2001) })
  await refus({ type: 'insulte' })
  await refus({ page: 'https://autre-site.example/x' })
  await refus({ page: '/a?recherche=secret' })
  await refus({ contact: 'pas-un-email' })
  // Mauvais Origin : refusé comme partout ailleurs
  const autre = await visiteur.appel('POST', '/retours', avis(), { origin: 'https://autre-site.example' })
  assert.equal(autre.statut, 403)
  // Un champ facultatif mal formé est ignoré, pas fatal
  assert.equal((await visiteur.appel('POST', '/retours', avis({ ecran: 'grand', langue: 'xx' }))).statut, 201)
  const ligne = await t.base('retours').where({ ecran: null }).first()
  assert.equal(ligne.langue, null)
})

test('avis : le champ piège des robots ne garde rien', async () => {
  const avant = (await t.base('retours').count({ n: '*' }).first()).n
  const r = await t.nouveau().appel('POST', '/retours', avis({ site: 'http://spam.example' }))
  assert.equal(r.statut, 201)
  assert.equal((await t.base('retours').count({ n: '*' }).first()).n, avant)
})

test('avis : le nombre par adresse est limité', async () => {
  // Plus tôt dans ce fichier, la même adresse (de test) a déjà envoyé 3 avis
  // acceptés et 1 piège ; la limite est de 6.
  const visiteur = t.nouveau()
  let dernier
  for (let i = 0; i < 4; i++) dernier = (await visiteur.appel('POST', '/retours', avis())).statut
  assert.equal(dernier, 429)
})
