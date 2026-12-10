import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { TaskParentLink } from "./task-parent-link";

const mocks = vi.hoisted(() => ({
  canUpdateTasks: vi.fn(),
  deleteRelation: vi.fn(),
  deleteHookTaskId: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: { slug: "GAR" } }),
}));
vi.mock("@/hooks/mutations/task-relation/use-delete-task-relation", () => ({
  default: (taskId: string) => {
    mocks.deleteHookTaskId(taskId);
    return { mutateAsync: mocks.deleteRelation, isPending: false };
  },
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateTasks: mocks.canUpdateTasks }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError },
}));

beforeEach(() => {
  mocks.canUpdateTasks.mockReturnValue(true);
  mocks.deleteRelation.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function renderLink() {
  return render(
    <TaskParentLink
      taskId="seedlings"
      workspaceId="workspace"
      relationId="relation-1"
      parentTask={{
        id: "greenhouse",
        title: "Build the greenhouse",
        number: 3,
        projectId: "garden",
      }}
    />,
  );
}

describe("TaskParentLink", () => {
  it("removes the parent relation from the subtask", async () => {
    renderLink();
    fireEvent.click(
      screen.getByRole("button", { name: "tasks:detail.removeParent" }),
    );
    await waitFor(() =>
      expect(mocks.deleteRelation).toHaveBeenCalledWith("relation-1"),
    );
    expect(mocks.deleteHookTaskId).toHaveBeenCalledWith("seedlings");
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("reports a failed removal", async () => {
    mocks.deleteRelation.mockRejectedValue(new Error("nope"));
    renderLink();
    fireEvent.click(
      screen.getByRole("button", { name: "tasks:detail.removeParent" }),
    );
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "tasks:subtasks.removeFromParentError",
      ),
    );
  });

  it("hides removal without task-update permission", () => {
    mocks.canUpdateTasks.mockReturnValue(false);
    renderLink();
    expect(
      screen.queryByRole("button", { name: "tasks:detail.removeParent" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /tasks:detail\.subtaskOf\s*GAR-3\s*Build the greenhouse/,
      }),
    ).toBeInTheDocument();
  });
});
