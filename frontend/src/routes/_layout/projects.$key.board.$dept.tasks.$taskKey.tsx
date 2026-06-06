import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { TaskDetailPanel } from "@/components/TaskDetailPanel";

function BoardTaskDetailPage() {
  const { key, dept, taskKey } = Route.useParams();
  const navigate = useNavigate();

  const close = () => {
    navigate({ to: "/projects/$key/board/$dept", params: { key, dept } });
  };

  return <TaskDetailPanel taskKey={taskKey} onClose={close} />;
}

export const Route = createFileRoute("/_layout/projects/$key/board/$dept/tasks/$taskKey")({
  component: BoardTaskDetailPage,
});
