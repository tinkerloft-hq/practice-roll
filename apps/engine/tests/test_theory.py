from practice_roll import theory


def part(*pitches, each=1.):
    return [[i * each, (i + .9) * each, p, 1.] for i, p in enumerate(pitches)]


def test_names_need_the_right_home():
    assert {(k["home"], k["name"]) for k in theory.names([0, 2, 4, 7, 9])} == {(0, "Tizita major"), (9, "Bati minor")}
    assert theory.names([0, 1, 2, 3, 4]) == []


def test_finds_the_five_notes_and_home():
    tune = part(60, 62, 64, 67, 69, 67, 64, 62, 60, 60)
    line = [[s, e, n] for s, e, n, _ in tune]
    found = theory.analyse({"vocals": tune, "bass": part(36, 43, 36, 36)}, {"vocals": line}, True, 10)
    assert found["notes"] == [0, 2, 4, 7, 9]
    assert found["home"] == 0


def test_a_song_with_no_notes_has_no_scale():
    assert theory.analyse({}, {}, False, 10) is None
    assert theory.analyse({"other": []}, {"other": []}, False, 10) is None
