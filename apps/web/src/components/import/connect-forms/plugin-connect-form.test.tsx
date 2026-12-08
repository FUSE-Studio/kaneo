import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PluginConnectForm } from "@/components/import/connect-forms/plugin-connect-form";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

describe("PluginConnectForm", () => {
  it("shows a text field's default and reports errors for the whole form", () => {
    render(
      <PluginConnectForm
        pluginId="acme"
        fields={{
          url: { type: "text", label: "Server", default: "https://acme.test" },
          token: { type: "secret", label: "Token" },
        }}
        values={{}}
        onChange={vi.fn()}
        error="Acme rejected the token."
      />,
    );

    expect(screen.getByLabelText("Server")).toHaveAttribute(
      "placeholder",
      "https://acme.test",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Acme rejected the token.",
    );
    expect(screen.getByLabelText("Server")).not.toHaveAttribute("aria-invalid");
  });

  it("needs no fields", () => {
    const { container } = render(
      <PluginConnectForm
        pluginId="acme"
        fields={{}}
        values={{}}
        onChange={vi.fn()}
        error={null}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
