import type { ImportFields } from "@kaneo/plugin-sdk";
import { CircleAlert } from "lucide-react";
import { ConnectFieldRow } from "@/components/import/connect-forms/connect-field-row";
import { fieldDescribedBy } from "@/components/import/connect-forms/field-ids";
import { SecretInput } from "@/components/import/connect-forms/secret-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";

type PluginConnectFormProps = {
  pluginId: string;
  fields: ImportFields;
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  error: string | null;
};

export function PluginConnectForm({
  pluginId,
  fields,
  values,
  onChange,
  error,
}: PluginConnectFormProps) {
  const entries = Object.entries(fields);

  return (
    <>
      {entries.length > 0 ? (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {entries.map(([key, field]) => {
            const id = `import-${pluginId}-${key}`;
            const value = values[key] ?? "";
            const update = (next: string) =>
              onChange({ ...values, [key]: next });
            // A blank text field falls back to its default on the server.
            const placeholder =
              field.placeholder ??
              (field.type === "text" ? field.default : undefined);

            return (
              <ConnectFieldRow
                key={key}
                id={id}
                labelFor={id}
                label={field.label}
                description={field.description ?? null}
              >
                {field.type === "secret" ? (
                  <SecretInput
                    id={id}
                    label={field.label}
                    value={value}
                    onValueChange={update}
                    placeholder={placeholder}
                  />
                ) : (
                  <Input
                    id={id}
                    value={value}
                    onChange={(event) => update(event.target.value)}
                    placeholder={placeholder}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-describedby={fieldDescribedBy(id, false)}
                  />
                )}
              </ConnectFieldRow>
            );
          })}
        </div>
      ) : null}
      {error ? (
        <Alert variant="error">
          <CircleAlert aria-hidden="true" />
          <AlertDescription className="text-foreground">
            {error}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
