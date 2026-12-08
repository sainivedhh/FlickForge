from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class ExperienceCreate(BaseModel):
    spec: dict[str, Any]


class ExperienceUpdate(BaseModel):
    spec: dict[str, Any]


class ExperienceOut(BaseModel):
    share_id: str
    title: str
    spec: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class AnalyticsEventIn(BaseModel):
    event_type: Literal["view", "tap", "scene_change", "completion"]
    scene_id: str = Field(min_length=1, max_length=64)
    target_layer_id: str | None = Field(default=None, max_length=64)
    session_id: str = Field(min_length=1, max_length=64)


class SceneFunnelStat(BaseModel):
    scene_id: str
    views: int
    drop_off_rate: float


class FunnelStatsOut(BaseModel):
    share_id: str
    total_views: int
    total_taps: int
    completions: int
    completion_rate: float
    scenes: list[SceneFunnelStat]
