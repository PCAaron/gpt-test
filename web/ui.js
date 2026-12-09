'use strict'
const el = id => document.getElementById(id)
const mapping = el('mapping')
let files = [], batch, busy = false, sample = false
function refresh() {
  el('files').textContent = files.length ? files.length + (sample ? ' example JPEGs' : ' selected · choose again to replace') : 'or drop photos here to start'
  el('names').textContent = files.map(f => f.name).join('\n')
  el('selected').hidden = !files.length
  el('issues').replaceChildren()
  el('rows').replaceChildren()
  el('empty').hidden = false
  el('download').disabled = true
  el('summary').textContent = 'Waiting for photos and mapping'
  el('status').textContent = 'Original files stay untouched. Check that each photo shows the right product and angle.'
  batch = null
  if (!files.length || !mapping.value.trim()) {
    if (files.length) el('summary').textContent = 'Paste or import a mapping to continue'
    else if (mapping.value.trim()) el('summary').textContent = 'Choose the photos in your mapping'
    return
  }
  try {
    batch = Pack.plan(files,mapping.value,el('format').value === 'sku')
    const {outputs,errors,bytes,count} = batch
    el('summary').textContent = count + ' SKUs · ' + outputs.length + ' copies · ' +
      (bytes < 1048576 ? Math.ceil(bytes/1024) + ' KiB' : (bytes/1048576).toFixed(1) + ' MiB') + (errors.length ? ' · Check errors' : ' · Ready')
    for (const msg of errors) {
      const div = document.createElement('div')
      div.textContent = msg
      el('issues').append(div)
    }
    for (const item of outputs) {
      const row = el('rows').insertRow()
      row.insertCell().textContent = item.file.name
      row.insertCell().textContent = item.path
    }
    el('empty').hidden = !!outputs.length
    el('download').disabled = !!errors.length || busy
  } catch (e) {
    el('issues').textContent = e.message
    el('summary').textContent = 'Check your mapping'
  }
}
function lock(v) {
  busy = v
  for (const control of document.querySelectorAll('button,select,textarea,input')) control.disabled = v
  el('download').disabled = v || !batch || !!batch.errors.length
}
function useFiles(list) {
  if (busy || !list.length) return
  if (sample) mapping.value = ''
  sample = false
  files = Array.from(list)
  refresh()
}
el('choose').onclick = () => el('photos').click()
el('photos').onchange = e => { useFiles(e.target.files); e.target.value = '' }
el('load').onclick = () => el('csv').click()
el('csv').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  lock(true)
  try {
    if (file.size > 800000) throw Error('Choose a smaller UTF-8 CSV.')
    mapping.value = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if (sample) { files = []; sample = false }
    refresh()
  } catch (err) {
    mapping.value = ''
    refresh()
    el('issues').textContent = 'Could not read CSV. Use UTF-8 and at most 800 KB.'
  } finally { e.target.value = ''; lock(false) }
}
for (const event of ['dragover','drop']) window.addEventListener(event,e => e.preventDefault())
el('drop').ondragover = () => el('drop').classList.add('active')
el('drop').ondragleave = () => el('drop').classList.remove('active')
el('drop').ondrop = e => { el('drop').classList.remove('active'); useFiles(e.dataTransfer.files) }
mapping.oninput = refresh
el('format').onchange = refresh
el('reset').onclick = () => {
  files = []; mapping.value = ''; sample = false; el('format').value = 'sku'; refresh()
}
async function fixture(name,color) {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 400
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0,0,600,400)
  ctx.fillStyle = 'white'
  ctx.font = 'bold 38px sans-serif'
  ctx.fillText('SAMPLE / ' + name,40,214)
  const data = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',0.9))
  if (!data) throw Error('Sample creation failed.')
  return new File([data],name,{type:'image/jpeg'})
}
el('demo').onclick = async () => {
  if (!sample && (files.length || mapping.value.trim()) && !confirm('Replace your current selection and mapping with sample data?')) return
  lock(true)
  try {
    files = await Promise.all([fixture('front.jpg','#286048'),fixture('back.jpg','#815a41')])
    sample = true
    mapping.value = 'source,view,skus\nfront.jpg,01,0041|0042|0043|0044\nback.jpg,02,0041|0042|0043|0044'
    refresh()
    if (window.innerWidth <= 850) el('summary').scrollIntoView({block:'center'})
  } catch (e) { el('issues').textContent = e.message }
  finally { lock(false) }
}
el('download').onclick = async () => {
  if (!batch || batch.errors.length || busy) return
  lock(true)
  el('status').textContent = 'Building ZIP locally…'
  try {
    const zip = await Pack.zip(batch)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(zip)
    link.download = sample ? 'sku-fold-example.zip' : 'sku-fold.zip'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    el('status').textContent = 'ZIP prepared. Unzip and compare the files with manifest.csv before delivery.'
  } catch (err) { el('status').textContent = 'Export failed. ' + err.message }
  finally { lock(false) }
}
