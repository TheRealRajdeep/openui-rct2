# OpenUI Park: spec

Last updated: 2026-12-14. Status: **agreed, apart from the points in section 7.**

Sections 2 to 4 describe the code as it is today. Section 5 holds requirements, and only gets filled in from confirmed answers.

| Mark | Meaning |
|---|---|
| ✅ Built | In the running code path |
| 🟡 Unproven | Connected to the game, but not yet tried in a real play session |
| ❌ Broken | Built, but known not to work properly |
| ⬜ To build | Agreed, not started |
| ❓ Open | Not decided |

Basis for the marks: reading the source, the saved play and test logs, the screenshots, and running the offline planner checks. The game itself was not launched for this review. Other sessions were changing the code during the review; this matches the test logs up to 14 December, 20:35. Section 3 lists newer work that has not been reviewed.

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
- ✅ Picks a site, builds paths, queue, entrance and exit, then lays the track with the camera following.
- ✅ Test-runs at 4x speed, reads the ratings, then opens the ride at £3.
- ✅ Can change the current coaster, keeping the track that did not change.
- ✅ Puts the last working version back if a change fails.
- ✅ Progress card with Shiro at work.
- Seen opening in test logs, before the rewrite: Red Comet, Pewter Puffin, Volcano Eruptor, Volcano Coaster, Magma Surge, Magma Fury. Excitement 4.7 to 5.3.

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

## 3. Unproven: the coaster rewrite of 14 December

All of this is now connected. The track planner and price quote were tested inside the game, with ready-made designs from 1 to 10 loops. Scripted sessions with the real AI have since gone the whole way: "a rollercoaster with 2 loops" was open 13 seconds after it was sent, at the first try, with 5.4 excitement and 5.9 intensity, for £6,580 (19:17, no visible window). 

**Real play session, 14 December, about 20:00, with the real AI, 17 minutes of questions:**
- ✅ The litter scene worked: alert, "Fix it", window, cleaners hired.
- ✅ The coaster worked at the first try. The wish was "red rails and should have 2 loops, better if we could make it go through the water". It opened 24 seconds later, in red, with both loops, and the AI said plainly that it could not do the water.
- ✅ The park rating went from 407 to 800.
- ✅ All 32 AI answers arrived, most of them in 2 to 3 seconds.

The pieces marked 🟡 below that this session did not use still need a real run.

| Piece | What it does |
|---|---|
| ✅ Plan first, then build | The whole design is checked before any money is spent. While the AI writes, the player sees "Sketching: 18 m lift, loop 1..." instead of track appearing |
| ✅ Train prediction | Works out whether the train gets round, and bends the track to fit the land |
| 🟡 Site search | Tries up to 5 places in the park |
| 🟡 Exact price quote | Within a few pounds of the real cost in most lab runs, £111 off in the worst one |
| ✅ Hill block and coaster colours | The AI uses them |
| 🟡 Helix block | The AI knows it. Not seen in a real session |
| ✅ Stricter rule on wishes | The AI must include everything the player named, and say plainly what it could not do |
| 🟡 "Too expensive" window | Borrow the money, or build the cheaper version |
| 🟡 "Could not build" and "Now open" windows | Explain what happened, what changed and why |
| 🟡 Taking down a failed coaster | Refunds nearly everything |
| ✅ Borrowing money | Also offered as a fix when the park is short of cash |

### Being added by another session, not reviewed here

Seen in uncommitted files on 14 December, about 20:40 (`plugin/src/orders.js`, `works.js`, `places.js`):

- 🟡 **Orders:** the player gives an instruction and the game carries it out at once, with a window that reports what really happened. Wide goals such as "I want more guests" become 2 to 6 orders.
- 🟡 Tools for stalls, finances, paying back the loan, staff, marketing, scenery, research and other rides.
- ❓ This overlaps with the stalls and money helper in section 5, and goes past what section 5 leaves out: other rides, entertainers and advertising. Not yet decided whether it stays for the hackathon.

## 4. Known problems

1. 🟡 **Fixed, but changing an existing coaster still needs a real run: coaster changes were silently ignored.** In the 14 December playtest, the player asked for "a rollercoaster with 2 loops". An apostrophe in the AI's chatter made the parser drop 19 of its 20 replies. The same broken coaster was rebuilt, the train got stuck 15 times over about 8 minutes, and the park went from £1,988 to below zero without an open ride.
2. ✅ **Slow planning is fixed.** It took 12.6 seconds for 2 loops in an earlier lab run. In the real session, the AI's answer and the planning together took 2.3 seconds.
3. ❌ **The second wish is usually too expensive.** Two loops leave about £1,000, so "make it scarier and paint it purple" ended in the "Too expensive" window.
4. ❌ **Only the current coaster's design is sent to the AI,** and all of them are forgotten when the game restarts.
5. ❌ **The AI suggests things it cannot do.** In the real session it said "Add a drink stall first". When the player agreed, it answered "I can't place a stall from here".
6. ❌ **Some buttons only ask another question.** "Lower the price to £2.50" did not lower the price. It opened a second window with another button to press.
7. ❌ **The coaster uses almost all the money.** It cost £7,407 of £7,492, and the player had to borrow soon after.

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

### Schedule

- ⬜ **Target, Tue 15 Dec:** build finished, video recorded, README done.
- ⬜ **Target, Wed 16 Dec:** repo public, entry submitted, post live, then promotion.
- The target can slip if the demo does not look appealing yet. The hard limit is 21 December, 1:29 PM India time.
- Voting stays open until 22 December, 1:29 PM India time, so promotion can continue after the 16th.

### The main moment

- ⬜ The player types "a rollercoaster with 2 loops". The track builds live, gets tested and opens, **with both loops**, every time, in the failing park.
- Everything else comes second to this.
- It is affordable: in a lab run, an 18 m coaster with 2 loops cost £6,012 and scored 5.4 excitement and 5.7 intensity. The failing park starts with about £7,600, which leaves roughly £1,600 for everything else.
- ⬜ The wait between sending the wish and the first track stays at 4 seconds or less.

### How it has to look

- ✅ Decided: the windows stay open while the coaster is built, so it is always clear that the AI made them. The coaster being partly covered is accepted.
- ❌ Every open window must match what is happening. In a screenshot of 14 December, 19:27, after the player borrows money, the old window stays as it was: Shiro says "All done!" above the text "I have not built this yet", while the ride is already standing.

### Ready to record

Order of work:

1. ⬜ Fix the windows that contradict themselves and the buttons that do not act
2. ⬜ Add stalls, then the money helper
3. ⬜ Stop adding features
4. ⬜ 5 clean runs in a row, by hand, with the real AI and a fresh park. One failure restarts the count
5. ⬜ Record the final video

Suggested, not confirmed: one rough take before step 1, as insurance in case a new feature breaks something.

A run is clean when:

- The litter window appears, the cleaners are hired and the numbers change.
- The coaster opens with both loops within 30 seconds of the wish.
- Every window matches what is really happening in the park.
- Nothing freezes, and the host never has to explain away a mistake.

### The video

- ⬜ Real AI answers, typed and played live by the host. No replayed answers.
- ⬜ The host is heard, not seen. The game fills the whole screen, so no window has to move.
- ⬜ Zoom in on the important window in the edit, because the game's text is small on a phone.
- ⬜ If a building part is sped up in the edit, the video says so.
- ⬜ Replace the README recording, which used replayed answers, with one from the real AI.

### Stalls, and only promising what works

- ⬜ The AI can build a food or drink stall beside a busy path, for a price the player sees first. This includes our own Token Donuts and Ask the Park Kiosk.
- ⬜ The AI never suggests something it has no tool for.
- ⬜ A button does what its label says. "Lower the price to £2.50" lowers the price in one click.
- Left out: merry-go-rounds and other small rides, entertainers.

### Money helper

Starts only once the litter scene and the two-loop coaster work every time.

- ⬜ The AI can read the park's monthly income and costs. The game's plugin API offers this (`park.getMonthlyExpenditure`).
- ⬜ The AI can see what each ride earns now, not only its total since it was built (`incomePerHour`, `profit`).
- ⬜ The player can pay back part of the loan. The same game action that borrows can also lower the loan.
- ⬜ "How is my money?" opens a window with cash, loan, what each ride earns, and one suggested fix.
- Left out: budgets, forecasts, advertising, park entry fees, automatic money warnings.

### What the rules add to the work

- ✅ Project is in git, with the starting park included and the keys left out.
- ⬜ Publish the repo so judges can open it.
- 🟡 README with setup steps: first version exists, not yet tried on another PC.
- ⬜ Demo video of about a minute.
- ⬜ Public post.

## 6. Decisions

| # | Question | Decision |
|---|---|---|
| 1 | What is this project for, and who has to be impressed or helped by it? | Entry for the Burn The Chat hackathon |
| 2 | Which track do we enter? | Wildcard: judged on originality, real demo and audience reaction |
| 3 | What is the one moment the demo video is built around? | The coaster. The wish typed on screen is "a rollercoaster with 2 loops" |
| 4 | When do we submit? | Aim for a finished build on Tuesday 15 December and promotion from the 16th. The date can move if the demo does not look appealing yet: looks come before the date |
| 5 | What matters most if time is short? | How appealing the demo looks. The list of what to cut is proposed but not confirmed |
| 6 | What should the screen look like while the coaster is built? | Everything visible: all windows stay open |
| 7 | What happens when a wish is too expensive or impossible? | Stop and ask. The AI explains the price and what it cannot do, and the player decides: borrow, go cheaper, or leave it. It never spends or borrows by itself, and never shrinks a wish quietly |
| 8 | How far does the AI go in helping with money? | A small money helper, after the two main scenes work every time |
| 9 | What does the demo video show, in order? | ⏸ Parked: needs more thought. Must be settled before recording. Options are in section 8 |
| 10 | Who should be able to run it, and with whose AI key? | Taken from the README, not yet confirmed: anyone on Windows with OpenRCT2, their own copy of RollerCoaster Tycoon 2, and their own Thesys or Anthropic key |
| 11 | Who is the face of it? | Taken from the README, not yet confirmed: Shiro, the OpenUI mascot, with the BurnTheChat Edition logo |
| 12 | Does the final video use the real AI or replayed answers? | Real AI, fully natural. The project owner hosts the video and plays the game themselves |
| 13 | How does the host appear in the video? | Voice only. The game fills the screen |
| 14 | Should the AI be able to build food and drink stalls? | Yes, beside busy paths, like the toilets. Other small rides are left out |
| 15 | What has to be true before recording starts? | Strict: features finished, then 5 clean runs in a row. One failure restarts the count |
| 16 | Where is the entry posted first, and who is asked to vote? | ⏸ Parked: decided when it is time to post |

## 7. Still to settle

- ⏸ What the demo video shows, in order. Needed before recording. Options are in section 8.
- ⏸ Where the entry is posted first. Needed on the day of posting. The official post has to be on X or LinkedIn, be public and tag OpenUI.
- ❓ Whether the larger Orders work stays in the hackathon version (end of section 3).
- Please check: who can run it and who is the face of it (decisions 10 and 11) were taken from the README.

## 8. Parked: video options

- **A. One coaster:** litter scene, then the two-loop coaster.
- **B. Two wishes (suggested):** the same, then a silly wish the park cannot afford, the "Too expensive" window, "Borrow", and the crazy version gets built. Not tested yet: a second large coaster in the same park, and whether the bank lends enough after the first one.
- **C. Straight to crazy:** only the silly wish.
