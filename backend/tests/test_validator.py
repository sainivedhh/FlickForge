import pytest

from app.validator import SpecValidationError, validate_spec


def _valid_spec() -> dict:
    return {
        "version": "1.0",
        "title": "Sample Story",
        "width": 390,
        "height": 844,
        "startScene": "intro",
        "scenes": [
            {
                "id": "intro",
                "background": "#111827",
                "layers": [
                    {
                        "id": "bg-shape",
                        "type": "shape",
                        "shape": "rect",
                        "fill": "#1f2937",
                        "x": 20,
                        "y": 40,
                        "width": 350,
                        "height": 200,
                    },
                    {
                        "id": "headline",
                        "type": "text",
                        "content": "Tap to begin",
                        "color": "#ffffff",
                        "fontSize": 28,
                        "x": 45,
                        "y": 120,
                        "width": 300,
                        "height": 50,
                    },
                ],
                "animations": [
                    {
                        "id": "fade-in",
                        "targetLayerId": "headline",
                        "type": "fade",
                        "durationMs": 400,
                        "from": 0,
                        "to": 1,
                        "easing": "easeOut",
                    }
                ],
                "interactions": [
                    {
                        "type": "tap",
                        "targetLayerId": "headline",
                        "action": "gotoScene",
                        "targetSceneId": "end",
                    }
                ],
            },
            {
                "id": "end",
                "isEnd": True,
                "layers": [
                    {
                        "id": "hero",
                        "type": "image",
                        "src": "https://example.com/hero.png",
                        "x": 0,
                        "y": 0,
                        "width": 390,
                        "height": 300,
                    }
                ],
            },
        ],
    }


def test_valid_spec_passes() -> None:
    validate_spec(_valid_spec())


def test_missing_required_top_level_field() -> None:
    spec = _valid_spec()
    del spec["startScene"]
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert any("startScene" in e.message for e in exc.value.errors)


def test_invalid_layer_type_specific_field() -> None:
    spec = _valid_spec()
    del spec["scenes"][1]["layers"][0]["src"]
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert any("src" in e.message for e in exc.value.errors)


def test_unknown_start_scene() -> None:
    spec = _valid_spec()
    spec["startScene"] = "nonexistent"
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert exc.value.errors[0].path == "$.startScene"


def test_duplicate_scene_id() -> None:
    spec = _valid_spec()
    spec["scenes"][1]["id"] = "intro"
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert any("Duplicate scene id" in e.message for e in exc.value.errors)


def test_unknown_animation_target_layer() -> None:
    spec = _valid_spec()
    spec["scenes"][0]["animations"][0]["targetLayerId"] = "missing"
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert any("Unknown layer 'missing'" in e.message for e in exc.value.errors)


def test_unknown_interaction_target_scene() -> None:
    spec = _valid_spec()
    spec["scenes"][0]["interactions"][0]["targetSceneId"] = "missing-scene"
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert any("Unknown scene 'missing-scene'" in e.message for e in exc.value.errors)


def test_unknown_interaction_target_animation() -> None:
    spec = _valid_spec()
    spec["scenes"][0]["interactions"][0] = {
        "type": "tap",
        "action": "playAnimation",
        "targetAnimationId": "missing-anim",
    }
    with pytest.raises(SpecValidationError) as exc:
        validate_spec(spec)
    assert any("Unknown animation 'missing-anim'" in e.message for e in exc.value.errors)
