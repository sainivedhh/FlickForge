import json
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import require_api_key
from app.database import get_db
from app.models import Experience
from app.rate_limit import enforce_rate_limit
from app.schemas import ExperienceCreate, ExperienceOut, ExperienceUpdate
from app.validator import SpecValidationError, validate_spec

router = APIRouter(
    prefix="/api/experiences",
    tags=["experiences"],
    dependencies=[Depends(enforce_rate_limit)],
)


def _to_out(exp: Experience) -> ExperienceOut:
    return ExperienceOut(
        share_id=exp.share_id,
        title=exp.title,
        spec=json.loads(exp.spec_json),
        created_at=exp.created_at,
        updated_at=exp.updated_at,
    )


def _generate_share_id(db: Session) -> str:
    for _ in range(5):
        candidate = secrets.token_urlsafe(6)[:8]
        exists = db.query(Experience.id).filter(Experience.share_id == candidate).first()
        if not exists:
            return candidate
    raise HTTPException(status_code=500, detail="Could not generate unique share ID")


def _validate_or_422(spec: dict) -> None:
    try:
        validate_spec(spec)
    except SpecValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=[{"path": e.path, "message": e.message} for e in exc.errors],
        ) from exc


@router.post("", response_model=ExperienceOut, status_code=status.HTTP_201_CREATED)
def create_experience(
    payload: ExperienceCreate,
    db: Session = Depends(get_db),
    _: str = Depends(require_api_key),
) -> ExperienceOut:
    _validate_or_422(payload.spec)
    exp = Experience(
        share_id=_generate_share_id(db),
        title=payload.spec["title"],
        spec_json=json.dumps(payload.spec),
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)
    return _to_out(exp)


@router.get("", response_model=list[ExperienceOut])
def list_experiences(
    db: Session = Depends(get_db),
    _: str = Depends(require_api_key),
) -> list[ExperienceOut]:
    rows = db.query(Experience).order_by(Experience.created_at.desc()).all()
    return [_to_out(row) for row in rows]


@router.get("/{share_id}", response_model=ExperienceOut)
def get_experience(share_id: str, db: Session = Depends(get_db)) -> ExperienceOut:
    exp = db.query(Experience).filter(Experience.share_id == share_id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")
    return _to_out(exp)


@router.put("/{share_id}", response_model=ExperienceOut)
def update_experience(
    share_id: str,
    payload: ExperienceUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(require_api_key),
) -> ExperienceOut:
    exp = db.query(Experience).filter(Experience.share_id == share_id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")
    _validate_or_422(payload.spec)
    exp.title = payload.spec["title"]
    exp.spec_json = json.dumps(payload.spec)
    db.commit()
    db.refresh(exp)
    return _to_out(exp)


@router.delete("/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_experience(
    share_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(require_api_key),
) -> None:
    exp = db.query(Experience).filter(Experience.share_id == share_id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")
    db.delete(exp)
    db.commit()
