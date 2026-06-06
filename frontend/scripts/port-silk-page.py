#!/usr/bin/env python3
"""Port a Silk Next.js page to a TanStack Router route file."""
import re
import sys
from pathlib import Path

ROUTE_PATH = sys.argv[1]  # e.g. /_layout/index
SILK_PAGE = Path(sys.argv[2])
OUT = Path(sys.argv[3])

content = SILK_PAGE.read_text()

# Strip Next.js client directive
content = re.sub(r'^"use client";\s*\n', '', content)

# Imports
content = content.replace('import Link from "next/link"', 'import { Link } from "@tanstack/react-router"')
content = content.replace(
    'import { usePathname, useRouter } from "next/navigation"',
    'import { useLocation, useNavigate } from "@tanstack/react-router"',
)
content = content.replace(
    'import { useRouter } from "next/navigation"',
    'import { useNavigate } from "@tanstack/react-router"',
)
content = content.replace(
    'import { useRouter, usePathname } from "next/navigation"',
    'import { useLocation, useNavigate } from "@tanstack/react-router"',
)

# Router hooks
content = content.replace('const router = useRouter()', 'const navigate = useNavigate()')
content = content.replace('const pathname = usePathname() ?? "/"', 'const pathname = useLocation().pathname')
content = content.replace('usePathname()', 'useLocation().pathname')

# router navigation
content = re.sub(
    r'router\.push\(([^)]+)\)',
    lambda m: f'navigate({{ to: {m.group(1)} }})',
    content,
)
content = re.sub(
    r'router\.replace\(([^)]+)\)',
    lambda m: f'navigate({{ to: {m.group(1)}, replace: true }})',
    content,
)
content = content.replace('router.refresh()', '')

# Link href -> to (static paths)
content = re.sub(r'\bhref="([^"{][^"]*)"', r'to="\1"', content)

# Default export -> named component
match = re.search(r'export default function (\w+)', content)
if not match:
    match = re.search(r'export default function', content)
    comp_name = 'Page'
    content = content.replace('export default function', 'function Page', 1)
else:
    comp_name = match.group(1)

# params prop -> Route.useParams()
if 'params }: { params:' in content or 'params: { id' in content:
    content = re.sub(
        r'export default function \w+\(\{ params \}: \{ params: \{ [^}]+\} \}\)',
        f'function {comp_name}()',
        content,
    )
    content = re.sub(
        r'function \w+\(\{ params \}: \{ params: \{ [^}]+\} \}\)',
        f'function {comp_name}()',
        content,
    )
    # deptId = params.id patterns
    content = re.sub(
        r'const (\w+) = params\.(\w+);',
        r'const { \2: \1 } = Route.useParams();',
        content,
    )

route_import = 'import { createFileRoute'
if '$' in ROUTE_PATH or ROUTE_PATH.endswith('.new'):
    route_import += ', Link, useNavigate, useLocation'

header = f'''{route_import} }} from "@tanstack/react-router"

'''

if 'Route.useParams' in content or '$' in ROUTE_PATH:
    if 'Route.useParams' not in content and '$' in ROUTE_PATH:
        # inject params for key/dept/id routes
        param_names = re.findall(r'\$(\w+)', ROUTE_PATH)
        if param_names:
            destructure = ', '.join(param_names)
            content = content.replace(
                f'function {comp_name}()',
                f'function {comp_name}() {{\n  const {{ {destructure} }} = Route.useParams()',
                1,
            )
    header = f'import {{ createFileRoute }} from "@tanstack/react-router"\n\n'

footer = f'''
export const Route = createFileRoute("{ROUTE_PATH}")({{
  component: {comp_name},
}})
'''

# Remove getSupabase import lines (pages handle auth separately)
content = re.sub(r'import \{ getSupabaseBrowser \}[^\n]+\n', '', content)

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(header + content + footer)
print(f"Wrote {OUT}")
