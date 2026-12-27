<div align="center">

# Extra Firm

**You are a block of tofu. At the far end of the cutting board stands a chef.<br>Get to him in one piece and headbutt him.**

A 3D game that runs in the browser. Seven chefs, the last one a boss who fights to his own music.<br>Play alone, or online with a friend.

### [▶ Play it now](https://extra-firm.cognexon.workers.dev)

<img src="docs/boss-shrine.gif" width="100%" alt="The final boss spreads his flying knives in the dark while a shrine opens behind him. Then everything catches fire and glowing slashes race down the board towards the tofu.">

<sub>The final boss opens his shrine. The white block in front is you.</sub>

</div>

## The final boss: Julien, the Blade Prince

<!-- <img src="docs/boss-julien.gif" width="100%" alt="Julien up close. A ring of knives turns around his head and two glowing eyes watch from the dark behind him. Then the shrine goes up in flames, and he grins."> -->

He never touches a knife. They fly by themselves, and the fight is set to a piece of music written for it: every strike lands on the beat. Turn the sound on for him.

<table>
  <tr>
    <td width="50%"><img src="docs/boss-storm.gif" width="100%" alt="A wall of glowing blades comes down the board, and the tofu slips through the only gap."></td>
    <td width="50%"><img src="docs/boss-last-blow.gif" width="100%" alt="The tofu leaps off the board, headbutts Julien and lands on top of his head, looking pleased."></td>
  </tr>
  <tr>
    <td><b>The wall.</b> A whole row of knives, and only one gap.</td>
    <td><b>The last blow.</b> Two minutes in, if there is anything left of you.</td>
  </tr>
</table>

- **0:00** He waits for the music.
- **1:22** The lights go out, the kitchen behind him is gone, and the shrine opens.
- **1:30** Its eyes are open, everything burns, and the knives come from all sides.
- **2:07** The song ends on your headbutt.

## How it plays

<table>
  <tr>
    <td width="50%"><img src="docs/play-dodge.gif" width="100%" alt="The tofu dodges one slash, loses a slab to the next two and then faces a flying grid of blades."></td>
    <td width="50%"><img src="docs/play-kiln.gif" width="100%" alt="Kiln, a living stove, swings burning blades while the whole kitchen splits into pieces."></td>
  </tr>
  <tr>
    <td><b>Dodge.</b> What hits you cuts you. The piece falls off, and you go on with what is left.</td>
    <td><b>It gets worse.</b> Kiln's cuts keep burning, and then he takes the kitchen apart.</td>
  </tr>
  <tr>
    <td><img src="docs/play-served.gif" width="100%" alt="A grid of blades dices the tofu into cubes. A moment later it is a sushi platter in front of the head chef."></td>
    <td><img src="docs/play-chef.gif" width="100%" alt="Julien's side in first person. His hand points, and a full row of flying knives cuts a frightened block of tofu."></td>
  </tr>
  <tr>
    <td><b>Or get served.</b> Below 8% you are dinner. Every chef makes a different dish of you.</td>
    <td><b>Or be the chef.</b> Pick any of the seven and cut up a tofu that dodges. Here you are Julien.</td>
  </tr>
</table>

## The other six

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/chef-pip.jpg" width="100%" alt="Pip, a young cook with red hair, an orange apron and one small knife"><br><b>Pip</b>, the Trainee<br><sub>EASY</sub></td>
    <td width="33%" align="center"><img src="docs/chef-taro.jpg" width="100%" alt="Taro, a stern chef in white with a tall hat"><br><b>Taro</b>, the First Chef<br><sub>NORMAL</sub></td>
    <td width="33%" align="center"><img src="docs/chef-daichi.jpg" width="100%" alt="Daichi, in blue, with two crossed knives"><br><b>Daichi</b>, the Head Chef<br><sub>NORMAL</sub></td>
  </tr>
  <tr>
    <td valign="top">One small knife, one slow slash at a time. Now and then she fumbles it.</td>
    <td valign="top">Starts with one knife and draws a second. Later you never see him cut at all.</td>
    <td valign="top">Twin knives. Slashes come in pairs, then the dicing grid closes in.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/chef-ume.jpg" width="100%" alt="Ume, an old lady in a purple kimono, eyes closed, holding a thin blade"><br><b>Ume</b>, the Grandmother<br><sub>HARD</sub></td>
    <td align="center"><img src="docs/chef-bruno.jpg" width="100%" alt="Bruno, bald and bearded, in a leather apron with two cleavers"><br><b>Bruno</b>, the Butcher<br><sub>BRUTAL</sub></td>
    <td align="center"><img src="docs/chef-kiln.jpg" width="100%" alt="Kiln, a stove come to life, with glowing cracks and two red-hot blades"><br><b>Kiln</b>, the Living Stove<br><sub>NIGHTMARE</sub></td>
  </tr>
  <tr>
    <td valign="top">Eyes closed until she cuts. Her slashes fade before they land.</td>
    <td valign="top">Twin cleavers. He takes a whole slab where others take a slice.</td>
    <td valign="top">Red-hot blades leave burning cuts, and the kitchen splits apart around you.</td>
  </tr>
</table>

## Play with a friend

<img src="docs/online.jpg" width="100%" alt="The same moment of one match on two screens. You dodge on a computer, your friend cuts on a phone.">

One of you is the tofu, the other one the chef, each on your own phone or computer. Press **With a friend**, create a room and send the link, or read out its five letters. No account, nothing to install.

You can also play alone on either side, or two on one screen.

## Controls

| | Mouse | Keys | Touch |
|---|---|---|---|
| **Tofu** | Move left and right | <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> | Drag left and right |
| **Chef** | Drag across the tofu, right click for the big move | <kbd>←</kbd> <kbd>→</kbd> aim, <kbd>↑</kbd> <kbd>↓</kbd> tilt, <kbd>Space</kbd> cuts, <kbd>E</kbd> is the big move | Swipe across the tofu, tap the button for the big move |

<kbd>Esc</kbd> or <kbd>P</kbd> pauses.

## Under the hood

- **The cuts are real.** The block is cut along the exact line of the knife. What is left is your shape from then on, and the next knife has to hit that.
- **Every attack is fair.** When the computer plays the chef, it works out before every cut whether a person could still get out of the way, with everything that is already in the air.
- **Julien plays by the clock of his song.** His fight is written like a score, bar by bar, and runs on the time of the music, not on the time of the screen.
- **No engine, no build step.** Plain JavaScript modules and [three.js](https://threejs.org). The sounds are computed when the game starts. Only the title theme and Julien's song are audio files.

---

## For developers

- `game/` is the game itself: plain files, no build step. Change a file and it is changed.
- `server/worker.js` is the room server. It passes on what the two friends in a room say to each other, and makes the page behind an invitation link.
- `wrangler.jsonc` says how both are put on Cloudflare. The `name` in it is the first part of the address.
- `docs/` holds the pictures on this page. They are not part of the website.

### Going live

Every push to `main` is published by Cloudflare within a minute or two (Cloudflare dashboard, Workers & Pages, `extra-firm`, Deployments).

By hand, from your own computer (Node.js 20 or newer):

    npm install
    npx wrangler login
    npm run deploy

### Trying it on your own computer

    npm install
    npm run dev

Then open http://localhost:8787 in two windows side by side: create a room in one, open its link in the other. Keep both windows visible, because browsers stop a game in a tab that nobody can see.

### What it costs

Nothing on Cloudflare's free plan. The game files are free without limit. Two friends meet through the room server, but most matches then run straight from one computer to the other and hardly touch it. Where that is not possible, a match goes through the server and uses about 125 of the 100,000 requests that are free every day (20 messages count as one), so even then it is several hundred matches a day. When the allowance is used up, rooms stop working until midnight UTC (5:30 in the morning in India); nothing is charged. Playing alone and two on one screen go on working.

### How an online match works

- Two people meet in a room (`game/net-line.js`, `server/worker.js`). One is the tofu, the other one the chef.
- Their computers then try to reach each other directly (`game/net-direct.js`, WebRTC), because that is the shortest way. To find each other they ask Cloudflare's and Google's public STUN servers for their own addresses, and each computer learns the other one's IP address. If it does not work, everything goes through the room server.
- The match is worked out on the tofu's computer (`game/net.js`), so that dodging is as quick as when playing alone. Thirty times a second it tells the chef's computer where things stand.
- The chef's computer plays that back a moment later (`game/net-reel.js`) and sends the cuts. A cut flies at once on the chef's screen; when exactly it lands is confirmed on the way (`Echo` in `game/atk-duel.js`).
- If a connection breaks, both screens stand still until it is back, for up to a minute.

If you change the game's address, change it in the `og:` lines at the top of `game/index.html` as well: chat apps read the picture for a link from there.

## Credits

- [three.js](https://github.com/mrdoob/three.js) (MIT)
- Typefaces: Dela Gothic One and Zen Kaku Gothic New (SIL Open Font License)
- The chefs' bodies start from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh (CC0)
- The title theme and Julien's song are played with instrument recordings from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) and the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) (CC0)
