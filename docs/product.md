# Product

A musician drops in a song and gets its parts, which they can hear alone, mute, loop, slow down and download, and the scale it uses. The notes of each part are behind a switch, because reading them from a full band is still too often wrong. It started from one problem: working out horn lines in Ethiopian songs by ear is slow. The audience is musicians anywhere.

## How a song is processed

1. **Quick split** of the whole song: vocals, bass, guitar, piano, drums, other. Gives the scale and home note. Parts too quiet to show are added to `other`, so nothing is lost. On ZeroGPU a 26-second clip took 2.5 seconds of GPU time, which puts a five-minute song at about 17. A whole song of 4:22 took 105 seconds from upload to finished files on 31 December 2026, in one run.
2. **Close split** of the section being learned: horns and plucked strings on their own, with cleaner notes. On ZeroGPU, 30 seconds of music takes about 24 seconds.

Close splits go one section at a time because of the free GPU limits: 2 minutes a day without a Hugging Face account and 5 with one. ZeroGPU also limits how many times a visitor can run anything in a day. The number isn't documented; Hugging Face staff [gave it as three](https://discuss.huggingface.co/t/free-account-zerogpu-quota-issue/175180) for free accounts in April 2026.

The quick split can also run **in the visitor's browser** (`src/lib/device.ts`), on their own graphics card, with no limit and no upload. It uses the same weights at half precision. It gives no notes and no scale, because those are read by the engine. Phones aren't offered it: they run out of memory. Stemyla, whose worker it is, reports about two minutes for a 3.5-minute song on an M2 Pro; Zemaroll's own time on a real card is unmeasured.

## Non-commercial

DeFormer gave the cleanest horns of the splitters tested ([results](../apps/engine/bench/README.md)), and its licence forbids commercial use, including fine-tuned versions. So the project is free. Making money later means a different splitter (Mega 53 has MIT weights, 2 dB behind) or a licence from Meta.

BS-RoFormer-SW, the quick split, replaced Demucs on 31 December 2026. On [30 MoisesDB songs](https://github.com/sevagh/gaborformer#c-moisesdb-30--six-stems) measured by another developer it is 3.5 dB cleaner on guitar, 5.3 on piano and 3.4 on `other`. Nobody has published who trained it or under what licence, so it can't be sold and may have to be replaced. Whoever trained it could ask us to stop using it.

## Known gaps

- The quick split still misses some stretches of a part.
- Krar, masinko and washint have no part of their own in any splitter tested. The engine rejoins the krar from two DeFormer parts when they carry the same signal.
- Scales are only the five-note Ethiopian ones. Songs elsewhere need major and minor keys, and chords.
- Notes for several horns playing together are still weak: about 0.58 on the test mixes, against 0.91 for one horn.
- The app fades horn notes it doubts. That check was tuned on test mixes and marks too many on real songs.
- Queue times on ZeroGPU at busy hours are unmeasured.
