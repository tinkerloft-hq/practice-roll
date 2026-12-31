import numpy as np

from practice_roll import audio, jobs, notes


def test_section_parts_add_up_to_the_song(tmp_path, monkeypatch):
    t = np.arange(audio.RATE * 2) / audio.RATE
    horn, bass, bell = (np.stack([a * np.sin(2 * np.pi * f * t)] * 2).astype("f4") for a, f in ((.3, 440), (.3, 82), (.1, 1400)))
    mix = horn + bass + bell
    monkeypatch.setattr(audio, "decode", lambda *a: mix)
    written = {}
    monkeypatch.setattr(audio, "encode", lambda x, path, *a: written.update({path.stem: x}))
    out = jobs.section("song", 10, 2, tmp_path, lambda m: {"wind": horn, "bass": bass, "sitar": bell, "vocals": bell * 0})
    assert [p["id"] for p in out["parts"]] == ["wind", "bass", "rest"]
    assert np.allclose(sum(written.values()), mix, atol=1e-6)
    assert out["parts"][-1]["notes"] is None and out["parts"][0]["notes"]["line"]


def test_a_part_too_quiet_to_show_is_kept_in_other(tmp_path, monkeypatch):
    t = np.arange(audio.RATE * 2) / audio.RATE
    bass, bell, hum = (np.stack([a * np.sin(2 * np.pi * f * t)] * 2).astype("f4") for a, f in ((.3, 82), (.1, 1400), (.003, 300)))
    monkeypatch.setattr(audio, "decode", lambda *a: bass + bell + hum)
    written = {}
    monkeypatch.setattr(audio, "encode", lambda x, path, *a: written.update({path.stem: x}))
    out = jobs.song("song", tmp_path, lambda m: {"bass": bass, "other": bell, "piano": hum})
    assert [p["id"] for p in out["parts"]] == ["bass", "other"]
    assert all(len(p["shape"]) == 400 for p in out["parts"])
    assert np.allclose(written["bass"] + written["other"], bass + bell + hum, atol=1e-6)


def test_shape_follows_the_loudness():
    x = np.concatenate([np.zeros(1000), np.ones(1000)])[None]
    assert audio.shape(x, 4) == [0, 0, 1, 1]


def test_a_section_is_tuned_like_the_whole_song(tmp_path, monkeypatch):
    whole, cut = np.full((2, audio.RATE * 3), .1, "f4"), np.full((2, audio.RATE), .1, "f4")
    monkeypatch.setattr(audio, "decode", lambda path, *a: cut if a else whole)
    monkeypatch.setattr(audio, "encode", lambda *a: None)
    monkeypatch.setattr(notes, "tuning", lambda x, rate: 30 if x is whole else 0)
    used = []
    monkeypatch.setattr(notes, "read", lambda *a: used.append(a[-1]))
    jobs.section("song", 1, 1, tmp_path, lambda m: {"wind": cut})
    assert used == [30]
