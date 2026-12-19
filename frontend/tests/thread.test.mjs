import assert from 'node:assert/strict'
import { analyzeThread, applyReply, parseThread } from '../src/engine/thread.js'
import { analyze } from '../src/engine/index.js'
const thread = `Ravi: Hi, we need a modern website for our bakery. Budget around ₹20,000. Need it by Friday.\nMe: Sure, how many pages?\nRavi: Actually the budget is ₹35,000 and I need it by 30 December. Maybe 5 pages.`
const t = analyzeThread(thread)
console.log(parseThread(thread).map(m=>m.speaker))
console.log(t.conflicts); console.log(t.items.filter(i=>i.label!=='missing').map(i=>[i.msg,i.label,i.quote]))
for (const i of t.items.filter(i=>i.label!=='missing')) assert.equal(thread.slice(i.start,i.end), i.quote)
assert.ok(t.conflicts.length>=1)
const a = analyze('Build a modern shopping website quickly.')
const r = applyReply(a.items, 'Build a modern shopping website quickly.', 'Deadline is by 30 December. Budget ₹40,000. About 6 pages.', 1)
console.log(r.changes, r.counts)
for (const i of r.items.filter(i=>i.label!=='missing'&&i.start!=null)) assert.equal(r.text.slice(i.start,i.end), i.quote)
assert.ok(!r.items.some(i=>i.label==='missing'&&['deadline','budget','size'].includes(i.category)))
assert.equal(parseThread('Budget: 5000\nDeadline: Friday\nNeed a logo').length,1)
console.log('thread tests ok')
