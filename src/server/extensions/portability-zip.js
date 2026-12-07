/**
 * portability-zip.js
 *
 * Minimal zero-dependency ZIP reader/writer built strictly on node:zlib & node:crypto
 * for DSH Chief v2.5.0 `.chief-bundle.zip` & diagnostics exports.
 */

import crypto from 'node:crypto'
import zlib from 'node:zlib'

const LOCAL_FILE_HEADER_SIG = 0x04034b50
const CENTRAL_DIR_HEADER_SIG = 0x02014b50
const EOCD_SIG = 0x06054b50
const FLAG_UTF8 = 0x0800
const METHOD_STORE = 0
const METHOD_DEFLATE = 8

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    }
    table[i] = c >>> 0
  }
  return table
})()

export function crc32Uint(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || '')
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function sha256Hex(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(String(input == null ? '' : input), 'utf8')
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

export function isSafeZipEntryPath(rawName) {
  if (typeof rawName !== 'string') return false
  const name = rawName.trim()
  if (!name || name.length > 260) return false
  if (/[\x00-\x1f\x7f]/.test(name)) return false
  if (name.includes('\\')) return false
  if (name.startsWith('/') || /^[a-zA-Z]:/.test(name)) return false
  const parts = name.split('/')
  if (parts.some(p => !p || p === '.' || p === '..')) return false
  return true
}

function toDosTimeDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  const year = Math.max(1980, Math.min(2107, d.getFullYear()))
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours()
  const minutes = d.getMinutes()
  const seconds = Math.floor(d.getSeconds() / 2)
  const dosTime = (hours << 11) | (minutes << 5) | seconds
  const dosDate = ((year - 1980) << 9) | (month << 5) | day
  return { dosTime, dosDate }
}

/**
 * Create a standard ZIP buffer from `{ name, data }` entries.
 */
export function createZipBuffer(entries = [], { compress = true, mtime = new Date() } = {}) {
  const localParts = []
  const centralParts = []
  let offset = 0
  const { dosTime, dosDate } = toDosTimeDate(mtime)
  const seen = new Set()

  for (const item of entries) {
    if (!item || typeof item.name !== 'string') continue
    const normalizedName = item.name.replace(/\\/g, '/').replace(/^\/+/, '')
    if (!isSafeZipEntryPath(normalizedName)) {
      throw new Error(`Unsafe ZIP entry path rejected: ${item.name}`)
    }
    if (seen.has(normalizedName)) {
      throw new Error(`Duplicate ZIP entry path rejected: ${normalizedName}`)
    }
    seen.add(normalizedName)

    const rawBuf = Buffer.isBuffer(item.data)
      ? item.data
      : Buffer.from(typeof item.data === 'string' ? item.data : JSON.stringify(item.data, null, 2), 'utf8')
    const crc = crc32Uint(rawBuf)
    let method = METHOD_STORE
    let payload = rawBuf
    if (compress && rawBuf.length > 64) {
      const deflated = zlib.deflateRawSync(rawBuf, { level: 6 })
      if (deflated.length < rawBuf.length) {
        method = METHOD_DEFLATE
        payload = deflated
      }
    }

    const nameBuf = Buffer.from(normalizedName, 'utf8')
    const lfh = Buffer.alloc(30 + nameBuf.length)
    lfh.writeUInt32LE(LOCAL_FILE_HEADER_SIG, 0)
    lfh.writeUInt16LE(20, 4) // version needed: 2.0
    lfh.writeUInt16LE(FLAG_UTF8, 6)
    lfh.writeUInt16LE(method, 8)
    lfh.writeUInt16LE(dosTime, 10)
    lfh.writeUInt16LE(dosDate, 12)
    lfh.writeUInt32LE(crc, 14)
    lfh.writeUInt32LE(payload.length, 18)
    lfh.writeUInt32LE(rawBuf.length, 22)
    lfh.writeUInt16LE(nameBuf.length, 26)
    lfh.writeUInt16LE(0, 28) // extra len
    nameBuf.copy(lfh, 30)

    const cdh = Buffer.alloc(46 + nameBuf.length)
    cdh.writeUInt32LE(CENTRAL_DIR_HEADER_SIG, 0)
    cdh.writeUInt16LE(20, 4) // version made by
    cdh.writeUInt16LE(20, 6) // version needed
    cdh.writeUInt16LE(FLAG_UTF8, 8)
    cdh.writeUInt16LE(method, 10)
    cdh.writeUInt16LE(dosTime, 12)
    cdh.writeUInt16LE(dosDate, 14)
    cdh.writeUInt32LE(crc, 16)
    cdh.writeUInt32LE(payload.length, 20)
    cdh.writeUInt32LE(rawBuf.length, 24)
    cdh.writeUInt16LE(nameBuf.length, 28)
    cdh.writeUInt16LE(0, 30) // extra len
    cdh.writeUInt16LE(0, 32) // comment len
    cdh.writeUInt16LE(0, 34) // disk start
    cdh.writeUInt16LE(0, 36) // internal attrs
    cdh.writeUInt32LE(0, 38) // external attrs
    cdh.writeUInt32LE(offset, 42)
    nameBuf.copy(cdh, 46)

    localParts.push(lfh, payload)
    centralParts.push(cdh)
    offset += lfh.length + payload.length
  }

  const centralBuf = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(EOCD_SIG, 0)
  eocd.writeUInt16LE(0, 4) // disk number
  eocd.writeUInt16LE(0, 6) // central dir start disk
  eocd.writeUInt16LE(centralParts.length, 8)
  eocd.writeUInt16LE(centralParts.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20) // comment len

  return Buffer.concat([...localParts, centralBuf, eocd])
}

/**
 * Parse and validate a ZIP buffer with strict path traversal, ZIP-bomb, and CRC-32 checks.
 */
export function parseZipBuffer(
  rawInput,
  {
    maxEntries = 256,
    maxEntryBytes = 8 * 1024 * 1024,
    maxTotalBytes = 32 * 1024 * 1024,
  } = {},
) {
  const buf = Buffer.isBuffer(rawInput) ? rawInput : Buffer.from(rawInput || '')
  if (buf.length < 22) {
    throw new Error('ZIP 文件过小或格式无效')
  }

  // Locate EOCD scanning backwards up to 65557 bytes
  const minPos = Math.max(0, buf.length - 65557)
  let eocdOffset = -1
  for (let pos = buf.length - 22; pos >= minPos; pos -= 1) {
    if (buf.readUInt32LE(pos) === EOCD_SIG) {
      const commentLen = buf.readUInt16LE(pos + 20)
      if (pos + 22 + commentLen === buf.length) {
        eocdOffset = pos
        break
      }
    }
  }
  if (eocdOffset < 0) {
    throw new Error('ZIP 缺少有效的中央目录结束标记 (EOCD)')
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10)
  const cdSize = buf.readUInt32LE(eocdOffset + 12)
  const cdOffset = buf.readUInt32LE(eocdOffset + 16)
  if (totalEntries > maxEntries) {
    throw new Error(`ZIP 条目数 (${totalEntries}) 超出安全上限 (${maxEntries})`)
  }
  if (cdOffset + cdSize > eocdOffset) {
    throw new Error('ZIP 中央目录偏移越界，文件可能已损坏')
  }

  const out = new Map()
  let totalUncompressed = 0
  let cursor = cdOffset

  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > eocdOffset || buf.readUInt32LE(cursor) !== CENTRAL_DIR_HEADER_SIG) {
      throw new Error('ZIP 中央目录条目头损坏')
    }
    const method = buf.readUInt16LE(cursor + 10)
    const expectedCrc = buf.readUInt32LE(cursor + 16)
    const compSize = buf.readUInt32LE(cursor + 20)
    const uncompSize = buf.readUInt32LE(cursor + 24)
    const nameLen = buf.readUInt16LE(cursor + 28)
    const extraLen = buf.readUInt16LE(cursor + 30)
    const commentLen = buf.readUInt16LE(cursor + 32)
    const localOffset = buf.readUInt32LE(cursor + 42)

    const nameEnd = cursor + 46 + nameLen
    if (nameEnd > eocdOffset) throw new Error('ZIP 文件名长度越界')
    const rawName = buf.toString('utf8', cursor + 46, nameEnd)
    cursor = nameEnd + extraLen + commentLen

    // Skip explicit directory entries safely if valid prefix
    if (rawName.endsWith('/')) {
      const cleanDir = rawName.slice(0, -1)
      if (cleanDir && !isSafeZipEntryPath(cleanDir)) {
        throw new Error(`ZIP 目录路径不安全: ${rawName}`)
      }
      continue
    }

    if (!isSafeZipEntryPath(rawName)) {
      throw new Error(`ZIP 包含非法或越界路径: ${rawName}`)
    }
    if (out.has(rawName)) {
      throw new Error(`ZIP 包含重复文件路径: ${rawName}`)
    }
    if (uncompSize > maxEntryBytes) {
      throw new Error(`ZIP 条目 ${rawName} 体积超出单文件上限 (${maxEntryBytes} 字节)`)
    }
    if (totalUncompressed + uncompSize > maxTotalBytes) {
      throw new Error(`ZIP 解压总体积超出安全上限 (${maxTotalBytes} 字节)`)
    }

    if (localOffset + 30 > cdOffset || buf.readUInt32LE(localOffset) !== LOCAL_FILE_HEADER_SIG) {
      throw new Error(`ZIP 本地文件头损坏: ${rawName}`)
    }
    const lfhNameLen = buf.readUInt16LE(localOffset + 26)
    const lfhExtraLen = buf.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + lfhNameLen + lfhExtraLen
    if (localOffset + 30 + lfhNameLen > cdOffset) {
      throw new Error(`ZIP 本地文件头名称越界: ${rawName}`)
    }
    const lfhName = buf.toString('utf8', localOffset + 30, localOffset + 30 + lfhNameLen)
    if (lfhName !== rawName) {
      throw new Error(`ZIP 文件名不一致: ${rawName} !== ${lfhName}`)
    }
    const dataEnd = dataStart + compSize
    if (dataEnd > cdOffset) {
      throw new Error(`ZIP 条目数据越界: ${rawName}`)
    }
    const compSlice = buf.subarray(dataStart, dataEnd)

    let data
    if (method === METHOD_STORE) {
      data = Buffer.from(compSlice)
    } else if (method === METHOD_DEFLATE) {
      data = zlib.inflateRawSync(compSlice, { maxOutputLength: maxEntryBytes + 1 })
    } else {
      throw new Error(`不支持的 ZIP 压缩算法 (${method}): ${rawName}`)
    }

    if (data.length > maxEntryBytes || data.length !== uncompSize) {
      throw new Error(`ZIP 条目解压长度校验失败: ${rawName}`)
    }
    totalUncompressed += data.length
    if (totalUncompressed > maxTotalBytes) {
      throw new Error(`ZIP 解压总体积超出安全上限 (${maxTotalBytes} 字节)`)
    }

    const actualCrc = crc32Uint(data)
    if (actualCrc !== expectedCrc) {
      throw new Error(`ZIP CRC-32 校验不通过: ${rawName}`)
    }
    out.set(rawName, data)
  }

  return out
}
