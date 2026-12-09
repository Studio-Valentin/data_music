// Le mélange de la lecture aléatoire (src/utils/melanger.js)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { melanger } from '../../src/utils/melanger.js'

test('mélange : mêmes éléments, liste d’origine intacte', () => {
  const liste = [1, 2, 3, 4, 5, 6]
  const m = melanger(liste)
  assert.deepEqual([...m].sort(), liste)
  assert.deepEqual(liste, [1, 2, 3, 4, 5, 6])
  assert.deepEqual(melanger([]), [])
  assert.deepEqual(melanger(['seul']), ['seul'])
})

test('mélange : chaque ordre a la même chance', () => {
  // 3 éléments → 6 ordres possibles ; sur 60 000 tirages, ~10 000 chacun
  const compte = new Map()
  for (let i = 0; i < 60000; i++) {
    const cle = melanger(['a', 'b', 'c']).join('')
    compte.set(cle, (compte.get(cle) ?? 0) + 1)
  }
  assert.equal(compte.size, 6)
  for (const n of compte.values()) assert.ok(n > 9000 && n < 11000, String(n))
})
