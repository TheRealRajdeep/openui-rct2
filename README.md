<p align="center"><img src="docs/logo.png" alt="OpenRCT2: BurnTheChat Edition. Shiro the dog rides a burning roller coaster car" width="620"></p>

<h3 align="center">You ask for a roller coaster. The AI doesn't describe one. It builds it.</h3>

<p align="center">An AI park advisor living inside <b>RollerCoaster Tycoon 2</b>. It never answers with a wall of text.<br>It answers with real game windows, working buttons and real coasters, all written in <a href="https://www.openui.com">OpenUI Lang</a>.</p>

<p align="center"><img src="docs/demo.gif" alt="Guests complain about litter, the advisor opens a window, three handymen are hired, then a coaster with two loops is built, tested and opened" width="880"></p>

<p align="center"><sub>Everything on screen happens in the real game. For this recording the AI's answers were replayed from a script.</sub></p>

Our entry for [Burn The Chat](https://burnthechat.com), the OpenUI Buildathon.

## What you can do

You start with a failing park: litter everywhere, 50-odd unhappy guests and not one ride. The advisor bar sits at the bottom of the screen.

| | Button | What happens |
|:-:|---|---|
| <img src="docs/icon-problems.png" width="42" alt=""> | **Problems** | Finds the most urgent problem and opens a window with the numbers and a button that fixes it |
| <img src="docs/icon-inspect.png" width="42" alt=""> | **Inspect** | Click any ride, stall or guest to see how it is doing and what to change |
| <img src="docs/icon-design.png" width="42" alt=""> | **Design a ride** | Describe a coaster and watch it get built, tested and opened. Then ask for changes |
| <img src="docs/icon-ask.png" width="42" alt=""> | **Ask** | Anything else about your park |

Your guests speak up too. When enough of them share a complaint, an alert pops up with a **Fix it** button.

<p align="center"><img src="docs/complaints.png" alt="Twelve pixel art icons, one for each kind of guest complaint" width="500"></p>

## The AI writes the interface

Ask what is wrong, and the model writes something like this:

```
root = Panel("Cleaning up", [verdict, worst, litter, crew, hire, next])
park = Query("get_park", {}, {litter: 0, handymen: 0}, 5)
complaints = Query("get_complaints", {}, {rows: []}, 5)
$crew = 3
hireCrew = Mutation("hire_staff", {kind: "handyman", count: $crew})
verdict = Text(park.handymen == 0 ? "Litter is driving people away. Nobody is sweeping." : "Cleaners are on it. The litter should start to fall.", park.handymen == 0 ? "bad" : "good")
worst = BarList(complaints.rows.label, complaints.rows.guests, "bad")
litter = Stat("Litter on paths", park.litter, "warn")
crew = Stepper("Handymen to hire", $crew, 1, 10)
hire = Button("Hire them", Action([@Run(hireCrew), @Run(park), @Run(complaints)]))
next = Button("What else is wrong?", @ToAssistant("What else is wrong with the park?"))
```

and the game shows this, as a native window:

<p align="center"><img src="docs/panel.png" alt="A game window titled Cleaning up, with complaint bars, the amount of litter, a stepper and a Hire them button" width="448"></p>

- It starts drawing **while the answer is still arriving**.
- The numbers are **live**. They refresh every few seconds, and the verdict changes once the cleaners are hired.
- The buttons **do things**. They go through the game's own rules, so they cost real park money.

## The AI writes the coaster

Ask for *"a rollercoaster with 2 loops"*, and the model writes blocks, not prose. For example:

```
root = Coaster("Double Trouble", [station, lift, drop, loopOne, loopTwo, home], "An 18 metre drop straight into your two loops.", "red", "black")
station = Station(6)
lift = Lift(18)
drop = Drop(18, "steep")
loopOne = Loop("left")
loopTwo = Loop("left")
home = ReturnToStation()
```

<p align="center"><img src="docs/testing.png" alt="The finished red coaster with two loops during its test run" width="880"></p>

The plugin turns those six blocks into 76 pieces of track:

1. **Plan.** It looks for a place in the park where the whole design fits, bends the track around the land, and works out whether a train would make it round.
2. **Price.** It asks the game what every piece would cost. Nothing is built until the park can pay. If it is too expensive, you choose: borrow the money or build a cheaper version.
3. **Build.** Paths, queue and track go down piece by piece, with the camera following.
4. **Test.** An empty train runs first. If it gets stuck, or the ride is too intense for guests, the AI gets the exact reason and fixes its own design.
5. **Open.** You get a window with the ratings, the cost, and anything that differs from what you asked for.

If a change doesn't work out, the last working version comes back. A new ride that never worked is taken down again, and the game refunds nearly all of it.

## How it works

```mermaid
flowchart LR
    Player([Player]) -->|clicks or types| Plugin
    subgraph Game["OpenRCT2"]
        Plugin["Plugin<br>OpenUI parser and runtime"] --> Windows["Game windows"]
        Plugin --> Track["Real track, staff, prices"]
    end
    Plugin <-->|local socket| Server["Node server<br>prompt, keys, spending limit"]
    Server <-->|OpenUI Lang, streamed| AI["AI model"]
    Library["shared/library.js<br>one component library"] -.-> Plugin
    Library -.-> Server
```

There is no browser and no web view. OpenUI's own runtime, [`@openuidev/lang-core`](https://www.npmjs.com/package/@openuidev/lang-core), runs inside the game's plugin engine:

| OpenUI piece | What it does here |
|---|---|
| `createLibrary`, `defineComponent` | One library describes both the windows and the coaster blocks |
| `generateSystemPrompt` | Teaches the model that library, the tools and our rules |
| `createStreamingParser` | Draws a window while the answer is still being written |
| `createStore` | `$variables`, such as the number of handymen to hire |
| `createQueryManager` | Live queries, and mutations that act on the park |
| `mergeStatements` | Changing a coaster means sending only the lines that change |

**Windows:** `Panel` `Text` `Stat` `Meter` `BarList` `Stepper` `Button`<br>
**Coasters:** `Coaster` `Station` `Lift` `Drop` `Hill` `Loop` `Helix` `Turn` `ReturnToStation`

## Meet Shiro

<p align="center"><img src="docs/shiro-faces.png" alt="Six faces of Shiro: happy, blinking, looking right, looking left, excited and worried" width="520"></p>

Shiro, the OpenUI mascot, runs the advisor desk: looking around while the AI thinks, cheering when something works, and worrying when guests complain.

| <img src="docs/shiro-building.png" width="126" alt="Shiro in a hard hat, hammering track"> | <img src="docs/shiro-open.png" width="126" alt="Shiro jumping with confetti"> | <img src="docs/shiro-oops.png" width="126" alt="Shiro scratching their head next to broken track"> | <img src="docs/shiro-asleep.png" width="126" alt="Shiro asleep in a coaster car"> |
|:-:|:-:|:-:|:-:|
| Building your ride | It's open! | That didn't work | The AI server is off |

## Run it yourself

**You need**

- Windows
- [OpenRCT2](https://openrct2.io) (made and tested with v0.5.8) and your own copy of RollerCoaster Tycoon 2
- [Node.js](https://nodejs.org) 22 or newer
- An AI key: [Thesys](https://www.thesys.dev), [Anthropic](https://platform.claude.com), or both

**1. Get the code**

```
git clone https://github.com/TheRealRajdeep/openui-rct2.git
cd openui-rct2
npm install
```

**2. Add your key** in a new file called `.env`. One key is enough.

```
THESYS_API_KEY=your-key

# Optional. When this is set, Claude answers first and the free models are the backup.
ANTHROPIC_API_KEY=your-key
CLAUDE_MODEL=claude-haiku-5-5
CLAUDE_DAILY_LIMIT=0.5
```

With only a Thesys key, the project uses free models. With an Anthropic key you pay for what you use, and the server stops calling Claude once it has spent `CLAUDE_DAILY_LIMIT` dollars that day.

**3. Play**

```
npm run play
```

This opens the failing park. To start at the title screen instead, use `npm run play:menu`, then Load Game, then "Failing park". You can also double-click `play.cmd` or `play-menu.cmd`.

If OpenRCT2 is not in `C:\Program Files\OpenRCT2`, set `OPENRCT2` to the full path of `openrct2.com` first.

Your installed game is not changed. Settings, saves and the custom title screen live in the project's own `.dev` folder.

<p align="center"><img src="docs/title-screen.png" alt="The OpenRCT2 title screen with the BurnTheChat Edition logo" width="720"></p>

## The art

Everything uses the game's own 256 colours, and none of it needs a modified game.

<p align="center"><img src="docs/objects.png" alt="Ask the Park Kiosk, Token Donuts, Cache Flush Toilets and the BurnTheChat Billboard" width="654"></p>

- **Park objects:** the Ask the Park Kiosk, Token Donuts, Cache Flush Toilets and the BurnTheChat Billboard are small 3D models written in Python and rendered from all four sides.
- **Logo, Shiro and icons:** drawn with Gemini from the prompts in [`art/gemini`](art/gemini), then cut out and matched to the game's colours by [`art/shiro.py`](art/shiro.py).

The finished art is in the repo, so you only need this to change it: `pip install pillow numpy scipy`, then `npm run art`.

## Where things are

| Folder | What is in it |
|---|---|
| `shared/` | The component library, and the tools the AI may use |
| `server/` | The local server: prompt, AI models, spending limit |
| `plugin/src/` | The game plugin: windows, advisor bar, coaster planner and builder |
| `art/` | Models, prompts, sprites and the scripts that build them |
| `saves/` | The failing park |
| `spike/` | Early experiments, kept for reference |

You can try the game without using any AI: put written answers in a JSON list and start the server with `FAKE=answers.json`. That is how the recording above was made.

## Good to know

- It builds one kind of coaster, the steel roller coaster. Ask for wood, water or tunnels and it will tell you it can't.
- The AI can hire handymen and mechanics, build toilets, set prices, open or close rides, and borrow money. It can't reshape the land or build other rides yet.
- It remembers your coaster designs until you close the game.

## Thanks

- [OpenUI](https://www.openui.com) by Thesys, for the language, the runtime and Shiro
- The [OpenRCT2](https://github.com/OpenRCT2/OpenRCT2) team, for keeping the game alive and giving it plugins
- [Harpaljadeja's OpenRCT2 fork](https://github.com/therealharpaljadeja/OpenRCT2), for showing how custom park objects are made
- Chris Sawyer, for RollerCoaster Tycoon

This is a fan project. It is not affiliated with or endorsed by Atari, OpenRCT2 or Thesys.
