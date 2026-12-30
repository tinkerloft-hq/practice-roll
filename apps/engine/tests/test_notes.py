import numpy as np

from practice_roll import basic_pitch, notes

RATE = 44100


def tone(midi, seconds, gain=.3):
    t = np.arange(int(seconds * RATE)) / RATE
    f = 440 * 2 ** ((midi - 69) / 12)
    y = sum(np.sin(2 * np.pi * f * h * t) / h for h in (1, 2, 3)) * gain
    ramp = np.minimum(1, np.minimum(t, t[::-1]) / .02)
    return y * ramp


def tune(*events, gain=.3):
    y = np.concatenate([np.zeros(RATE // 4) if m is None else tone(m, s, gain) for m, s in events])
    return np.stack([y, y])


def test_reads_a_tune():
    heard = notes.read(tune((None, 0), (69, .6), (None, 0), (71, .6), (None, 0), (76, .6)), RATE)
    assert [n for *_, n in heard["line"]] == [69, 71, 76]
    assert np.allclose([s for s, *_ in heard["line"]], [.25, 1.1, 1.95], atol=.06)


def test_silence_has_no_notes():
    assert notes.read(np.zeros((2, RATE)), RATE) == {"all": [], "line": []}


def test_very_short_audio_is_fine():
    assert basic_pitch.predict(np.zeros(100, np.float32)) == []


def test_quiet_bleed_is_marked_faint():
    lead = tune((69, 1), (None, 0), (72, 1))
    bleed = .1 * tune((61, 1), (None, 0), (63, 1))
    heard = notes.read(lead + bleed, RATE, doubt=True)["all"]
    assert {n for _, _, n, _, faint in heard if not faint} == {69, 72}
    assert {61, 63} <= {n for _, _, n, _, faint in heard if faint}


def test_join_keeps_a_cut_only_at_an_attack():
    held = [[0., 1., 60, .5], [1.02, 2., 60, .6]]
    assert notes.join(held, np.array([])) == [[0., 2., 60, .6]]
    assert len(notes.join(held, np.array([1.02]))) == 2


SCALE = [(m, .5) for m in (60, 62, 64, 67, 69)] * 8


def off(cents, events=SCALE):
    return tune(*((m + cents / 100, s) for m, s in events))


def test_tuning_measures_a_recording_that_runs_fast_or_slow():
    assert abs(notes.tuning(off(30), RATE) - 30) <= 3
    assert abs(notes.tuning(off(-30), RATE) + 30) <= 3


def test_tuning_leaves_a_recording_alone_when_unsure():
    assert notes.tuning(off(5), RATE) == 0
    assert notes.tuning(np.concatenate([off(-25), off(25)], 1), RATE) == 0
    assert notes.tuning(np.zeros((2, RATE)), RATE) == 0


def test_an_off_pitch_recording_reads_on_the_right_keys_and_times():
    events = [(None, 0), (69.45, .6), (None, 0), (71.45, .6), (None, 0), (76.45, .6)]
    heard = notes.read(tune(*events), RATE, sharp=45)
    assert [n for *_, n in heard["line"]] == [69, 71, 76]
    assert np.allclose([s for s, *_ in heard["line"]], [.25, 1.1, 1.95], atol=.06)
    assert np.allclose([s for s, *_ in heard["all"]][:1], [.25], atol=.06)
