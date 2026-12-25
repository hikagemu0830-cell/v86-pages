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
      const base = url.pathname.endsWith("/gecko.wasm.zst") ? "gecko.wasm.zst" : "chrome-assets.tar.zst";
      const parts = [base + ".part00", base + ".part01"];
      const resps = await Promise.all(parts.map(p => env.ASSETS.fetch(new URL("/" + p, url))));
      for (let i = 0; i < resps.length; i++) if (!resps[i].ok) return new Response("part missing: " + parts[i], { status: 500 });
      const total = resps.reduce((a, r) => a + Number(r.headers.get("content-length") || 0), 0);
      let idx = 0, reader = null;
      const stream = new ReadableStream({
        async pull(controller) {
          while (idx < resps.length) {
            if (!reader) reader = resps[idx].body.getReader();
            const { done, value } = await reader.read();
            if (done) { idx++; reader = null; continue; }
            controller.enqueue(value);
            return;
          }
          controller.close();
        }
      });
      const headers = { "content-type": "application/octet-stream", "cache-control": "public, max-age=86400, immutable" };
      if (total > 0) headers["content-length"] = String(total);
      return new Response(stream, { headers });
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
