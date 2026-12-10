import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { RemoveParentItem } from "./remove-parent-item";

vi.mock("@/components/ui/command", () => ({
  CommandItem: ({
    children,
    onClick,
  }: {
    children: ReactNode;
    onClick: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  CommandShortcut: ({ children }: { children: ReactNode }) => (
    <kbd>{children}</kbd>
  ),
}));

afterEach(cleanup);

describe("RemoveParentItem", () => {
  it("shows its label and shortcut, and selects on click", () => {
    const onSelect = vi.fn();
    render(<RemoveParentItem label="Remove parent task" onSelect={onSelect} />);

    const item = screen.getByRole("button", { name: /Remove parent task/ });
    expect(item.querySelector("kbd")?.textContent).toMatch(/⌫/);
    fireEvent.click(item);

    expect(onSelect).toHaveBeenCalled();
  });
});
