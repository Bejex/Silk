import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, UniqueConstraint
from sqlmodel import Field, SQLModel


def get_datetime_utc() -> datetime:
    return datetime.now(timezone.utc)


class OrgRoleDef(SQLModel, table=True):
    __tablename__ = "org_role"
    __table_args__ = (
        UniqueConstraint("org_id", "name", name="uq_org_role_org_name"),
        UniqueConstraint("org_id", "slug", name="uq_org_role_org_slug"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    name: str = Field(max_length=128)
    slug: str | None = Field(default=None, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    is_system: bool = Field(default=False)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore[arg-type]
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore[arg-type]
    )


class OrgRolePermission(SQLModel, table=True):
    __tablename__ = "org_role_permission"
    __table_args__ = (UniqueConstraint("role_id", "permission", name="uq_org_role_perm"),)

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    role_id: uuid.UUID = Field(foreign_key="org_role.id", ondelete="CASCADE")
    permission: str = Field(max_length=128)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore[arg-type]
    )


class DeptRoleDef(SQLModel, table=True):
    __tablename__ = "dept_role"
    __table_args__ = (
        UniqueConstraint("org_id", "name", name="uq_dept_role_org_name"),
        UniqueConstraint("org_id", "slug", name="uq_dept_role_org_slug"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    org_id: uuid.UUID = Field(foreign_key="organization.id", ondelete="CASCADE")
    name: str = Field(max_length=128)
    slug: str | None = Field(default=None, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    is_system: bool = Field(default=False)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore[arg-type]
    )
    updated_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore[arg-type]
    )


class DeptRolePermission(SQLModel, table=True):
    __tablename__ = "dept_role_permission"
    __table_args__ = (UniqueConstraint("role_id", "permission", name="uq_dept_role_perm"),)

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    role_id: uuid.UUID = Field(foreign_key="dept_role.id", ondelete="CASCADE")
    permission: str = Field(max_length=128)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore[arg-type]
    )
