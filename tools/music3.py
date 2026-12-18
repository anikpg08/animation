"""Original instrumental score for the web film (generated, no samples of existing music). Usage: music3.py TOTAL out.mid sections.json
Instrumental score (no vocals): piano + strings + soft pad, sectioned to the film timeline."""
import sys, random, json
import mido

TOTAL = float(sys.argv[1]); OUT = sys.argv[2]
TPB = 480  # tempo 60 bpm -> 1 beat = 1 s
BPM = 66
BEAT = 60 / BPM
BAR = 4 * BEAT

NOTE = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def chord(name):
    minor = name.endswith('m')
    root = NOTE[name[:-1] if minor else name]
    return root, [0, 3, 7] if minor else [0, 4, 7]

SCALE = [2, 4, 6, 7, 9, 11, 13]  # D major pitch classes (D E F# G A B C#)

events = []  # (time_s, dur_s, ch, note, vel)
def n(t, d, ch, note, vel):
    if t < TOTAL - 0.2:
        events.append((t, min(d, TOTAL - t), ch, note, max(1, min(127, int(vel)))))

rng = random.Random(21)

# sections: (start, end, progression, style, level)
S = [tuple(x) for x in json.load(open(sys.argv[3]))]

last_mel = 74
for (a, b, prog, style, lvl) in S:
    t = a; i = 0
    while t < b - 0.5:
        root, ivs = chord(prog[i % len(prog)])
        bar_len = min(BAR, b - t)
        pcs = [(root + x) % 12 for x in ivs]
        bass = 38 + ((root - 2) % 12)  # around D2..C#3
        if bass > 49: bass -= 12
        v = 100 * lvl
        if style in ('delicate', 'sad'):
            n(t, bar_len, 0, bass, v * 0.55)
            arp = [0, 1, 2, 1] if style == 'delicate' else [0, 2, 1, 2]
            for k, idx in enumerate(arp):
                note = 62 + ((pcs[idx] - 2) % 12)
                n(t + k * BEAT, BEAT * 1.6, 0, note, v * (0.45 if k else 0.55))
            if style == 'sad':
                n(t, bar_len, 1, 50 + ((pcs[0] - 2) % 12), v * 0.35)
                n(t, bar_len, 1, 57 + ((pcs[2] - 2) % 12) - 12 + 12, v * 0.3)
            # sparse melody
            if i % 2 == 0:
                mel = 74 + ((pcs[rng.choice([0, 1, 2])] - 2) % 12)
                n(t + BEAT * 2, BEAT * 2, 0, mel, v * 0.6)
        elif style in ('warm', 'hope', 'hope2', 'romance'):
            n(t, bar_len, 0, bass, v * 0.6)
            n(t + BEAT * 2, BEAT * 2, 0, bass + 7, v * 0.45)
            # eighth-note arpeggio
            pat = [0, 1, 2, 3, 2, 1, 2, 1]
            notes = [62 + ((p - 2) % 12) for p in pcs] + [74 + ((pcs[0] - 2) % 12)]
            for k, idx in enumerate(pat):
                if style == 'hope' and k % 2: continue
                n(t + k * BEAT / 2, BEAT * 0.9, 0, notes[idx % len(notes)], v * (0.42 if k % 2 else 0.5))
            # strings
            sv = {'warm': 0.4, 'hope': 0.32, 'hope2': 0.4, 'romance': 0.55}[style]
            for p in pcs:
                n(t, bar_len, 1, 55 + ((p - 7) % 12), v * sv)
            # melody: 2-4 notes per bar, stepwise in D major near chord tones
            rhythm = rng.choice([[0, 2, 3], [0, 1.5, 2, 3], [0, 3], [1, 2, 3.5]]) if style != 'hope' else rng.choice([[0, 2], [0, 3], [1, 2.5]])
            for r_i, r in enumerate(rhythm):
                target_pcs = pcs if r_i == 0 else pcs + [s % 12 for s in SCALE]
                cands = [m for m in range(69, 84) if m % 12 in target_pcs]
                cands.sort(key=lambda m: abs(m - last_mel) + rng.random() * 3)
                mel = cands[0] if abs(cands[0] - last_mel) > 0 or len(cands) == 1 else cands[1]
                last_mel = mel
                dur = (rhythm[r_i + 1] - r) * BEAT if r_i + 1 < len(rhythm) else (4 - r) * BEAT
                n(t + r * BEAT, dur * 1.05, 0 if style != 'romance' else 0, mel, v * 0.72)
                if style == 'romance':
                    n(t + r * BEAT, dur, 2, mel - 12, v * 0.35)  # strings doubling
        elif style == 'swell':
            for p in pcs:
                n(t, bar_len * 1.1, 1, 55 + ((p - 7) % 12), v * 0.45)
                n(t, bar_len * 1.1, 3, 67 + ((p - 7) % 12), v * 0.3)
            n(t, bar_len, 0, bass, v * 0.4)
        elif style == 'peace':
            # long, quiet pad and very sparse piano: calm and minimal
            for p in pcs:
                n(t, bar_len * 1.05, 3, 55 + ((p - 7) % 12), v * 0.45)
            n(t, bar_len, 1, bass + 12, v * 0.25)
            if i % 2 == 0:
                n(t + BEAT, BEAT * 3, 0, 74 + ((pcs[rng.choice([0, 2])] - 2) % 12), v * 0.4)
        t += BAR; i += 1

mid = mido.MidiFile(ticks_per_beat=TPB)
programs = {0: 0, 1: 49, 2: 48, 3: 89}  # piano, slow strings, strings, warm pad
for ch in range(4):
    tr = mido.MidiTrack(); mid.tracks.append(tr)
    if ch == 0:
        tr.append(mido.MetaMessage('set_tempo', tempo=1_000_000))
    tr.append(mido.Message('program_change', channel=ch, program=programs[ch], time=0))
    tr.append(mido.Message('control_change', channel=ch, control=91, value=90, time=0))  # reverb
    tr.append(mido.Message('control_change', channel=ch, control=7, value={0: 100, 1: 80, 2: 70, 3: 78}[ch], time=0))
    msgs = []
    for (t, d, c, note, vel) in events:
        if c != ch: continue
        msgs.append((int(t * TPB), 1, note, vel))
        msgs.append((int((t + d) * TPB), 0, note, 0))
    msgs.sort(key=lambda m: (m[0], m[1]))
    cur = 0
    for (tick, on, note, vel) in msgs:
        tr.append(mido.Message('note_on' if on else 'note_off', channel=ch, note=note, velocity=vel, time=tick - cur))
        cur = tick
mid.save(OUT)
print(len(events), 'notes')
