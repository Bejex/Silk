#!/usr/bin/env python3
"""Fix common issues in ported Silk route files."""
import re
from pathlib import Path

ROUTES = Path("src/routes")

for path in ROUTES.rglob("*.tsx"):
    text = path.read_text()
    orig = text

    # export default function Foo -> function Foo
    m = re.search(r"export default function (\w+)", text)
    comp = m.group(1) if m else None
    if comp:
        text = text.replace(f"export default function {comp}", f"function {comp}", 1)

    # Template literal hrefs: href={`/projects/${p.key}`} -> to="/projects/$key" params={{ key: p.key }}
    text = re.sub(
        r'href=\{`/projects/\$\{([^}]+)\.key\}`\}',
        r'to="/projects/$key" params={{ key: \1.key }}',
        text,
    )
    text = re.sub(
        r'href=\{`/projects/\$\{([^}]+)\}/board/\$\{([^}]+)\}`\}',
        r'to="/projects/$key/board/$dept" params={{ key: \1, dept: \2 }}',
        text,
    )
    text = re.sub(
        r'href=\{`/tasks/\$\{([^}]+)\.key\}`\}',
        r'to="/tasks/$key" params={{ key: \1.key }}',
        text,
    )
    text = re.sub(
        r'href=\{`/tasks/\$\{([^}]+)\}`\}',
        r'to="/tasks/$key" params={{ key: \1 }}',
        text,
    )
    text = re.sub(
        r'href=\{`/departments/\$\{([^}]+)\}/manage`\}',
        r'to="/departments/$id/manage" params={{ id: \1 }}',
        text,
    )
    text = re.sub(
        r"onClick=\{\(\) => navigate\(\{ to: `/projects/\$\{([^}]+)\}` \}\)\}",
        r'onClick={() => navigate({ to: "/projects/$key", params: { key: \1 } })}',
        text,
    )
    text = re.sub(
        r"onClick=\{\(\) => router\.push\(`/projects/\$\{([^}]+)\}`\)\}",
        r'onClick={() => navigate({ to: "/projects/$key", params: { key: \1 } })}',
        text,
    )

    # navigate({ to: `/projects/${x}` }) patterns
    text = re.sub(
        r'navigate\(\{ to: `/projects/\$\{([^}]+)\}` \}\)',
        r'navigate({ to: "/projects/$key", params: { key: \1 } })',
        text,
    )

    # Remove inline useDeptTasks with supabase - use import from hooks
    if "getSupabaseBrowser" in text and "useDeptTasks" in text:
        text = re.sub(
            r"// Read every task[\s\S]*?^}\n\n",
            "",
            text,
            count=1,
            flags=re.M,
        )
        if "useDeptTasks" not in text.split("from \"@/hooks/queries\"")[-1][:200]:
            text = text.replace(
                "from \"@/hooks/queries\"",
                "from \"@/hooks/queries\"\nimport { useDeptTasks }",
                1,
            ) if "useDeptTasks" in text and "import { useDeptTasks" not in text else text
            # fix import block properly
            text = re.sub(
                r"(from \"@/hooks/queries\";\n)",
                r"\1",
                text,
            )
            if "useDeptTasks" in text:
                text = text.replace(
                    "} from \"@/hooks/queries\";",
                    ", useDeptTasks } from \"@/hooks/queries\";",
                    1,
                ) if ", useDeptTasks" not in text else text

    # Route export
    route_id = "/" + str(path.relative_to(ROUTES)).replace(".tsx", "").replace("._layout", "").replace("$", "$")
    if comp and "export const Route" not in text:
        # compute route path from filename
        rel = path.relative_to(ROUTES).as_posix().replace(".tsx", "")
        if rel.startswith("_layout/"):
            route_path = "/" + rel[len("_layout/"):]
        else:
            route_path = "/" + rel
        if route_path == "/index":
            route_path = "/"
        text = text.rstrip() + f"\n\nexport const Route = createFileRoute(\"{route_path}\")({{\n  component: {comp},\n}})\n"

    # Route.useParams without import
    if "Route.useParams" in text and "createFileRoute" in text:
        pass  # already has createFileRoute

    if text != orig:
        path.write_text(text)
        print(f"Fixed {path}")
