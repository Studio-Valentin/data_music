// =============================================================
// Smart playlist : le calcul de l'ordre (src/utils/enchainement.js).
//
// Ce code tourne dans le NAVIGATEUR, mais il ne dépend de rien : on le teste
// ici, avec les autres tests, pour qu'il soit vérifié à chaque Pull Request.
// =============================================================
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceCamelot, ecartBpm, ordreSmart, qualiteEnchainement } from '../../src/utils/enchainement.js'

const m = (id, bpm, tonalite) => ({ id, bpm, tonalite })
const ids = (liste) => liste.map((x) => x.id).join('')

test('roue Camelot et tempo', () => {
  assert.equal(distanceCamelot('8A', '8A'), 0)
  assert.equal(distanceCamelot('8A', '9A'), 1)
  assert.equal(distanceCamelot('8A', '8B'), 1) // relative majeure
  assert.equal(distanceCamelot('12A', '1A'), 1) // la roue boucle
  assert.equal(distanceCamelot('8A', '2A'), 6)
  assert.ok(ecartBpm(70, 140) < 0.01) // le double compte
  assert.ok(Math.abs(ecartBpm(120, 126) - 5) < 0.01)
})

test('ordre smart : ouverture gardée, voisins d’abord, sans données à la fin', () => {
  const liste = [m('a', 120, '8A'), m('x', null, null), m('b', 140, '2B'), m('c', 121, '9A'), m('d', 139, '3B'), m('e', 122, '10A')]
  assert.equal(ids(ordreSmart(liste)), 'acebdx')
  assert.equal(ids(liste), 'axbcde') // la liste d'origine n'est pas modifiée
  assert.equal(ids(ordreSmart([m('a', 120, null), m('b', 90, null)])), 'ab') // trop court : inchangé
  assert.equal(qualiteEnchainement(m('a', 120, '8A'), m('c', 121, '9A')), 'parfait')
  assert.equal(qualiteEnchainement(m('a', 120, '8A'), m('b', 140, '2B')), 'difficile')
  assert.equal(qualiteEnchainement(m('a', 120, '8A'), m('x', null, null)), null)
})

test('ordre smart : 2 000 morceaux, rapide, stable, aucun perdu', () => {
  const cles = Array.from({ length: 12 }, (_, i) => [`${i + 1}A`, `${i + 1}B`]).flat()
  let graine = 1
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647
  const grande = Array.from({ length: 2000 }, (_, i) => m('m' + i, hasard() < 0.1 ? null : 90 + Math.round(hasard() * 60), hasard() < 0.1 ? null : cles[Math.floor(hasard() * 24)]))
  const debut = performance.now()
  const ordre = ordreSmart(grande)
  assert.ok(performance.now() - debut < 1000)
  assert.equal(new Set(ordre).size, 2000)
  assert.deepEqual(ordreSmart(grande), ordre) // toujours le même résultat
  // Les transitions sont nettement meilleures que dans l'ordre d'origine
  const difficulte = (l) => l.slice(1).reduce((s, x, i) => s + ({ parfait: 0, bon: 1, difficile: 3 }[qualiteEnchainement(l[i], x)] ?? 0), 0)
  assert.ok(difficulte(ordre) < difficulte(grande) / 2)
})
