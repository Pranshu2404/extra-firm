# Extra Firm

A 3D browser game about a block of tofu and seven chefs, with rooms for two friends.

Live: https://extra-firm.cognexon.workers.dev

- `game/` is the game itself: plain files, no build step. Change a file and it is changed.
- `server/worker.js` is the room server. It passes on what the two friends in a room say to each other, and makes the page behind an invitation link.
- `wrangler.jsonc` says how both are put on Cloudflare. The `name` in it is the first part of the address.

## Going live

Every push to `main` is published by Cloudflare within a minute or two (Cloudflare dashboard, Workers & Pages, `extra-firm`, Deployments).

By hand, from your own computer (Node.js 20 or newer):

    npm install
    npx wrangler login
    npm run deploy

## Trying it on your own computer

    npm install
    npm run dev

Then open http://localhost:8787 in two windows side by side: create a room in one, open its link in the other. Keep both windows visible, because browsers stop a game in a tab that nobody can see.

## What it costs

Nothing on Cloudflare's free plan. The game files are free without limit. Two friends meet through the room server, but most matches then run straight from one computer to the other and hardly touch it. Where that is not possible, a match goes through the server and uses about 125 of the 100,000 requests that are free every day (20 messages count as one), so even then it is several hundred matches a day. When the allowance is used up, rooms stop working until midnight UTC (5:30 in the morning in India); nothing is charged. Playing alone and two on one screen go on working.

## How an online match works

- Two people meet in a room (`game/net-line.js`, `server/worker.js`). One is the tofu, the other one the chef.
- Their computers then try to reach each other directly (`game/net-direct.js`, WebRTC), because that is the shortest way. To find each other they ask Cloudflare's and Google's public STUN servers for their own addresses, and each computer learns the other one's IP address. If it does not work, everything goes through the room server.
- The match is worked out on the tofu's computer (`game/net.js`), so that dodging is as quick as when playing alone. Thirty times a second it tells the chef's computer where things stand.
- The chef's computer plays that back a moment later (`game/net-reel.js`) and sends the cuts. A cut flies at once on the chef's screen; when exactly it lands is confirmed on the way (`Echo` in `game/atk-duel.js`).
- If a connection breaks, both screens stand still until it is back, for up to a minute.

If you change the game's address, change it in the `og:` lines at the top of `game/index.html` as well: chat apps read the picture for a link from there.
