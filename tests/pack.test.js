const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {execFileSync} = require('node:child_process')
const {plan,zip} = require('../web/pack')
const jpeg = (name,i=1) => new File([Uint8Array.of(255,216,255,i,255,217)],name)
const photos = [jpeg('front.jpg'), jpeg('back.jpg',2)]
const sample = readFileSync(__dirname+'/../web/example.csv','utf8')
const run = (rows, files=photos.slice(0,1)) => plan(files,'source,view,skus\n'+rows)
test('two views, four SKUs, eight exact copies and a traceable CSV', async()=>{
  const batch = plan(photos,sample)
  assert.deepEqual(batch.errors,[])
  assert.equal(batch.outputs.length,8)
  assert.equal(batch.count,4)
  const archive = await zip(batch)
  execFileSync('python3',['-c',`
import csv, sys, zipfile, io
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert z.testzip() is None and len(z.namelist())==9
rows=list(csv.DictReader(io.StringIO(z.read('manifest.csv').decode('utf-8-sig'))))
assert len(rows)==8
for i in range(1,5):
 for j,name in enumerate(('front.jpg','back.jpg'),1):
  path=f'004{i}/004{i}_0{j}.jpg'
  assert z.read(path)==bytes([255,216,255,j,255,217])
  assert any(r['source']==name and r['output']==path and r['sku']==f'004{i}' for r in rows)
`],{input:Buffer.from(await archive.arrayBuffer())})
})
test('flat layout, TSV, UTF-8 BOM and literal leading zeros',()=>{
  const batch=plan(photos.slice(0,1),'\uFEFFsource\tview\tskus\r\nfront.jpg\t001\t009,010',false)
  assert.deepEqual(batch.outputs.map(x=>x.path),['009_001.jpg','010_001.jpg'])
})
test('quoted commas and Unicode in filenames',()=>{
  const b=run('"茶,杯.JPG",01,"002,003"',[jpeg('茶,杯.JPG')])
  assert.deepEqual(b.errors,[])
  assert.equal(b.outputs[1].path,'003/003_01.JPG')
})
test('repeated source allowed for different targets',()=>assert.deepEqual(run('front.jpg,01,A\nfront.jpg,01,B').errors,[]))
for (const row of ['missing.jpg,01,A','front.jpg,01,CON','front.jpg,01,../x','front.jpg,01,A|a','front.jpg,01,A|A','front.jpg,01,A|','front.jpg,01,"ABC','front.jpg,01,A,B','front.jpg,../b,A','front.jpg,01,=10','front.jpg,01,A\nfront.jpg,01,A']) {
  test('block '+JSON.stringify(row),async()=>{
    const batch=run(row)
    assert.ok(batch.errors.length)
    await assert.rejects(zip(batch))
  })
}
test('ambiguous and unused sources block output',()=>{
  assert.ok(run('front.jpg,1,A',[photos[0],photos[0]]).errors.length)
  assert.ok(run('front.jpg,1,A',photos).errors.length)
})
test('expanded bytes and copy count are bounded',()=>{
  assert.ok(run('front.jpg,1,A|B',[{name:'front.jpg',size:65*1024**2}]).errors.length)
  assert.throws(()=>run('front.jpg,1,'+Array.from({length:501},(_,i)=>i).join('|')))
})
test('wrong JPEG signature fails before download',async()=>{
  await assert.rejects(zip(run('front.jpg,01,A',[new File(['hello'],'front.jpg')])),/signature/)
})
