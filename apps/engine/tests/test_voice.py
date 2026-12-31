import numpy as np
from test_notes import RATE, off, tune

from practice_roll import voice


def test_reads_a_tune():
    heard = voice.read(tune((None, 0), (69, .6), (None, 0), (71, .6), (None, 0), (76, .6)), RATE)
    assert [n for *_, n in heard["line"]] == [69, 71, 76]
    assert np.allclose([s for s, *_ in heard["line"]], [.25, 1.1, 1.95], atol=.06)


def test_a_slide_does_not_become_a_run_of_notes():
    t = np.arange(int(1.4 * RATE)) / RATE
    midi = 60 + 7 * np.clip((t - .6) / .15, 0, 1)
    phase = 2 * np.pi * np.cumsum(440 * 2 ** ((midi - 69) / 12)) / RATE
    y = .3 * sum(np.sin(h * phase) / h for h in (1, 2, 3))
    assert [n for *_, n in voice.read(np.stack([y, y]), RATE)["line"]] == [60, 67]


def test_low_reads_the_bottom_string_of_a_bass():
    y = tune((28, .8), (None, 0), (31, .8), (None, 0), (40, .8))
    assert [n for *_, n in voice.read(y, RATE, low=True)["line"]] == [28, 31, 40]


def test_an_off_pitch_recording_reads_on_the_right_keys():
    assert {n for *_, n in voice.read(off(45), RATE, sharp=45)["line"]} == {60, 62, 64, 67, 69}


def test_silence_has_no_notes():
    assert voice.read(np.zeros((2, RATE)), RATE) == {"all": [], "line": []}
    assert voice.read(np.zeros((2, 0)), RATE) == {"all": [], "line": []}
