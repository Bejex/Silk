"""add rbac roles

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-06-06 10:00:00.000000

"""

from alembic import op
import sqlalchemy as sa


revision = "b2c3d4e5f6a7"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "org_role",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("org_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=True),
        sa.Column("description", sa.String(length=2000), nullable=True),
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["org_id"], ["organization.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("org_id", "name", name="uq_org_role_org_name"),
        sa.UniqueConstraint("org_id", "slug", name="uq_org_role_org_slug"),
    )
    op.create_table(
        "org_role_permission",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("role_id", sa.Uuid(), nullable=False),
        sa.Column("permission", sa.String(length=128), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["role_id"], ["org_role.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("role_id", "permission", name="uq_org_role_perm"),
    )
    op.create_table(
        "dept_role",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("org_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=True),
        sa.Column("description", sa.String(length=2000), nullable=True),
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["org_id"], ["organization.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("org_id", "name", name="uq_dept_role_org_name"),
        sa.UniqueConstraint("org_id", "slug", name="uq_dept_role_org_slug"),
    )
    op.create_table(
        "dept_role_permission",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("role_id", sa.Uuid(), nullable=False),
        sa.Column("permission", sa.String(length=128), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["role_id"], ["dept_role.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("role_id", "permission", name="uq_dept_role_perm"),
    )

    op.add_column("user", sa.Column("org_role_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_user_org_role_id", "user", "org_role", ["org_role_id"], ["id"], ondelete="RESTRICT"
    )
    op.add_column("department_member", sa.Column("dept_role_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_department_member_dept_role_id",
        "department_member",
        "dept_role",
        ["dept_role_id"],
        ["id"],
        ondelete="RESTRICT",
    )


def downgrade():
    op.drop_constraint("fk_department_member_dept_role_id", "department_member", type_="foreignkey")
    op.drop_column("department_member", "dept_role_id")
    op.drop_constraint("fk_user_org_role_id", "user", type_="foreignkey")
    op.drop_column("user", "org_role_id")
    op.drop_table("dept_role_permission")
    op.drop_table("dept_role")
    op.drop_table("org_role_permission")
    op.drop_table("org_role")
