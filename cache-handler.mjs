// ISR cache for the own server (deploy/), only in the standalone build (next.config.ts).
// The default handler writes every page rendered on request to .next/server/app. Crawlers
// visiting the programme pages filled the container with 11 GB within three hours, until the
// shared server's disk was full. This handler keeps pages in memory only and drops the least
// recently used ones beyond MAX_BYTES; a dropped page is simply rendered again.

const MAX_BYTES = 128 * 1024 * 1024
const cache = new Map()
let total = 0

// Approximate size: strings, buffers and the per-segment maps of app pages.
function sizeOf(value, depth = 0) {
  if (value == null || depth > 4) return 0
  if (typeof value === 'string') return value.length * 2
  if (ArrayBuffer.isView(value)) return value.byteLength
  if (value instanceof Map) {
    let size = 0
    for (const [key, item] of value) size += sizeOf(key, depth + 1) + sizeOf(item, depth + 1)
    return size
  }
  if (typeof value === 'object') {
    let size = 0
    for (const item of Object.values(value)) size += sizeOf(item, depth + 1)
    return size
  }
  return 8
}

function remove(key) {
  const entry = cache.get(key)
  if (!entry) return
  total -= entry.size
  cache.delete(key)
}

export default class CacheHandler {
  constructor(options) {
    this.options = options
  }

  async get(key) {
    const entry = cache.get(key)
    if (!entry) return null
    // Re-insert to mark the entry as recently used.
    cache.delete(key)
    cache.set(key, entry)
    return { value: entry.value, lastModified: entry.lastModified }
  }

  async set(key, data, ctx) {
    remove(key)
    if (!data) return
    const size = sizeOf(data) + key.length * 2
    if (size > MAX_BYTES / 8) return
    cache.set(key, { value: data, lastModified: Date.now(), tags: ctx?.tags || [], size })
    total += size
    for (const oldest of cache.keys()) {
      if (total <= MAX_BYTES) break
      remove(oldest)
    }
  }

  async revalidateTag(tags) {
    const list = [tags].flat()
    for (const [key, entry] of cache) if (entry.tags.some(tag => list.includes(tag))) remove(key)
  }

  resetRequestCache() {}
}
