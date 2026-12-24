import numpy as np

from practice_roll import audio, jobs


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


def test_shape_follows_the_loudness():
    x = np.concatenate([np.zeros(1000), np.ones(1000)])[None]
    assert audio.shape(x, 4) == [0, 0, 1, 1]
