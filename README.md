# Tearoff

A job sheet app for roofers and other field crews. It works without a signal, and shows at a glance what the office knows already. **Concept project:** Harrow & Pike Roofing, its customers and their jobs are invented. "Tearoff" is a working name.

**The idea:** a work order pad has a white sheet and a yellow copy. The app keeps that habit instead of a sync icon.

| Paper | Meaning |
| --- | --- |
| White | The office has it |
| Yellow | It's only on this phone, for now |
| Pink | The office changed something |

When a job is done, the customer signs and the technician tears the sheet off the pad. With a signal it goes to the office. Without one it turns yellow and waits.

**The portfolio line:** runs a technician's day, even without signal.

## Run it

Node 24 or later. There is no account and no key.

```bash
npm install
```

**In the browser**, the phone beside the office, both in one tab:

```bash
npm run web
```

Open http://localhost:3009. The PIN is 2480, but the page signs in by itself.

**On an Android phone or emulator**, a practice day: start `npm start` and open the address in Expo Go. The office then runs inside the app, and the signal is a switch under *Copies*.

**With a real office:** the server and its page run on this computer, and the phone talks to it over the network.

```bash
npm run build
```

```bash
npm run office
```

```bash
EXPO_PUBLIC_OFFICE_URL=http://10.0.2.2:3010 npm run android
```

Open http://localhost:3010 for the office. `10.0.2.2` is this computer as an Android emulator sees it.

| Command | What it does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Types and lint |
| `npm test` | The queue, the rules and the real server, with a line that breaks |
| `npm run test:e2e` | Builds, then runs the browser tests on port 3012 |
| `node tests/android/airplane.mjs` | A day in airplane mode on an emulator. The first lines of the file say what has to run |

| Setting | For |
| --- | --- |
| `EXPO_PUBLIC_OFFICE_URL` | The address of a real office. Without it, the app makes a practice day |
| `EXPO_PUBLIC_SITE_URL` | The public address of the web version, for link previews |
| `EXPO_PUBLIC_SAMPLES=1` | Offers the sample roof in the camera, also with a real office |
| `PORT`, `OFFICE_DATA` | The port and the folder of the office server. Default: 3010 and `data` |
| `HOST`, `OFFICE_KEY` | To open the office to the network. The server refuses to do that without a key, and the page is then `/desk?key=…` |

## Demo in two minutes

1. Open the first page and press **Show me one job**. The signal goes off, and a dot does a whole job: photos, steps, signature, tear off. The office sees nothing. Then the signal comes back, and the copies fly over.
2. Do it yourself: switch the signal off, open the next sheet, press *Start driving*.
3. On the office's side, press **Cancel the job**. Switch the signal on. A pink sheet asks what to do with the work.
4. Reload the page in the middle of a job without a signal. Everything is still there.

## How the queue works

```text
 a tap ──> the phone's disk ──> the screen          (in this order, always)
                 │
                 ▼
        yellow copies, oldest first ── one at a time ──> the office
                 ▲                                          │
                 └──── "done", "stopped" or "refused" ◄─────┘
```

- **One set of rules** (`src/core/rules.ts`) runs on the phone, on the server and in the web demo. The phone shows the office's last version of a job with its own unsent copies played on top.
- **Every copy has its own number.** The office saves the change and the number together. When only the answer gets lost, the phone sends the copy again, and the office recognizes the number.
- **In order, for each job.** A copy that the office refuses holds up its own job, and no other.
- **Photos travel separately**, in pieces of 128 KB, after the copy that announces them. Before each upload the phone asks how much the office has. The file stays on the phone.
- **When the office changes a job:** a moved job takes the work and shows both times. For a cancelled job, everything stops and the technician decides. The office's version is never overwritten silently, and a job finished after a cancellation is marked as that.
- **Trying again:** when the signal returns, when the app opens, every 15 seconds while it is open, and after a failure with growing pauses of up to a minute.

| Folder | What is in it |
| --- | --- |
| `src/core` | The rules, the queue, the office. No React, no Expo |
| `src/platform` | Storage, camera files and signal: `setup.ts` for the phone, `setup.web.ts` for the browser |
| `src/app/(phone)`, `src/parts` | The screens |
| `src/web` | The first page, the office's desk and the tour |
| `server` | The office server: Node's own HTTP and SQLite, no packages |

## Measured

On an Apple M2, 24 December 2026:

| Check | Result |
| --- | --- |
| Unit and server tests | 33 pass. One plays 40 random days with 1,600 events and cuts the line in about half of all requests. Another kills a program 60 entries into writing |
| Browser tests | 32 pass, at 1440 and 360 px, with an accessibility check of the pages and the main phone screens |
| Android 13 emulator, Expo Go | The airplane-mode day passes. The office had everything 3 to 5 seconds after the signal came back |
| Lighthouse, simulated phone | 99 for speed, 100 for accessibility, best practices and search |

## Decisions

- **Expo Go, no native build.** Everything the app needs is in Expo Go: SQLite, camera, secure storage, network state, haptics. So nobody needs the Android build tools to try it.
- **The practice office is the real one.** `Office` is one class. The server puts HTTP around it, the browser demo sends the same questions between two frames, and the app's practice day calls it directly.
- **The signature stays outside the scrolling part.** On Android the scrolling takes the finger away after a few points. The emulator showed that, the browser didn't.
- **A practice day has its own clock.** It starts at 7:40 and runs twelve times as fast, so a job takes about as long as a job.
- **Colors carry one meaning each.** White, yellow and pink never decorate anything.

## Limits

- **It ran on an Android emulator, not yet on a real phone.** The camera's live picture works there, but the emulator saves black stills. The film uses the sample roof.
- **It hasn't run on an iPhone.** There is no claim that it does.
- **No notifications.** They need a Google project. A change by the office arrives when the app is open.
- **Copies go out while the app is open.** Sending in the background needs a native build.
- **One technician, one day, one office.** There is no planning, no user management and no history.
- **The PIN is a demo PIN.** The server slows down guessing and gives out random tokens, but a real product needs accounts, and HTTPS in front of the server.
- `npm audit` reports weaknesses in Expo's command line tools and in the part of `react-native-svg` that reads CSS. The app doesn't use that part, and it isn't in the web build. The fix that npm offers is an older major version of Expo.
