export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/gecko.wasm.zst")) {
      const parts = ["gecko.wasm.zst.part00", "gecko.wasm.zst.part01"];
      const bufs = [];
      for (const p of parts) {
        const r = await env.ASSETS.fetch(new URL("/" + p, url));
        if (!r.ok) return new Response("part missing: " + p, { status: 500 });
        bufs.push(await r.arrayBuffer());
      }
      const total = bufs.reduce((a, b) => a + b.byteLength, 0);
      const out = new Uint8Array(total);
      let off = 0;
      for (const b of bufs) { out.set(new Uint8Array(b), off); off += b.byteLength; }
      return new Response(out, { headers: { "content-type": "application/octet-stream", "content-length": String(total) } });
    }
    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers);
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Embedder-Policy", "require-corp");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    return new Response(res.body, { status: res.status, headers: h });
  }
};
