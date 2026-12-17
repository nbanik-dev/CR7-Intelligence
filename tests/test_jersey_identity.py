import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cr7-intelligence-v2" / "backend"))
from app.jersey_identity import identify_jersey_candidate


def test_sporting_28_with_context_is_strong_hint():
    result = identify_jersey_candidate(28, "Sporting Lisbon", "2002/03")
    assert result["candidate"] == "cristiano_ronaldo_possible"
    assert result["review_status"] == "strong_contextual_hint"
    assert result["matching_history"][0]["team"] == "sporting cp"


def test_number_seven_without_context_remains_ambiguous():
    result = identify_jersey_candidate(7)
    assert result["review_status"] == "ambiguous_number_match"
    assert len(result["matching_history"]) > 1


def test_real_madrid_9_only_matches_2009_10():
    assert identify_jersey_candidate(9, "Real Madrid", "2009/10")["candidate"] == "cristiano_ronaldo_possible"
    assert identify_jersey_candidate(9, "Real Madrid", "2010/11")["candidate"] == "not_supported_by_known_shirt_history"


def test_unknown_number_does_not_identify_ronaldo():
    result = identify_jersey_candidate(22, "Al Nassr", "2023/24")
    assert result["candidate"] == "not_supported_by_known_shirt_history"


def test_youth_number_11_is_separate_from_senior_history():
    assert identify_jersey_candidate(11, "Portugal U21", competition_level="youth")["candidate"] == "cristiano_ronaldo_possible"
    assert identify_jersey_candidate(11, "Portugal", competition_level="senior")["candidate"] == "not_supported_by_known_shirt_history"


def test_full_history_contains_all_senior_teams_and_numbers():
    from app.jersey_identity import get_jersey_history
    history = get_jersey_history("senior")
    pairs = {(x["team"], x["number"]) for x in history["items"]}
    assert pairs == {
        ("sporting cp", 28), ("manchester united", 7),
        ("real madrid", 9), ("real madrid", 7),
        ("juventus", 7), ("al nassr", 7),
        ("portugal", 17), ("portugal", 7),
    }


def test_youth_history_is_separate_and_complete():
    from app.jersey_identity import get_jersey_history
    history = get_jersey_history("youth")
    assert {(x["team"], x["number"]) for x in history["items"]} == {
        ("portugal u17", 7), ("portugal u21", 11), ("portugal olympic", 7)
    }


def test_history_rejects_unknown_scope():
    from app.jersey_identity import get_jersey_history
    try:
        get_jersey_history("academy")
    except ValueError:
        pass
    else:
        raise AssertionError("unknown scope must raise ValueError")

if __name__ == "__main__":
    for n,f in sorted(globals().items()):
        if n.startswith("test_"): f(); print("PASS",n)
