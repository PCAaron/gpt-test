/* Group identical source bytes under multiple delivery names. No filesystem writes. */
const Pack = (() => {
  const enc = new TextEncoder()
  const maxBytes = 128 * 1024 ** 2
  const maxCopies = 500
  const key = s => s.normalize('NFC').toUpperCase()
  const valid = s => /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(s) &&
    !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(s)

  function fields(line, delim) {
    const values = []
    let value = '', state = 'plain'
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (state === 'quoted') {
        if (c !== '"') value += c
        else if (line[i+1] === '"') { value += '"'; i++ }
        else state = 'closed'
      } else if (c === delim) {
        values.push(value.trim())
        value = ''
        state = 'plain'
      } else if (c === '"' && !value && state === 'plain') state = 'quoted'
      else if (state === 'closed' || c === '"') throw Error('Invalid CSV quotes.')
      else value += c
    }
    if (state === 'quoted') throw Error('Unclosed quote. Use one line per photo.')
    return values.concat(value.trim())
  }

  function plan(files, text, folders = true) {
    const outputs = [], errors = [], sources = new Map(), paths = new Map(), used = new Set()
    const skuCase = new Map()
    let bytes = 0
    if (text.length > 200000 || files.length > maxCopies) throw Error('Split the batch. Maximum 500 photos and 200,000 mapping characters.')
    for (const file of files) {
      if (!/\.jpe?g$/i.test(file.name) || !file.size || /[\x00-\x1f]/.test(file.name)) errors.push('Choose non-empty JPEG files with single-line filenames.')
      if (sources.has(file.name)) errors.push('Ambiguous source name: ' + file.name)
      sources.set(file.name, file)
    }
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)
    const sep = lines[0].includes('\t') ? '\t' : ','
    if (fields(lines[0], sep).join(',').toLowerCase() !== 'source,view,skus' || fields(lines[0],sep).length !== 3)
      throw Error('Start with the header source,view,skus or paste three tab-separated columns.')
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue
      const at = 'Row ' + (i+1) + ' · '
      let cells
      try { cells = fields(lines[i], sep) }
      catch (e) { errors.push(at + e.message); continue }
      if (cells.length !== 3) { errors.push(at + 'Expected three columns. Separate SKUs with |.'); continue }
      const [name, view, list] = cells
      const file = sources.get(name)
      if (!file) { errors.push(at + 'Missing file: ' + name); continue }
      used.add(name)
      if (!valid(view)) { errors.push(at + 'Invalid view: ' + view); continue }
      for (const part of list.split(/[|,]/)) {
        if (outputs.length >= maxCopies || errors.length > 500) throw Error('Split this batch into at most 500 outputs and fix invalid rows.')
        const sku = part.trim()
        if (!valid(sku)) { errors.push(at + 'Invalid or reserved SKU: ' + sku); continue }
        if (skuCase.has(key(sku)) && skuCase.get(key(sku)) !== sku) {
          errors.push(at + 'Inconsistent SKU capitalization: ' + sku); continue
        }
        skuCase.set(key(sku), sku)
        const path = (folders ? sku + '/' : '') + sku + '_' + view + name.slice(name.lastIndexOf('.'))
        if (paths.has(key(path))) { errors.push(at + 'Duplicate output with row ' + paths.get(key(path)) + ': ' + path); continue }
        paths.set(key(path), i+1)
        bytes += file.size
        outputs.push({file, path, sku, view, row:i+1})
      }
    }
    for (const name of sources.keys()) if (!used.has(name)) errors.push('Unmapped photo: ' + name)
    if (!outputs.length) errors.push('Map at least one photo to a SKU.')
    if (bytes > maxBytes) errors.push('Copies exceed 128 MiB. Split the mapping and select only its photos.')
    return {outputs, errors, bytes, count:skuCase.size}
  }

  const table = Uint32Array.from({length:256}, (_,n) => {
    for (let i=0; i<8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
    return n
  })
  function crc32(data) {
    let c = 0xffffffff
    for (const b of data) c = table[(c ^ b) & 255] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }

  // ZIP32 STORE. Counts and offsets are bounded by plan(). No image re-encoding.
  function record(...pairs) {
    const bytes = new Uint8Array(pairs.reduce((n,[width])=>n+width,0))
    const view = new DataView(bytes.buffer)
    let offset = 0
    for (const [width, value] of pairs) {
      if (width === 2) view.setUint16(offset,value,true)
      else view.setUint32(offset,value,true)
      offset += width
    }
    return bytes
  }
  function cell(value) {
    const s = String(value)
    return '"' + (/^[\s\uFEFF]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"'
  }
  async function zip(batch) {
    if (batch.errors.length || !batch.outputs.length) throw Error('Resolve all errors first.')
    const local = [], central = [], cache = new Map()
    const manifest = ['row,source,sku,view,output']
    let offset = 0, indexSize = 0
    function add(path, data, crc) {
      const name = enc.encode(path)
      const info = [[2,20],[2,0x800],[2,0],[2,0],[2,33],[4,crc],[4,data.length],[4,data.length],[2,name.length],[2,0]]
      const header = record([4,0x04034b50], ...info)
      const entry = record([4,0x02014b50],[2,20],...info,[2,0],[2,0],[2,0],[4,0],[4,offset])
      local.push(header,name,data)
      central.push(entry,name)
      offset += header.length + name.length + data.length
      indexSize += entry.length + name.length
    }
    for (const {file, path, sku, view, row} of batch.outputs) {
      if (!cache.has(file)) {
        const data = new Uint8Array(await file.arrayBuffer())
        if (data.length !== file.size || data[0] !== 255 || data[1] !== 216 || data[2] !== 255)
          throw Error('Check JPEG signature: ' + file.name)
        cache.set(file, {data, crc:crc32(data)})
      }
      const {data,crc} = cache.get(file)
      add(path,data,crc)
      manifest.push([row,file.name,sku,view,path].map(cell).join(','))
    }
    const csv = enc.encode('\uFEFF'+manifest.join('\r\n')+'\r\n')
    add('manifest.csv',csv,crc32(csv))
    const n = batch.outputs.length + 1
    const end = record([4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,indexSize],[4,offset],[2,0])
    return new Blob([...local,...central,end], {type:'application/zip'})
  }
  return {plan, zip}
})()
if (typeof module !== 'undefined') module.exports = Pack
