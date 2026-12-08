"""JSON Schema and semantic validator for FlickForge experience specs."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from jsonschema import Draft202012Validator

EXPERIENCE_SCHEMA: dict[str, Any] = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "required": ["version", "title", "startScene", "scenes"],
    "additionalProperties": False,
    "properties": {
        "version": {"type": "string", "enum": ["1.0"]},
        "title": {"type": "string", "minLength": 1, "maxLength": 120},
        "width": {"type": "integer", "minimum": 100, "maximum": 4096},
        "height": {"type": "integer", "minimum": 100, "maximum": 4096},
        "startScene": {"type": "string", "minLength": 1},
        "scenes": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["id", "layers"],
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string", "minLength": 1},
                    "background": {"type": "string", "minLength": 1},
                    "isEnd": {"type": "boolean"},
                    "layers": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["id", "type", "x", "y", "width", "height"],
                            "properties": {
                                "id": {"type": "string", "minLength": 1},
                                "type": {"type": "string", "enum": ["image", "text", "shape"]},
                                "x": {"type": "number"},
                                "y": {"type": "number"},
                                "width": {"type": "number", "exclusiveMinimum": 0},
                                "height": {"type": "number", "exclusiveMinimum": 0},
                                "opacity": {"type": "number", "minimum": 0, "maximum": 1},
                                "scale": {"type": "number", "exclusiveMinimum": 0},
                                "src": {"type": "string", "minLength": 1},
                                "content": {"type": "string"},
                                "color": {"type": "string"},
                                "fontSize": {"type": "number", "exclusiveMinimum": 0},
                                "align": {"type": "string", "enum": ["left", "center", "right"]},
                                "shape": {"type": "string", "enum": ["rect", "circle"]},
                                "fill": {"type": "string"},
                                "stroke": {"type": "string"},
                            },
                            "allOf": [
                                {
                                    "if": {"properties": {"type": {"const": "image"}}},
                                    "then": {"required": ["src"]},
                                },
                                {
                                    "if": {"properties": {"type": {"const": "text"}}},
                                    "then": {"required": ["content"]},
                                },
                                {
                                    "if": {"properties": {"type": {"const": "shape"}}},
                                    "then": {"required": ["shape", "fill"]},
                                },
                            ],
                        },
                    },
                    "animations": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["id", "targetLayerId", "type", "durationMs", "from", "to"],
                            "additionalProperties": False,
                            "properties": {
                                "id": {"type": "string", "minLength": 1},
                                "targetLayerId": {"type": "string", "minLength": 1},
                                "type": {"type": "string", "enum": ["fade", "slide", "scale"]},
                                "durationMs": {"type": "number", "exclusiveMinimum": 0},
                                "delayMs": {"type": "number", "minimum": 0},
                                "easing": {
                                    "type": "string",
                                    "enum": ["linear", "easeIn", "easeOut", "easeInOut"],
                                },
                                "from": {},
                                "to": {},
                                "autoplay": {"type": "boolean"},
                            },
                        },
                    },
                    "interactions": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["type", "action"],
                            "additionalProperties": False,
                            "properties": {
                                "type": {"type": "string", "enum": ["tap", "swipe", "hold"]},
                                "targetLayerId": {"type": "string", "minLength": 1},
                                "direction": {
                                    "type": "string",
                                    "enum": ["left", "right", "up", "down"],
                                },
                                "holdMs": {"type": "number", "exclusiveMinimum": 0},
                                "action": {
                                    "type": "string",
                                    "enum": ["gotoScene", "playAnimation"],
                                },
                                "targetSceneId": {"type": "string", "minLength": 1},
                                "targetAnimationId": {"type": "string", "minLength": 1},
                            },
                            "allOf": [
                                {
                                    "if": {"properties": {"action": {"const": "gotoScene"}}},
                                    "then": {"required": ["targetSceneId"]},
                                },
                                {
                                    "if": {"properties": {"action": {"const": "playAnimation"}}},
                                    "then": {"required": ["targetAnimationId"]},
                                },
                            ],
                        },
                    },
                },
            },
        },
    },
}

_schema_validator = Draft202012Validator(EXPERIENCE_SCHEMA)


@dataclass(frozen=True)
class ValidationErrorDetail:
    path: str
    message: str


class SpecValidationError(ValueError):
    """Raised when an experience spec fails schema or semantic validation."""

    def __init__(self, errors: list[ValidationErrorDetail]) -> None:
        self.errors = errors
        summary = "; ".join(f"{e.path}: {e.message}" for e in errors)
        super().__init__(f"Invalid experience spec: {summary}")


def _format_path(parts: list[Any] | tuple[Any, ...]) -> str:
    if not parts:
        return "$"
    out = "$"
    for part in parts:
        if isinstance(part, int):
            out += f"[{part}]"
        else:
            out += f".{part}"
    return out


def validate_spec(spec: dict[str, Any]) -> None:
    """Validate an experience spec against JSON Schema and cross-reference rules."""
    errors: list[ValidationErrorDetail] = []

    for err in sorted(_schema_validator.iter_errors(spec), key=lambda e: list(e.path)):
        errors.append(
            ValidationErrorDetail(
                path=_format_path(list(err.path)),
                message=err.message,
            )
        )

    if errors:
        raise SpecValidationError(errors)

    _validate_semantics(spec, errors)
    if errors:
        raise SpecValidationError(errors)


def _validate_semantics(spec: dict[str, Any], errors: list[ValidationErrorDetail]) -> None:
    scene_ids: set[str] = set()
    for idx, scene in enumerate(spec["scenes"]):
        sid = scene["id"]
        if sid in scene_ids:
            errors.append(
                ValidationErrorDetail(f"$.scenes[{idx}].id", f"Duplicate scene id '{sid}'")
            )
        scene_ids.add(sid)

    if spec["startScene"] not in scene_ids:
        errors.append(
            ValidationErrorDetail(
                "$.startScene",
                f"startScene '{spec['startScene']}' does not match any scene id",
            )
        )

    for s_idx, scene in enumerate(spec["scenes"]):
        layer_ids: set[str] = set()
        for l_idx, layer in enumerate(scene["layers"]):
            lid = layer["id"]
            if lid in layer_ids:
                errors.append(
                    ValidationErrorDetail(
                        f"$.scenes[{s_idx}].layers[{l_idx}].id",
                        f"Duplicate layer id '{lid}'",
                    )
                )
            layer_ids.add(lid)

        anim_ids: set[str] = set()
        for a_idx, anim in enumerate(scene.get("animations", [])):
            aid = anim["id"]
            if aid in anim_ids:
                errors.append(
                    ValidationErrorDetail(
                        f"$.scenes[{s_idx}].animations[{a_idx}].id",
                        f"Duplicate animation id '{aid}'",
                    )
                )
            anim_ids.add(aid)
            if anim["targetLayerId"] not in layer_ids:
                errors.append(
                    ValidationErrorDetail(
                        f"$.scenes[{s_idx}].animations[{a_idx}].targetLayerId",
                        f"Unknown layer '{anim['targetLayerId']}'",
                    )
                )

        for i_idx, inter in enumerate(scene.get("interactions", [])):
            target_layer = inter.get("targetLayerId")
            if target_layer and target_layer not in layer_ids:
                errors.append(
                    ValidationErrorDetail(
                        f"$.scenes[{s_idx}].interactions[{i_idx}].targetLayerId",
                        f"Unknown layer '{target_layer}'",
                    )
                )
            if inter["action"] == "gotoScene" and inter["targetSceneId"] not in scene_ids:
                errors.append(
                    ValidationErrorDetail(
                        f"$.scenes[{s_idx}].interactions[{i_idx}].targetSceneId",
                        f"Unknown scene '{inter['targetSceneId']}'",
                    )
                )
            if (
                inter["action"] == "playAnimation"
                and inter["targetAnimationId"] not in anim_ids
            ):
                errors.append(
                    ValidationErrorDetail(
                        f"$.scenes[{s_idx}].interactions[{i_idx}].targetAnimationId",
                        f"Unknown animation '{inter['targetAnimationId']}'",
                    )
                )
