# Product

A musician drops in a song and gets its parts, the notes of each part on a piano roll they can loop and slow down, and the scale it uses. It started from one problem: working out horn lines in Ethiopian songs by ear is slow. The audience is musicians anywhere.

## How a song is processed

1. **Quick split** of the whole song: vocals, bass, guitar, piano, drums, other. About a minute for a five-minute song. Gives the scale and home note.
2. **Close split** of the section being learned: horns and plucked strings on their own, with cleaner notes. On ZeroGPU, 30 seconds of music takes about 24 seconds.

Close splits go one section at a time because of the free GPU limits: 2 minutes a day without a Hugging Face account and 5 with one. That is roughly 4 or 10 sections. A whole song is estimated at 3 to 5 minutes and has not been run.

## Non-commercial

DeFormer gave the cleanest horns of the splitters tested ([results](../apps/engine/bench/README.md)), and its licence forbids commercial use, including fine-tuned versions. So the project is free. Making money later means a different splitter (Mega 53 has MIT weights, 2 dB behind) or a licence from Meta.

## Known gaps

- Krar, masinko and washint have no part of their own in any splitter tested. The engine rejoins the krar from two DeFormer parts when they carry the same signal.
- Scales are only the five-note Ethiopian ones. Songs elsewhere need major and minor keys, and chords.
- Notes for several horns playing together are still weak: about 0.58 on the test mixes, against 0.91 for one horn.
- The app fades horn notes it doubts. That check was tuned on test mixes and marks too many on real songs.
- Queue times on ZeroGPU at busy hours are unmeasured.
