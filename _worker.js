export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/wisp/") || url.pathname.endsWith("/wisp")) {
      if (request.headers.get("upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
      const upstream = await fetch(env.WISP_UPSTREAM || "https://wisp.mercurywork.shop/", { headers: { upgrade: "websocket" } });
      const ws = upstream.webSocket;
      if (!ws) return new Response("upstream failed", { status: 502 });
      ws.accept();
      const pair = new WebSocketPair();
      const client = pair[0], server = pair[1];
      server.accept();
      server.addEventListener("message", e => { try { ws.send(e.data); } catch {} });
      ws.addEventListener("message", e => { try { server.send(e.data); } catch {} });
      const close = () => { try { server.close(); } catch {} try { ws.close(); } catch {} };
      server.addEventListener("close", close);
      ws.addEventListener("close", close);
      server.addEventListener("error", close);
      ws.addEventListener("error", close);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname.endsWith("/wisp-url.txt")) {
      return new Response("wss://" + url.host + "/wisp/", { headers: { "content-type": "text/plain" } });
    }
    if (url.pathname.endsWith("/chrome-assets-v3.json")) {
      const r = await env.ASSETS.fetch(new URL("/chrome-assets.json", url));
      return new Response(r.body, { headers: { "content-type": "application/json", "cache-control": "no-cache" } });
    }
    if (url.pathname.endsWith("/gecko.wasm.zst") || url.pathname.endsWith("/chrome-assets.tar.zst") || url.pathname.endsWith("/chrome-assets-v3.tar.zst")) {
      const hit = await caches.default.match(request).catch(() => null);
      if (hit) return hit;
      const base = url.pathname.endsWith("/gecko.wasm.zst") ? "gecko.wasm.zst" : "chrome-assets.tar.zst";
      const parts = [base + ".part00", base + ".part01"];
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
      const resp = new Response(out, { headers: { "content-type": "application/octet-stream", "content-length": String(total), "cache-control": "public, max-age=86400, s-maxage=86400, immutable" } });
      try { await caches.default.put(request, resp.clone()); } catch {}
      return resp;
    }
    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers);
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Embedder-Policy", "require-corp");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    if (url.pathname === "/" || url.pathname.endsWith(".html") || url.pathname.endsWith("chrome-assets.json")) h.set("cache-control", "no-cache");
    else if (/\.(js|css|webp)$/.test(url.pathname)) h.set("cache-control", "public, max-age=86400");
    return new Response(res.body, { status: res.status, headers: h });
  }
};
