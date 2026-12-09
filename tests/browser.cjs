// Local application regression test. Run with Playwright and Chromium installed.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {execFileSync} = require('node:child_process')
const {mkdtempSync,rmSync} = require('node:fs')
const tmp = mkdtempSync(require('node:os').tmpdir()+'/sku-test-')
;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined})
  try {
    for(const width of [1360,390]) {
      const page = await browser.newPage({viewport:{width,height:900},acceptDownloads:true})
      const errors=[], requests=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url())})
      await page.goto(pathToFileURL(__dirname+'/../web/index.html').href)
      await page.context().setOffline(true)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.PREVIEW_DIR) await page.screenshot({path:process.env.PREVIEW_DIR+'/'+width+'.png',fullPage:true})
      await page.click('#demo')
      await page.waitForSelector('#rows tr')
      assert.equal(await page.locator('#rows tr').count(),8)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      const download = page.waitForEvent('download')
      await page.click('#download')
      await (await download).saveAs(tmp+'/example.zip')
      execFileSync('python3',['-c',`
import zipfile,sys
z=zipfile.ZipFile(sys.argv[1])
assert z.testzip()==None and len(z.namelist())==9
for angle in ('01','02'):
 data=[z.read(f'{s}/{s}_{angle}.jpg') for s in ['0041','0042','0043','0044']]
 assert len(set(data))==1 and data[0].startswith(b'\\xff\\xd8\\xff')
assert z.read('0041/0041_01.jpg') != z.read('0041/0041_02.jpg')
`,tmp+'/example.zip'])
      await page.selectOption('#format','flat')
      assert.equal(await page.locator('#rows tr:first-child td:last-child').innerText(),'0041_01.jpg')
      await page.fill('#mapping','source,view,skus\nfront.jpg,01,ABC|abc')
      assert.ok(await page.isDisabled('#download'))
      await page.click('#reset')
      assert.equal(await page.locator('#rows tr').count(),0)
      await page.setInputFiles('#photos',{name:'sample.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,2])})
      await page.setInputFiles('#csv',{name:'table.csv',mimeType:'text/csv',buffer:Buffer.from('source,view,skus\nsample.jpg,01,009|010')})
      await page.waitForSelector('#rows tr')
      assert.equal(await page.locator('#rows tr').count(),2)
      assert.deepEqual(errors,[])
      assert.deepEqual(requests,[])
      console.log(width,'px: offline demo, ZIP, layout, blocking, import and no HTTP requests passed')
      await page.close()
    }
  } finally {await browser.close();rmSync(tmp,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1})
