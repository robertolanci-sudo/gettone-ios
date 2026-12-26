// Aggiunta di Gettone a EmulatorJS: scompatta gli ZIP con il decompressore nativo del browser.
// È più veloce del worker originale e non si blocca su Safari. Se manca (iOS < 16.4) si torna al worker.
(() => {
  const P = window.EJS_COMPRESSION.prototype, old = P.decompress;
  async function unzip(d, cb) {
    const v = new DataView(d.buffer, d.byteOffset, d.byteLength), out = {};
    let i = d.length - 22; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) throw new Error("zip");
    let p = v.getUint32(i + 16, true);
    for (let n = v.getUint16(i + 10, true); n--;) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error("zip");
      const m = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      if ((m !== 0 && m !== 8) || size === 0xffffffff || v.getUint16(p + 8, true) & 1) throw new Error("zip");
      const name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nl)), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
      const raw = d.subarray(from, from + size);
      out[name] = name.endsWith("/") ? new Uint8Array(0) : m ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : raw.slice();
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    // le callback partono solo a scompattazione riuscita
    if (cb) for (const k in out) { cb(k, out[k]); out[k] = true; }
    return out;
  }
  P.decompress = async function (data, msg, cb) {
    if (this.isCompressed(data.slice(0, 10)) === "zip" && window.DecompressionStream) {
      try { return await unzip(data, cb); } catch (e) { console.warn("unzip nativo non riuscito, uso il worker", e); }
    }
    return old.call(this, data, msg, cb);
  };
})();
