// Keep UTF-8 values below SecureStore's per-item limit without splitting emoji.
export function credentialChunks(text: string, limit = 1500) {
  const chunks: string[] = [];
  let chunk = "",
    bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
    if (bytes + size > limit) {
      chunks.push(chunk);
      chunk = "";
      bytes = 0;
    }
    chunk += char;
    bytes += size;
  }
  chunks.push(chunk);
  return chunks;
}
