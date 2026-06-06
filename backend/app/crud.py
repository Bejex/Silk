import uuid
from typing import Any

from sqlmodel import Session, select

from app.core.security import get_password_hash, verify_password
from app.models import Organization, User, UserCreate
from app.models.enums import UserStatus
from app.services.role_seeding import get_org_role_by_slug, seed_all_roles


def create_user(*, session: Session, user_create: UserCreate) -> User:
    org = session.exec(select(Organization).order_by(Organization.created_at)).first()
    is_first = org is None
    if is_first:
        org = Organization(name="My Organization", setup_complete=False)
        session.add(org)
        session.flush()
        org_slugs, _ = seed_all_roles(session, org.id)
    else:
        seed_all_roles(session, org.id)
        from app.models.roles import OrgRoleDef

        roles = session.exec(
            select(OrgRoleDef).where(
                OrgRoleDef.org_id == org.id, OrgRoleDef.is_system.is_(True)  # type: ignore
            )
        ).all()
        org_slugs = {r.slug: r.id for r in roles if r.slug}

    if is_first:
        role_id = org_slugs.get("admin")
    elif user_create.org_role_id:
        role_id = user_create.org_role_id
    else:
        slug = user_create.org_role.value if user_create.org_role else "member"
        if slug == "shareholder":
            slug = "viewer"
        role = get_org_role_by_slug(session, org.id, slug)
        role_id = role.id if role else org_slugs.get("member")

    db_obj = User.model_validate(
        user_create,
        update={
            "hashed_password": get_password_hash(user_create.password),
            "org_id": org.id if org else None,
            "org_role_id": role_id,
            "user_status": UserStatus.active,
            "is_superuser": is_first or user_create.is_superuser,
        },
    )
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj


def update_user(*, session: Session, db_user: User, user_in: Any) -> Any:
    user_data = user_in.model_dump(exclude_unset=True)
    extra_data = {}
    if "password" in user_data:
        password = user_data.pop("password")
        hashed_password = get_password_hash(password)
        extra_data["hashed_password"] = hashed_password
    db_user.sqlmodel_update(user_data, update=extra_data)
    session.add(db_user)
    session.commit()
    session.refresh(db_user)
    return db_user


def get_user_by_email(*, session: Session, email: str) -> User | None:
    statement = select(User).where(User.email == email)
    session_user = session.exec(statement).first()
    return session_user


DUMMY_HASH = "$argon2id$v=19$m=65536,t=3,p=4$MjQyZWE1MzBjYjJlZTI0Yw$YTU4NGM5ZTZmYjE2NzZlZjY0ZWY3ZGRkY2U2OWFjNjk"


def authenticate(*, session: Session, email: str, password: str) -> User | None:
    db_user = get_user_by_email(session=session, email=email)
    if not db_user:
        verify_password(password, DUMMY_HASH)
        return None
    if db_user.user_status == UserStatus.invited:
        db_user.user_status = UserStatus.active
        db_user.is_active = True
        session.add(db_user)
    verified, updated_password_hash = verify_password(password, db_user.hashed_password)
    if not verified:
        return None
    if updated_password_hash:
        db_user.hashed_password = updated_password_hash
        session.add(db_user)
        session.commit()
        session.refresh(db_user)
    return db_user
