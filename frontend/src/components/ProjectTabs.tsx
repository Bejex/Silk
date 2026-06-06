import { Link, useLocation } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";

type Tab = "flow" | "board" | "handoffs" | "activity";

function resolveTab(pathname: string, projectKey: string): Tab {
  const prefix = `/projects/${projectKey}`;
  if (pathname.startsWith(`${prefix}/board/`)) return "board";
  return "flow";
}

function tabClass(active: Tab, tab: Tab): string {
  return `ptab${active === tab ? " active" : ""}`;
}

const linkStyle = { textDecoration: "none" } as const;

function tabLinkProps(active: Tab, tab: Tab, exact = false) {
  return {
    className: tabClass(active, tab),
    style: linkStyle,
    ...(exact ? { activeOptions: { exact: true, includeSearch: false } } : {}),
  };
}

export function ProjectTabs({
  projectKey,
  boardDeptId,
}: {
  projectKey: string;
  boardDeptId?: string | null;
}) {
  const pathname = useLocation().pathname ?? "/";
  const active = resolveTab(pathname, projectKey);

  return (
    <div className="proj-tabs">
      <Link
        to="/projects/$key"
        params={{ key: projectKey }}
        {...tabLinkProps(active, "flow", true)}
      >
        <Icon name="git-branch" />
        Flow
      </Link>
      {boardDeptId ? (
        <Link
          to="/projects/$key/board/$dept"
          params={{ key: projectKey, dept: boardDeptId }}
          {...tabLinkProps(active, "board")}
        >
          <Icon name="columns-3" />
          Board
        </Link>
      ) : (
        <div className="ptab" style={{ cursor: "default", opacity: 0.7 }} title="No workstreams yet">
          <Icon name="columns-3" />
          Board
        </div>
      )}
      <Link to="/handoffs" {...tabLinkProps(active, "handoffs")}>
        <Icon name="arrow-right-left" />
        Hand-offs
      </Link>
      <div className="ptab" style={{ cursor: "default", opacity: 0.7 }} title="Not yet designed">
        <Icon name="history" />
        Activity
      </div>
    </div>
  );
}
