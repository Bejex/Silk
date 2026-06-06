import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { silkApi } from "@/api/silk";

function projectKeyFromTaskKey(taskKey: string): string | null {
  const match = taskKey.match(/^(.+)-(\d+)$/);
  return match?.[1] ?? null;
}

export const Route = createFileRoute("/_layout/tasks/$key")({
  beforeLoad: async ({ params }) => {
    const data = await silkApi.task(params.key);
    if (!data?.task) throw notFound();

    const projectKey = projectKeyFromTaskKey(data.task.key);
    if (!projectKey) throw notFound();

    throw redirect({
      to: "/projects/$key/board/$dept/tasks/$taskKey",
      params: {
        key: projectKey,
        dept: data.task.project_department_id,
        taskKey: data.task.key,
      },
    });
  },
});
