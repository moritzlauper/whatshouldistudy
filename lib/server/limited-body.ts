/** Limit the bytes read even for streamed requests without a Content-Length. */
export async function boundedJson(req: Request, limit: number): Promise<unknown> {
  const reader = req.body?.getReader()
  if (!reader || Number(req.headers.get('content-length')) > limit) return null
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit) { await reader.cancel(); return null }
      chunks.push(value)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch { return null }
}
