<p align="center"><img src="docs/logo.png" alt="OpenRCT2: BurnTheChat Edition. Shiro the dog rides a burning roller coaster car" width="620"></p>

<h3 align="center">You ask for a roller coaster. The AI doesn't describe one. It builds it.</h3>

<p align="center">An AI park advisor living inside <b>RollerCoaster Tycoon 2</b>. It never answers with a wall of text.<br>It answers with real game windows, working buttons and real coasters, all written in <a href="https://www.openui.com">OpenUI Lang</a>.</p>

<p align="center"><img src="docs/demo.gif" alt="Guests complain about litter, the advisor opens a window, three handymen are hired, then a coaster with two loops is built, tested and opened" width="880"></p>

<p align="center"><sub>The AI answers in this recording were written in advance.</sub></p>

Submission for [Burn The Chat](https://burnthechat.com), the OpenUI Buildathon.

## Where OpenUI comes in

Most AI assistants answer with text. Here the AI answers in **OpenUI Lang**, a small language for describing interfaces, and OpenUI's own parser and runtime run inside the game.

- **Ask about a problem**, and the AI describes a window. The game draws it with live numbers and buttons that work.
- **Ask for a roller coaster**, and the AI describes one in the same language, with `Lift`, `Drop` and `Loop` instead of `Text` and `Button`. The game builds it from real track.

The AI picks the parts for every answer. This project supplies the parts, and turns them into game windows and track.

## What you can do

You start with a failing park: litter everywhere, 50-odd unhappy guests and not one ride. The advisor bar sits at the bottom of the screen.

| | Button | What happens |
|:-:|---|---|
| <img src="docs/icon-problems.png" width="42" alt=""> | **Problems** | Finds the most urgent problem and opens a window with the numbers and a button that fixes it |
| <img src="docs/icon-inspect.png" width="42" alt=""> | **Inspect** | Click any ride, stall or guest to see how it is doing and what to change |
| <img src="docs/icon-design.png" width="42" alt=""> | **Design a ride** | Describe a coaster and watch it get built, tested and opened. Then ask for changes |
| <img src="docs/icon-ask.png" width="42" alt=""> | **Ask** | Ask anything about your park, or tell it what to do |

Your guests speak up too. When enough of them share a complaint, an alert pops up with a **Fix it** button.

<p align="center"><img src="docs/complaints.png" alt="Twelve pixel art icons, one for each kind of guest complaint" width="500"></p>

## Tell it what to do

Type an instruction into **Ask**, and the AI turns it into orders. The game carries them out one by one, while the answer is still arriving. *"Put a drink stall at the Copper Comet exit and make the lemonade £1.80"* becomes:

```
root = Orders("Drinks by the coaster", [stall, price])
stall = Order("Build a drink stall by the Copper Comet exit", "build_stall", {kind: "drink", near: "Copper Comet exit"})
price = Order("Set the Lemonade price to £1.80", "set_price", {ride: 4, price: 1.8})
```

| | What you can ask for |
|---|---|
| **Build** | Food, drink and souvenir stalls, toilets, first aid, and small rides such as a Merry-Go-Round, a Twist or a Circus |
| **Paths** | Join two places, find new ways round a crowd, widen a path, or remove one nobody needs |
| **Staff** | Hire or let go handymen, mechanics, security guards and entertainers |
| **Money** | Set prices, borrow, pay back the loan, change research spending, run adverts |
| **Looks** | Benches, bins, lamps, trees, flowers, fountains and statues, new ride colours and names |
| **Rides** | Open, close or demolish them, and change the number of trains and cars |

- **The game reports back, not the AI.** The window says what really happened, such as *"Built 2 new ways round the crowd: from the main path to Blue Loop Coaster, 35 steps instead of 44..."* If something failed, you get the reason.
- **You can change your mind.** Most orders come with an **Undo** button. Demolishing can't be undone, so the game asks you first.
- **Short of cash?** The window offers to borrow the money and try again.
- **Big goals work too.** Say *"I want more guests"*, and the AI picks a few orders that fit your park and your budget.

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
- The numbers are **live**. They refresh every few seconds, and the verdict can change with them, as it does here once the cleaners are hired.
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
        Plugin --> Track["Real track, stalls, paths, staff, money"]
    end
    Plugin <-->|local socket| Server["Node server<br>prompt, keys, spending limit"]
    Server <-->|OpenUI Lang, streamed| AI["AI model"]
    Library["shared/library.js<br>one component library"] -.-> Plugin
    Library -.-> Server
```

There is no browser and no web view. OpenUI's own runtime, [`@openuidev/lang-core`](https://www.npmjs.com/package/@openuidev/lang-core), runs inside the game's plugin engine:

| OpenUI piece | What it does here |
|---|---|
| `createLibrary`, `defineComponent` | One library describes the windows, the orders and the coaster blocks |
| `generateSystemPrompt` | Teaches the model that library, the tools and our rules |
| `createStreamingParser` | Draws a window while the answer is still being written |
| `createStore` | `$variables`, such as the number of handymen to hire |
| `createQueryManager` | Live queries, and mutations that act on the park |
| `mergeStatements` | Changing a coaster means sending only the lines that change |

**Windows:** `Panel` `Text` `Stat` `Meter` `BarList` `Stepper` `Button`<br>
**Instructions:** `Orders` `Order`<br>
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
```

Or choose **Code**, then **Download ZIP** on GitHub, and unpack it.

**2. Double-click `OpenUI Park.exe`** in the project folder

It starts the game and the AI server together, and stops both when you close the game. The first time, it also:

- asks for your AI key and checks that it works
- downloads the few packages the project needs
- asks where OpenRCT2 is, if it is not in its usual place

OpenRCT2 itself may ask for the folder of your RollerCoaster Tycoon 2 copy.

**3. Choose Load Game, then Failing park**

If you saved over that park, **Failing park (fresh start)** brings back the original.

Always start with `OpenUI Park.exe`. The normal OpenRCT2 program does not start the AI server, so it has no advisor.

<details>
<summary>Windows warns about the file, or you would rather not use it</summary>

The exe is not signed, so Windows may show "Windows protected your PC" when you downloaded the ZIP. Choose **More info**, then **Run anyway**. Its source is [`launcher/launcher.cs`](launcher/launcher.cs), and `npm run launcher` builds it again.

To start without it, run `npm install` once, create the `.env` file below, then use `npm run play:menu` for the main menu or `npm run play` to go straight into the failing park. If OpenRCT2 is not in `C:\Program Files\OpenRCT2`, set `OPENRCT2` to the full path of `openrct2.com` first.

</details>

**Your AI key** is saved in a file called `.env`, only on your PC. You can also edit it yourself:

```
THESYS_API_KEY=your-key

# Optional. When this is set, Claude answers first and the free models are the backup.
ANTHROPIC_API_KEY=your-key
CLAUDE_MODEL=claude-haiku-5-5
CLAUDE_DAILY_LIMIT=0.5
```

With only a Thesys key, the project uses free models. With an Anthropic key you pay for what you use, and the server stops calling Claude once it has spent `CLAUDE_DAILY_LIMIT` dollars that day.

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
| `launcher/` | The source of `OpenUI Park.exe` |
| `art/` | Models, prompts, sprites and the scripts that build them |
| `saves/` | The failing park |
| `spike/` | Early experiments, kept for reference |

## Good to know

- It builds one kind of coaster, the steel roller coaster. Ask for wood, water or tunnels and it will tell you it can't.
- It can't reshape the land, or build other rides that need track.
- Stalls and small rides have to be invented in your park first. Research can bring new ones.
- It remembers your coaster designs until you close the game.

## License

The code is under the [MIT License](LICENSE).

RollerCoaster Tycoon 2 and OpenRCT2 are not included. They belong to their own makers, and you need your own copy of the game. This is a fan project with no connection to either of them.
