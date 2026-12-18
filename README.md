# Anik & Somprity: a 2D animated story (HTML, CSS, JavaScript, SVG)

Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari) and press **Start Film**. You don't need a server or a build step: the scripts are plain files and work straight from disk. The film runs for about 6 minutes 38 seconds.

## Controls

| Control | What it does |
|---|---|
| Start Film | Starts the film from the beginning, with music |
| ❚❚ / ► (or Space / K) | Pause and resume |
| Progress bar (or ← / →) | Scrub to any moment (← and → jump 5 seconds) |
| 🔊 (or M) | Mute and unmute |
| ↻ | Replay from the start (the button also appears at the end) |
| ⛶ (or F) | Fullscreen |
| Tap or click the picture | Pause and resume (on phones too) |

`index.html?t=120` opens a paused still frame at second 120, which is handy for checking a moment.

## How it is built

The film is not a video file and not a slideshow. Every frame is drawn live in SVG by JavaScript. Every scene is a pure function of time, which is why pausing and scrubbing work exactly.

| File | Role |
|---|---|
| `js/util.js` | Easing, timing, seeded randomness, smooth paths, two-bone IK, pose blending |
| `js/characterAnimation.js` | Reusable SVG characters. Head, eyes, irises, eyelids, brows, mouth, hair, neck, torso, upper arms, forearms, hands, thighs, shins and feet are separate elements, posed every frame |
| `js/environmentAnimation.js` | Code-drawn, animated environments (see below) |
| `js/phoneAnimation.js` | Messenger and WhatsApp built in HTML/CSS: lock screen, notification, typing dots, live typing in the composer, bubbles, quoted replies, ticks, reaction, auto-scroll |
| `js/timeline.js` | The story: every scene, its length, camera moves, captions and acting |
| `js/sceneManager.js` | Builds scenes lazily, crossfades between them, runs the cameras and the responsive layout |
| `js/main.js` | Clock, music sync and the controls |
| `css/style.css` | Layout, captions and controls |
| `css/characters.css` | SVG drawing rules for the characters |
| `css/animations.css` | Start screen and chat-bubble animations |
| `css/phone.css` | Phone frame, Messenger and WhatsApp styling |
| `assets/audio/score.mp3` | Original instrumental score (piano, strings, pad; no vocals), timed to the scenes |
| `tools/` | Scripts that regenerate the score when the timeline changes |

### Character functions

`Character` (in `characterAnimation.js`) exposes chainable actions you can call every frame:

- Movement and pose: `place`, `walk(phase)`, `stand`, `kneel(k)`, `sitDown(k)`, `standUp(k)`
- Head and face: `turnHead(tilt)`, `lookAt(x)`, `blink(t)`, `smile()`, `laugh()`, `talk(t)`, `express({eye, mouth, brow})`
- Hands: `extendHand(k, target)`, `shakeHands(target, t, active)`, `waveHand(t)`
- Props: `holdBouquet(on)`, `typeMessage(t, typing)`

Hands can also be aimed at any point (`pose.handN`, `pose.handL`, `pose.handR`), and inverse kinematics bends the elbows.

There are two views: `profile`, a full-body side view used for walking, the handshake, sitting and kneeling, and `front`, a waist-up view used for selfies, the café, the trains and the phone scenes.

`RearFigure` draws the back-view figures for Salah and Umrah. Their faces are never drawn.

### Identity

Each person's identity is a fixed set of features taken from the reference photos and used in every scene:

- **Anik:** longer oval face, thick straight brows, short full beard and moustache, swept-up wavy hair, warm brown skin.
- **Somprity:** rounder face, round thin glasses, long dark side-parted hair (a teal hijab in the present-day and dream scenes), lighter warm skin.

Anik wears the same steel-blue casual shirt in every real-life scene. In the proposal he wears a white formal shirt and black trousers.

These are stylised flat illustrations, not portraits. If you want closer likenesses, edit the `IDENT` table at the top of `characterAnimation.js` (face outlines, eye sizes, skin, hair and lip colours).

### Environments (all drawn in code, all animated)

- `KUETCampus`: drifting clouds, swaying trees, falling leaves.
- `ElectronicsLaboratory`: live oscilloscope traces, light shafts, a door, and a foreground bench.
- `CampusPath`: a parallax walk.
- `Lake`, `Bridge`, `Cafe` and `Rooftop`: moving water, steam and wind.
- `TrainInterior`: the landscape, trees and poles pass the window at different speeds, with a carriage sway. There is a day version for the first journey and a dusk version for the last.
- `RoomEnvironment`:
  - Anik's night room, with a lamp glow and twinkling stars.
  - Somprity's room, with rain and a moving curtain.
  - Two rooms for the phone scenes.
- `ProposalGarden`: sunset, grass, flowers and falling petals.
- `PrayerEnvironment`: arches, a mihrab, saff lines and light beams with dust.
- `MasjidAlHaram`: the Kaaba with its kiswah and gold band, two lit arcades, minarets, the clock tower, about 170 pilgrims circling counter-clockwise (they pass behind and in front of the Kaaba), pigeons and stars.

The supplied photographs are never used as backgrounds or frames. They are kept in `assets/references` and `assets/screenshots` as references only.

### Mobile and portrait screens

The stage is not just shrunk. Each shot has a camera with a focus point and the width the action needs.

- **On a tall screen:** the camera re-frames around the characters and shows more sky and floor (the environments are painted larger than 16:9 for this).
- **Split screens** (the silence chapter): side by side in landscape, stacked in portrait.
- **Phone scenes:** the phone sits to the right in landscape and along the bottom in portrait. The person reacting fills the space that is left.

Captions are sized to the screen.

## Story order

1. Title.
2. **Chapter One, The First Hello**
   - KUET, 2 January 2018.
   - The Electronics Laboratory: Anik walks in, Somprity walks over, they hesitate and say হ্যালো, then shake hands.
3. **Chapter Two, The Beautiful Days of Friendship**
   - A campus walk, the lake, a bridge selfie, the café and a rooftop selfie.
   - The trains: "Our First Journey Together" (day, red seats) and "Our Last Journey Together" (dusk).
4. **Chapter Three, The Silence**
   - 6 October 2024 on a split screen: Anik at his desk at night lowers his phone; Somprity stands by a rainy window.
5. **Chapter Four, An Unexpected Reconnection**
   - Messenger on 20 August: the lock-screen notification, then the conversation.
   - WhatsApp on 23 October: his wish, the notification on her side, then the replies.
6. **Chapter Five, The Confession**
   - WhatsApp on 6 November: the hesitation, the confession, the hour of waiting, her replies, and the later messages from 5:24 PM.
7. **The dream.** An on-screen badge marks everything from here to the last Umrah scene as an imagined future.
   - The proposal in the sunset garden, with the four lines of text.
   - The Salah question, then Salah (rear view only, Anik slightly in front).
   - The Umrah question, then three Umrah shots at the Kaaba (rear view only, ending on a pull-back with the closing line).
8. End card: "Anik & Somprity" and "May Allah write what is best for us."

## Message accuracy

Every chat line, timestamp, date separator, quoted reply and reaction is copied from the screenshots in `assets/screenshots`.

- Somprity's Messenger wish is **"Happy birthday re"** (with a ❤️ reaction), and Anik's reply is "thanks dst". The brief said "Happy Birthday dst", but the screenshot shows otherwise, so the screenshot wins.
- Two Messenger messages about a family member's health (2:24 PM and 2:39 PM) are left out on purpose, because they concern a third person.
- The WhatsApp status replies are left out, and so are lines that are cut off at the edge of a screenshot.
- Where a screenshot shows no time for a message ("tui janti na?", "Tr CV ta dite parbi?"), the bubble has no time either.
- Chat avatars are drawn in code rather than cropped from a profile photo.
- The WhatsApp contact is shown as "Somprity" (the name used in the quoted replies). The Messenger header is "সম্প্রীতি", as in the screenshot.

## Photo mapping (checked against the actual files)

- Train scenes: image 11 is the first journey (red seats) and image 14 is the last journey (blue seats). Image 10 is a café and image 13 is a plane.
- Solo photos: image 7 is Somprity (teal hijab) and image 8 is Anik (yellow hoodie). This is the reverse of what the brief said.

## Known limits

- **Prayer:** the Salah figures stand in qiyam with gentle breathing. Ruku and sujood are not animated.
- **Character style:** characters are flat 2D illustrations, not photoreal likenesses.
- **Music:** the score is generated with a General MIDI soundfont, so it sounds like a good demo rather than a recorded orchestra. To use your own licensed track, replace `assets/audio/score.mp3` with an MP3 of about 6:39 and the film will follow it.

## Regenerating the music after timing changes

```
node tools/export_sections.js > /tmp/sec.json
python3 -c "import json;json.dump(json.load(open('/tmp/sec.json'))['sections'],open('/tmp/S.json','w'))"
python3 tools/music3.py 398.5 /tmp/score.mid /tmp/S.json        # needs: pip install mido
fluidsynth -ni -g 0.7 -r 44100 -F /tmp/score.wav FluidR3_GM.sf2 /tmp/score.mid
ffmpeg -i /tmp/score.wav -af "afade=t=out:st=393:d=5.5,loudnorm=I=-18" -c:a libmp3lame -b:a 160k assets/audio/score.mp3
```

All code, drawings and music in this folder are original. The fonts (Playfair Display, Inter and Noto Sans Bengali) are under the SIL Open Font License.
