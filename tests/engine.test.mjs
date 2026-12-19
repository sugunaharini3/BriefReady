import assert from 'node:assert/strict'
import { analyze } from '../src/engine/index.js'
import { locate } from '../src/engine/evidence.js'

const labelOf = (a, q) => a.items.find((i) => i.quote?.toLowerCase() === q)?.label
let a = analyze('Build a modern shopping website quickly.')
assert.equal(labelOf(a, 'shopping website'), 'confirmed')
assert.equal(labelOf(a, 'modern'), 'unclear')
assert.equal(labelOf(a, 'quickly'), 'unclear')
assert.ok(a.items.some((i) => i.label === 'missing' && i.category === 'deadline'))
// never invent features
assert.ok(!a.items.some((i) => /cart|payment|login/i.test(i.title) && i.label === 'confirmed'))
// every confirmed/unclear item quotes real text
for (const t of ['Need an app for members to book classes. Launch by 15 March. Budget ₹80,000.', 'Logo for my cafe in 3 days, something creative']) {
  const r = analyze(t)
  for (const i of r.items.filter((x) => x.label !== 'missing')) assert.equal(t.slice(i.start, i.end), i.quote)
}
a = analyze('Need a mobile app. Launch by 15 March. Budget ₹80,000.')
assert.equal(a.items.find((i) => i.category === 'deadline').label, 'confirmed')
assert.ok(!a.items.some((i) => i.label === 'missing' && ['deadline', 'budget'].includes(i.category)))
assert.deepEqual(locate('Hello  World', 'hello world'), { start: 0, end: 12 })
assert.equal(locate('abc', 'xyz'), null)
console.log('engine tests passed')
