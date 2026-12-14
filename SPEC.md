# OpenUI Park: spec

Last updated: 2026-12-14. Status: **draft, requirements interview in progress.**

Sections 2 to 4 describe the code as it is today. Section 5 holds requirements, and only gets filled in from confirmed answers.

| Mark | Meaning |
|---|---|
| ✅ Built | In the running code path |
| 🟡 Half built | Code exists, but the game does not use it yet |
| ❌ Broken | Built, but known not to work properly |
| ⬜ To build | Agreed, not started |
| ❓ Open | Not decided |

Basis for the marks: reading the source, the saved play and test logs, the screenshots, and running the offline planner checks. The game itself was not launched for this review.

## 1. What it is

An AI park advisor inside RollerCoaster Tycoon 2 (OpenRCT2). The player clicks or types. The AI answers in OpenUI Lang, and a plugin turns that answer into a real game window with live numbers and working buttons, or into a real coaster built piece by piece.

```
OpenRCT2 plugin (plugin/src)  <-- local socket, port 11811 -->  Node server (server/)  -->  AI model
  draws windows, builds track                                     prompt, keys, spending limit
                  both share one component library (shared/library.js)
```

## 2. Built

### Starting the game
- ✅ `play.cmd` builds the plugin, starts the AI server and opens the failing park. The server stops when the game closes.
- ✅ `play-menu.cmd` opens the title screen instead, with "Failing park" in Load Game.
- ✅ Uses its own data folder (`.dev/`). The installed game is not changed.
- ✅ Custom logo on the title screen. Falls back to the normal logo if anything goes wrong.

### Park advisor bar
- ✅ Four buttons: Problems, Inspect (click a ride, stall or guest), Design a ride, Ask.
- ✅ Status line, and Shiro the dog as the face of the advisor (happy, blinking, thinking, excited, worried).
- ✅ "Your guests" alert when enough guests share a complaint, with Fix it and Not now. It then stays quiet for 2 to 4 minutes.

### AI-written windows
- ✅ Components: Panel, Text, Stat, Meter, BarList, Stepper, Button.
- ✅ Windows draw while the answer is still arriving, and numbers stay live.
- ✅ Buttons show working, done or failed, and lock for 5 seconds so nothing is bought twice by accident.
- ✅ Buttons can ask a follow-up question.
- ✅ Controls the AI forgot to list are put back in the window.
- ✅ The AI can read: park, complaints, rides, one ride, one guest.
- ✅ The AI can do: hire handymen or mechanics, build toilets, set a price, open or close a ride.

### Coasters
- ✅ One ride type (steel roller coaster). Blocks: Station, Lift, Drop, Loop, Turn, ReturnToStation.
- ✅ Picks a site, builds paths, queue, entrance and exit, then lays track while the AI is still writing.
- ✅ Test-runs at 4x speed, reads the ratings, then opens the ride at £30.
- ✅ Can change the last coaster, keeping the track that did not change.
- ✅ Retries after a failed build, a crash, a stuck train or intensity above 9. Puts the last working version back if it runs out of tries.
- ✅ Progress card with Shiro at work.
- Seen working in test logs: Red Comet, Pewter Puffin, Volcano Eruptor, Volcano Coaster, Magma Surge, Magma Fury. Excitement 4.7 to 5.3.

### AI server
- ✅ Claude first, free models as backup. Several requests are queued, not run at once.
- ✅ Daily Claude spending limit and a running total. Cost so far: about $0.04 in total.
- ✅ Plain-language errors for no internet, bad key, out of credits and limits reached.

### Art
- ✅ Custom objects: Ask kiosk, Token Donuts, Cache Flush toilets, burning billboard, park sign. The billboard is placed automatically.
- ✅ Shiro faces and poses, complaint icons, button icons and window header.

### Testing
- ✅ `dev.sh` runs a scripted game session, hidden or in a window. Written fake answers can be replayed for free.
- ✅ The track planner can be checked outside the game.

## 3. Half built

A coaster rewrite from 14 December stops at the point where the rest of the code should start using it.

| Piece | State |
|---|---|
| 🟡 Planner that predicts whether the train gets round, and bends the track to fit the land | Used by the game now, but not yet proven in a full play session |
| 🟡 Hill and Helix blocks | The planner can lay them. The AI does not know they exist |
| 🟡 Stripping AI chatter before reading a design (`shared/tidy.js`) | Written, never called. Fixes the bug in section 4 |
| 🟡 Trying up to 5 sites before touching the park | Written, never called |
| 🟡 Exact price quote before building | Written, never called |
| 🟡 "Too expensive" window: borrow the money, or build a cheaper version | Window text written. The two actions behind its buttons do not exist |
| 🟡 "Could not build" and "Now open" windows that explain what changed and why | Written, never called |
| 🟡 Demolishing a failed coaster and getting the money back | Written, never called |
| 🟡 Coaster colours | Written, never called |

## 4. Known problems

1. ❌ **Coaster fixes are silently ignored.** In the 14 December playtest, the player asked for "a rollercoaster with 2 loops". An apostrophe in the AI's chatter made the parser drop 19 of its 20 replies. The same broken coaster was rebuilt, the train got stuck 15 times over about 8 minutes, and the park went from £1,988 to below zero without an open ride.
2. ❌ **The "can the park afford it" check is switched off.** The rewrite made the check return a price instead of stopping the build, and the caller ignores that price. The next launch will include this.
3. ❌ **A new design with the same name counts as an edit.** When the player said "discard and make a new one", the AI reused the name, so the old coaster was changed instead.
4. ❌ **Only the last coaster can be changed,** and it is forgotten when the game restarts.
5. No version control and no README. There is no undo for the half-finished rewrite.

## 5. Requirements

### Hackathon rules (from burnthechat.com, read 2026-12-14)

- **Event:** Burn The Chat, the OpenUI Buildathon. AI that answers with an interface instead of text.
- **Deadline:** 20 December, 11:59 PM Pacific, which is **21 December, 1:29 PM India time**. Late entries are refused.
- **Voting closes:** 21 December, 11:59 PM Pacific. Winners are announced 22 December.
- **To submit:** name, one-line description, track, repo or package link, a demo video of about a minute (YouTube or Loom), and a public X or LinkedIn post that tags OpenUI and links to the build.
- **OpenUI must do real work in the build.** It does here: the AI answers in OpenUI Lang, and OpenUI's own parser and runtime run inside the game.
- Any AI model is allowed. Projects started earlier are allowed.
- One track per build. Each track has three criteria, scored 1 to 5 with equal weight:

| Track | Judged on |
|---|---|
| Renderer | Spec coverage, streaming quality, code quality |
| Application | Usefulness, interface fit, polish |
| Wildcard | Originality, real demo, audience reaction |

- "Hottest Build" goes to the most upvoted entry and can be won on top of a track prize.

### The main moment

- ⬜ The player types "a rollercoaster with 2 loops". The track builds live, gets tested and opens, **with both loops**, every time, in the failing park.
- Everything else comes second to this.
- It is affordable: in a lab run, an 18 m coaster with 2 loops cost £6,012 and scored 5.4 excitement and 5.7 intensity. The failing park starts with about £7,600, which leaves roughly £1,600 for everything else.
- ⬜ Planning must be fast. That same lab run spent 12.6 seconds planning inside the game, which is too long for a one-minute video.

### What the rules add to the work

- ⬜ Put the project in git and publish a repo. The starting park is in `saves/`, which `.gitignore` leaves out, so a fresh copy would not start.
- ⬜ README with setup steps.
- ⬜ Demo video of about a minute.
- ⬜ Public post.

## 6. Decisions

| # | Question | Decision |
|---|---|---|
| 1 | What is this project for, and who has to be impressed or helped by it? | Entry for the Burn The Chat hackathon |
| 2 | Which track do we enter? | Wildcard: judged on originality, real demo and audience reaction |
| 3 | What is the one moment the demo video is built around? | The coaster. The wish typed on screen is "a rollercoaster with 2 loops" |
| 4 | When do we submit? | ❓ Open |

## 7. Still to settle

In this order, because each one limits the next:

1. Submission date and time available
2. Coasters: which shapes and edits, and what happens when a wish is impossible
3. How much the AI may do without asking, especially spending money
4. Advisor: which problems it must be able to fix
5. Should other people be able to run it, and whose AI key do they use
6. Shiro and the BurnTheChat theme: how much personality
7. Quality bar: speed, failure rate, what must be tested
8. The post, and how to get votes
9. What is deliberately left out
