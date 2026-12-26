// The room server for "Extra Firm". The game itself is a set of plain files (../game) that Cloudflare hands out by itself; this program is only
// asked for two addresses:
//   /room/ABCDE   the line between two friends (a WebSocket)
//   /r/ABCDE      the invitation, a tiny page that opens the game in that room and gives chat apps a title and a picture to show
import {DurableObject} from 'cloudflare:workers';

const SEATS = 2;            // a room is for two
const SILENT = 90_000;      // ms without a sign of life after which a seat may be given to somebody else
const BIGGEST = 16_384;     // characters in one message; the longest the game sends is about 2,000
const PER_SECOND = 90;      // messages a second one player may send for long; the game sends about 30

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const [, kind, name] = url.pathname.match(/^\/(room|r)\/([A-Za-z0-9]{4,8})\/?$/) || [];
    if (!kind) return new Response('There is nothing here.', {status: 404});
    const code = name.toUpperCase();
    if (kind === 'r') return invitation(url, code);
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('This address is for the game itself.', {status: 426});
    // only the game's own page may open a line, so that nobody else can use up your free allowance from another site
    const from = request.headers.get('Origin');
    if (from && URL.parse(from)?.host !== url.host) return new Response('Not from here.', {status: 403});
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  }
};

/**
 * One of these per room. It knows nothing about the game: what one friend sends goes to the other. While nobody says anything it sleeps, which costs
 * nothing, so everything it has to remember is written on the lines themselves (serializeAttachment).
 * To the players it says: #in <how many others are here>, #came, #left, and #full to a third person. It ends a line with 4001 (you came in again
 * elsewhere), 4002 (not heard of for too long) or 4008 (too many messages).
 */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rate = new Map();
    // the sign of life is answered without waking the room up
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('?', '!'));
  }

  async fetch(request) {
    const me = (new URL(request.url).searchParams.get('me') || '').slice(0, 40), now = Date.now();
    const [theirs, mine] = Object.values(new WebSocketPair());
    let others = [];
    for (const line of this.ctx.getWebSockets()) {
      const w = line.deserializeAttachment() || {};
      if (w.out) continue;
      if (w.me === me) this.end(line, 4001, 'You opened this room again somewhere else');
      else others.push({line, heard: Math.max(w.at || 0, this.ctx.getWebSocketAutoResponseTimestamp(line)?.getTime() || 0)});
    }
    // only when somebody needs the seat: whoever has not been heard of for a long time has probably gone without a word
    if (others.length >= SEATS) others = others.filter(o => now - o.heard < SILENT || this.end(o.line, 4002, 'Not heard of for too long'));
    const full = others.length >= SEATS || !me;
    this.ctx.acceptWebSocket(mine);
    mine.serializeAttachment({me, at: now, out: full});
    if (full) mine.send('#full'); // whoever hears this hangs up
    else { mine.send('#in ' + others.length); this.tell(mine, '#came'); }
    return new Response(null, {status: 101, webSocket: theirs});
  }

  webSocketMessage(line, text) {
    const w = line.deserializeAttachment() || {};
    if (w.out || typeof text !== 'string' || text[0] === '#' || text === '?') return;
    if (text.length > BIGGEST || this.tooMany(line)) { this.end(line, 4008, 'Too many messages'); this.tell(line, '#left'); return; }
    this.tell(line, text);
  }

  webSocketClose(line, code) {
    const w = line.deserializeAttachment() || {};
    this.rate.delete(line);
    try { line.close(code === 1005 || code === 1006 ? 1000 : code); } catch {}
    if (!w.out) { this.out(line, w); this.tell(line, '#left'); }
  }
  webSocketError(line) { this.webSocketClose(line, 1011); }

  /** to everybody in the room except the one it came from */
  tell(from, text) {
    for (const line of this.ctx.getWebSockets()) {
      if (line === from || line.deserializeAttachment()?.out) continue;
      try { line.send(text); } catch {}
    }
  }
  /** this line no longer counts, whatever still arrives on it */
  out(line, w = line.deserializeAttachment() || {}) { try { line.serializeAttachment({...w, out: true}); } catch {} }
  end(line, code, why) { this.out(line); try { line.close(code, why); } catch {} }

  tooMany(line) {
    const now = Date.now(), r = this.rate.get(line) || {n: 0, t: now};
    r.n = Math.max(0, r.n - (now - r.t) * PER_SECOND / 1000) + 1;
    r.t = now;
    this.rate.set(line, r);
    return r.n > PER_SECOND * 4;
  }
}

function invitation(url, code) {
  const go = '/?room=' + code, here = url.origin;
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Extra Firm: room ${code}</title>
<meta name="description" content="One of you is a block of tofu, the other one is the chef. It opens in the browser, nothing to install.">
<meta property="og:type" content="website"><meta property="og:site_name" content="Extra Firm"><meta property="og:url" content="${here}/r/${code}">
<meta property="og:title" content="Play Extra Firm with me (room ${code})">
<meta property="og:description" content="One of us is a block of tofu, the other one is the chef. It opens in the browser, nothing to install.">
<meta property="og:image" content="${here}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${go}"><style>html{background:#0b0806;color:#f6efe2;font:18px/1.5 system-ui,sans-serif}body{margin:20vh 24px;text-align:center}a{color:#ff8674}</style></head>
<body><p>Opening the kitchen. <a href="${go}">Go in</a></p><script>location.replace(${JSON.stringify(go)})</script></body></html>`,
    {headers: {'content-type': 'text/html;charset=utf-8', 'cache-control': 'public, max-age=300'}});
}
