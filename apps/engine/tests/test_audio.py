import numpy as np
import pytest
import soundfile as sf

from practice_roll import audio

RATE = audio.RATE


@pytest.fixture
def ramp(tmp_path):
    y = np.repeat(np.arange(4) / 10, RATE)
    sf.write(tmp_path / "ramp.wav", np.stack([y, y], 1), RATE)
    return tmp_path / "ramp.wav"


def test_a_section_is_the_same_audio_as_in_the_whole_song(ramp):
    whole = audio.decode(ramp)
    assert whole.shape == (2, 4 * RATE)
    assert np.array_equal(audio.decode(ramp, 1, 2), whole[:, RATE:3 * RATE])


def test_decoding_stops_just_past_the_limit(ramp):
    assert audio.decode(ramp, longest=2).shape[1] == 3 * RATE


def test_a_playlist_cannot_reach_out(tmp_path):
    playlist = tmp_path / "song.mp3"
    playlist.write_text("#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\nhttp://127.0.0.1:9/a.ts\n#EXT-X-ENDLIST\n")
    with pytest.raises(audio.Unreadable):
        audio.decode(playlist)


def test_text_is_not_audio(tmp_path):
    (tmp_path / "notes.mp3").write_text("not audio")
    with pytest.raises(audio.Unreadable):
        audio.decode(tmp_path / "notes.mp3")


def test_encoded_parts_keep_their_length(ramp, tmp_path):
    x = audio.decode(ramp)
    assert abs(audio.decode(audio.encode(x, tmp_path / "part.m4a")).shape[1] - x.shape[1]) < RATE // 20
