import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useRemoveParent } from "./use-remove-parent";

const mocks = vi.hoisted(() => ({
  deleteRelation: vi.fn(),
  deleteHookTaskId: vi.fn(),
  toastError: vi.fn(),
  isPending: false,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/task-relation/use-delete-task-relation", () => ({
  default: (taskId: string) => {
    mocks.deleteHookTaskId(taskId);
    return { mutateAsync: mocks.deleteRelation, isPending: mocks.isPending };
  },
}));
vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError },
}));

afterEach(() => {
  vi.resetAllMocks();
  mocks.isPending = false;
});

describe("useRemoveParent", () => {
  it("deletes the parent link and reports success", async () => {
    mocks.deleteRelation.mockResolvedValue({});
    const onRemoved = vi.fn();
    const { result } = renderHook(() =>
      useRemoveParent("seedlings", onRemoved),
    );

    await act(() => result.current("garden-link"));

    expect(mocks.deleteHookTaskId).toHaveBeenCalledWith("seedlings");
    expect(mocks.deleteRelation).toHaveBeenCalledWith("garden-link");
    expect(onRemoved).toHaveBeenCalled();
  });

  it("does nothing without a parent link or while a removal is running", async () => {
    const { result, rerender } = renderHook(() => useRemoveParent("seedlings"));

    await act(() => result.current(undefined));
    mocks.isPending = true;
    rerender();
    await act(() => result.current("garden-link"));

    expect(mocks.deleteRelation).not.toHaveBeenCalled();
  });

  it("reports a failed removal", async () => {
    mocks.deleteRelation.mockRejectedValue(new Error("offline"));
    const onRemoved = vi.fn();
    const { result } = renderHook(() =>
      useRemoveParent("seedlings", onRemoved),
    );

    await act(() => result.current("garden-link"));

    expect(mocks.toastError).toHaveBeenCalledWith(
      "tasks:subtasks.removeFromParentError",
    );
    expect(onRemoved).not.toHaveBeenCalled();
  });
});
