import { sanitizeImportMessage } from "./describe-import-error";

export type PluginErrorDetails = {
  name: string;
  message: string | null;
  stack: string[];
};

const MAX_STACK_FRAMES = 10;

/**
 * What to log about a plugin's failure: the error's name, its message with
 * credentials redacted, and the stack frames without the message line.
 */
export function pluginErrorDetails(
  error: unknown,
  secrets: readonly string[],
): PluginErrorDetails {
  if (!(error instanceof Error)) {
    return { name: typeof error, message: null, stack: [] };
  }
  return {
    name: error.name,
    message: sanitizeImportMessage(error.message, secrets),
    stack: (error.stack ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("at "))
      .slice(0, MAX_STACK_FRAMES),
  };
}
