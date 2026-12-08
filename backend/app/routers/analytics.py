import json
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import require_api_key
from app.database import get_db
from app.models import AnalyticsEvent, Experience
from app.rate_limit import enforce_rate_limit
from app.schemas import AnalyticsEventIn, FunnelStatsOut, SceneFunnelStat

router = APIRouter(
    prefix="/api/experiences/{share_id}/analytics",
    tags=["analytics"],
    dependencies=[Depends(enforce_rate_limit)],
)


@router.post("/events", status_code=status.HTTP_202_ACCEPTED)
def record_event(
    share_id: str,
    payload: AnalyticsEventIn,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    exp = db.query(Experience).filter(Experience.share_id == share_id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")

    event = AnalyticsEvent(
        experience_id=exp.id,
        event_type=payload.event_type,
        scene_id=payload.scene_id,
        target_layer_id=payload.target_layer_id,
        session_id=payload.session_id,
    )
    db.add(event)
    db.commit()
    return {"status": "accepted"}


@router.get("/funnel", response_model=FunnelStatsOut)
def get_funnel_stats(
    share_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(require_api_key),
) -> FunnelStatsOut:
    exp = db.query(Experience).filter(Experience.share_id == share_id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")

    spec = json.loads(exp.spec_json)
    events = db.query(AnalyticsEvent).filter(AnalyticsEvent.experience_id == exp.id).all()

    total_views = sum(1 for e in events if e.event_type == "view")
    total_taps = sum(1 for e in events if e.event_type == "tap")
    completions = sum(1 for e in events if e.event_type == "completion")
    completion_rate = round((completions / total_views), 4) if total_views > 0 else 0.0

    scene_views: Counter[str] = Counter()
    for e in events:
        if e.event_type in ("view", "scene_change"):
            scene_views[e.scene_id] += 1

    scene_stats: list[SceneFunnelStat] = []
    ordered_scenes = [s["id"] for s in spec.get("scenes", [])]
    for idx, sid in enumerate(ordered_scenes):
        views = scene_views[sid]
        next_views = (
            scene_views[ordered_scenes[idx + 1]] if idx + 1 < len(ordered_scenes) else views
        )
        drop_off = round(max(0.0, (views - next_views) / views), 4) if views > 0 else 0.0
        scene_stats.append(SceneFunnelStat(scene_id=sid, views=views, drop_off_rate=drop_off))

    return FunnelStatsOut(
        share_id=share_id,
        total_views=total_views,
        total_taps=total_taps,
        completions=completions,
        completion_rate=completion_rate,
        scenes=scene_stats,
    )
