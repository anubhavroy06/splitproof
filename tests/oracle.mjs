import assert from 'node:assert/strict'

export function verify({compare, shortcut, classifyLab, checkTransfer}) {
  const forms = []
  for (let d=2; d<=12; d++) {
    for (let n=1; n<d; n++) forms.push(Object.freeze({n,d}))
  }
  const ticks = f => f.n * (27720 / f.d)
  let pairs = 0
  for (const a of forms) for (const b of forms) {
    const x = ticks(a), y = ticks(b)
    const truth = x === y ? 'equal' : x > y ? 'left' : 'right'
    const deltas = [Math.sign(a.n-b.n), Math.sign(a.d-b.d)]
    const guess = deltas.every(s => s === 1) ? 'left' :
                  deltas.every(s => s === -1) ? 'right' : 'undecided'
    assert.equal(compare(a,b), truth, JSON.stringify([a,b]))
    assert.equal(shortcut(a,b), guess, JSON.stringify([a,b]))
    pairs++
  }
  assert.equal(pairs, 4356)
  for (const [n,d] of [[0,3],[1,0],[2,2],[4,3],[1,13],[-1,3],[1.2,4],[1,2.5],[NaN,3],[1,Infinity],['2',5]]) {
    for (const fn of [compare,shortcut]) {
      assert.throws(() => fn({n,d}, forms[0]))
      assert.throws(() => fn(forms[0], {n,d}))
    }
  }
  const cases = {
    A: [[5,'agree'],[6,'tie'],[7,'minimal'],[8,'other'],[9,'other']],
    B: [[8,'agree'],[7,'agree'],[6,'tie'],[5,'minimal'],[4,'other']]
  }
  for (const [id,rows] of Object.entries(cases)) {
    for (const [k,expected] of rows) assert.equal(classifyLab(id,k),expected)
  }
  for (const [id,k] of [['A',4],['A',10],['B',3],['B',9],['B',5.5],['X',5]]) {
    assert.throws(() => classifyLab(id,k))
  }
  const key = {T1:['right','half'],T2:['left','units'],T3:['equal','equiv']}
  for (const [id,[choice,reason]] of Object.entries(key)) {
    for (const pick of ['left','right','equal']) {
      for (const why of [reason,'digits','gap','unsure']) {
        assert.equal(checkTransfer(id,pick,why), pick===choice && why===reason)
      }
    }
  }
  assert.equal(checkTransfer('T1','right','units'),false)
  assert.equal(checkTransfer('T2','left','half'),false)
  assert.equal(checkTransfer('T3','equal','digits'),false)
  assert.equal(checkTransfer('T0','left','half'),false)
  return pairs
}
