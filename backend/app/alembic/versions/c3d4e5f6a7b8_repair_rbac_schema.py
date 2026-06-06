"""repair rbac schema for legacy role tables

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-06-06 12:00:00.000000

"""

from alembic import op
import sqlalchemy as sa


revision = "c3d4e5f6a7b8"
down_revision = "b2c3d4e5f6a7"
branch_labels = None
depends_on = None


def _column_names(table: str) -> set[str]:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    return {col["name"] for col in inspector.get_columns(table)}


def upgrade():
    org_role_cols = _column_names("org_role")
    if "updated_at" not in org_role_cols:
        op.add_column(
            "org_role",
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        )

    dept_role_cols = _column_names("dept_role")
    if "updated_at" not in dept_role_cols:
        op.add_column(
            "dept_role",
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        )

    org_perm_cols = _column_names("org_role_permission")
    if "org_role_id" in org_perm_cols and "role_id" not in org_perm_cols:
        op.alter_column("org_role_permission", "org_role_id", new_column_name="role_id")
    if "created_at" not in org_perm_cols:
        op.add_column(
            "org_role_permission",
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        )

    dept_perm_cols = _column_names("dept_role_permission")
    if "dept_role_id" in dept_perm_cols and "role_id" not in dept_perm_cols:
        op.alter_column("dept_role_permission", "dept_role_id", new_column_name="role_id")
    if "created_at" not in dept_perm_cols:
        op.add_column(
            "dept_role_permission",
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        )


def downgrade():
    org_perm_cols = _column_names("org_role_permission")
    if "role_id" in org_perm_cols and "org_role_id" not in org_perm_cols:
        op.alter_column("org_role_permission", "role_id", new_column_name="org_role_id")
    if "created_at" in org_perm_cols:
        op.drop_column("org_role_permission", "created_at")

    dept_perm_cols = _column_names("dept_role_permission")
    if "role_id" in dept_perm_cols and "dept_role_id" not in dept_perm_cols:
        op.alter_column("dept_role_permission", "role_id", new_column_name="dept_role_id")
    if "created_at" in dept_perm_cols:
        op.drop_column("dept_role_permission", "created_at")

    org_role_cols = _column_names("org_role")
    if "updated_at" in org_role_cols:
        op.drop_column("org_role", "updated_at")

    dept_role_cols = _column_names("dept_role")
    if "updated_at" in dept_role_cols:
        op.drop_column("dept_role", "updated_at")
