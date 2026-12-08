import type {
  ImportedProject,
  ImportSource,
  SourcePerson,
  SourceProject,
} from "@kaneo/importers";
import { z } from "zod";
import { PluginOutputError } from "./plugin-output-error";

const MAX_SOURCE_PROJECTS = 10_000;
const MAX_SOURCE_PEOPLE = 50_000;

const optionalText = (max: number) => z.string().max(max).optional();

const sourceProjectsSchema = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(512),
      name: z.string().max(512),
      detail: optionalText(512),
    }),
  )
  .max(MAX_SOURCE_PROJECTS);

const sourcePeopleSchema = z
  .array(
    z.object({
      key: z.string().trim().min(1).max(512),
      name: optionalText(256),
      email: optionalText(320),
    }),
  )
  .max(MAX_SOURCE_PEOPLE);

function parse<T>(
  schema: z.ZodType<T>,
  value: unknown,
  pluginName: string,
  what: string,
): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  const path = issue?.path.length ? ` at ${issue.path.join(".")}` : "";
  throw new PluginOutputError(
    `The ${pluginName} plugin sent ${what} Kaneo could not use${path}: ${issue?.message ?? "invalid value"}.`,
  );
}

function checkTaskKeys(project: ImportedProject, pluginName: string): void {
  if (!project || !Array.isArray(project.tasks)) {
    throw new PluginOutputError(
      `The ${pluginName} plugin sent a project without a task list.`,
    );
  }
  const seen = new Set<string>();
  for (const task of project.tasks) {
    const key: unknown = task?.key;
    if (typeof key !== "string" || key === "") {
      throw new PluginOutputError(
        `The ${pluginName} plugin sent a task without a text key.`,
      );
    }
    if (seen.has(key)) {
      throw new PluginOutputError(
        `The ${pluginName} plugin sent two tasks with the key "${key.slice(0, 100)}".`,
      );
    }
    seen.add(key);
  }
}

/**
 * Wraps a plugin's source so what it returns is checked before Kaneo uses it.
 * Plugins are third-party code, and their types are not enforced at runtime.
 */
export function checkPluginSource(
  source: ImportSource,
  pluginName: string,
): ImportSource {
  const { listPeople } = source;
  return {
    listProjects: async (): Promise<SourceProject[]> =>
      parse(
        sourceProjectsSchema,
        await source.listProjects(),
        pluginName,
        "a project list",
      ),
    ...(listPeople
      ? {
          listPeople: async (projectIds, options): Promise<SourcePerson[]> =>
            parse(
              sourcePeopleSchema,
              await listPeople.call(source, projectIds, options),
              pluginName,
              "a people list",
            ),
        }
      : {}),
    readProject: async (projectId, options) => {
      const project = await source.readProject(projectId, options);
      checkTaskKeys(project, pluginName);
      return project;
    },
  };
}
