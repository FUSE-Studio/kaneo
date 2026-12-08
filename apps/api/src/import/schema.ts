import { z } from "../openapi";
import { MAX_IMPORT_PEOPLE } from "./people/max-import-people";

const NEVER_STORED = "Used only for this import and never stored or logged.";

function sourceUrl(
  description: string,
  example = "https://planka.example.com",
) {
  return z.string().trim().min(1).max(2048).openapi({ description, example });
}

function secret(description: string) {
  return z
    .string()
    .trim()
    .min(1)
    .max(4096)
    .openapi({ description: `${description} ${NEVER_STORED}` });
}

const plankaConnection = z
  .object({
    source: z.literal("planka"),
    url: sourceUrl("Address of the PLANKA instance."),
    apiKey: secret(
      "A PLANKA API key. Send it, or username and password.",
    ).optional(),
    username: z.string().trim().min(1).max(256).optional().openapi({
      description:
        "Username or email of a PLANKA account, used with password when no API key is sent.",
    }),
    password: z
      .string()
      .min(1)
      .max(4096)
      .optional()
      .openapi({
        description: `Password of that PLANKA account. ${NEVER_STORED}`,
      }),
  })
  .refine(
    (connection) =>
      Boolean(connection.apiKey) ||
      Boolean(connection.username && connection.password),
    {
      message: "Enter a PLANKA API key, or a username and password",
      path: ["apiKey"],
    },
  )
  .openapi("PlankaImportConnection");

const planeConnection = z
  .object({
    source: z.literal("plane"),
    url: sourceUrl(
      "Address of the Plane instance, e.g. https://app.plane.so for Plane Cloud.",
    ),
    apiKey: secret("A Plane personal access token."),
    workspaceSlug: z.string().trim().min(1).max(256).optional().openapi({
      description:
        "Slug of the Plane workspace to read. Optional when the URL already names it.",
    }),
  })
  .openapi("PlaneImportConnection");

const linearConnection = z
  .object({
    source: z.literal("linear"),
    apiKey: secret("A Linear personal API key."),
  })
  .openapi("LinearImportConnection");

const jiraConnection = z
  .object({
    source: z.literal("jira"),
    url: sourceUrl(
      "Address of the Jira site, e.g. https://your-site.atlassian.net for Jira Cloud, or your own domain for Jira Data Center.",
      "https://your-site.atlassian.net",
    ),
    email: z.string().trim().min(1).max(320).optional().openapi({
      description:
        "Email of the Atlassian account the API token belongs to. Required for Jira Cloud; leave it out for Jira Data Center.",
    }),
    apiToken: secret(
      "A Jira Cloud API token, sent with email, or a Jira Data Center personal access token, sent without email.",
    ),
  })
  .openapi("JiraImportConnection");

const trelloConnection = z
  .object({
    source: z.literal("trello"),
    token: secret("A Trello token authorized for this Kaneo instance."),
    apiKey: z.string().trim().min(1).max(256).optional().openapi({
      description:
        "Trello API key, a public app identifier. Defaults to the server's TRELLO_API_KEY.",
    }),
  })
  .openapi("TrelloImportConnection");

const kaneoConnection = z
  .object({
    source: z.literal("kaneo"),
    url: sourceUrl("Address of the Kaneo instance to import from."),
    apiKey: secret("An API key from that Kaneo instance."),
  })
  .openapi("KaneoImportConnection");

const pluginConnection = z
  .object({
    source: z.literal("plugin"),
    pluginId: z.string().trim().min(1).max(64).openapi({
      description:
        "ID of a plugin that adds an import source, from listPlugins. The plugin must be on in the workspace.",
    }),
    credentials: z
      .record(z.string(), z.string().max(4096))
      .default({})
      .openapi({
        description: `Values for the fields of the plugin's import source, keyed by field name. ${NEVER_STORED}`,
      }),
  })
  .openapi("PluginImportConnection");

export const importConnectionSchema = z
  .discriminatedUnion("source", [
    plankaConnection,
    planeConnection,
    linearConnection,
    jiraConnection,
    trelloConnection,
    kaneoConnection,
    pluginConnection,
  ])
  .openapi("ImportConnection", {
    description: `Where to import from and how to sign in. Credentials are used only for this request and the import it starts; they are never stored, logged, or returned.`,
  });

export type ImportConnectionInput = z.infer<typeof importConnectionSchema>;

export type PluginImportConnectionInput = Extract<
  ImportConnectionInput,
  { source: "plugin" }
>;

export type BuiltInImportConnectionInput = Exclude<
  ImportConnectionInput,
  PluginImportConnectionInput
>;

export const listImportSourceProjectsBody = z.object({
  workspaceId: z.string().min(1),
  connection: importConnectionSchema,
});

const projectIdsSchema = z
  .array(z.string().trim().min(1).max(512))
  .min(1)
  .max(50)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Project IDs must be unique",
  })
  .openapi({
    description:
      "Source project IDs from listImportSourceProjects, imported in this order.",
  });

const targetsSchema = z
  .record(z.string().trim().min(1).max(512), z.string().min(1).max(64))
  .default({})
  .openapi({
    description:
      "Existing projects in this workspace to import selected source projects into, keyed by source project ID. Several source projects may share a target. A selected project without an entry becomes a new project. Needs project:update, task:create and label:create.",
  });

const choicesSchema = z
  .record(z.string(), z.union([z.string().max(256), z.boolean()]))
  .default({})
  .openapi({
    description:
      "Values for the choices a plugin import source declares, keyed by choice. Choices left out use their defaults. Built-in sources have no choices.",
  });

const personLinkSchema = z
  .object({
    key: z.string().min(1).max(512).optional(),
    name: z.string().max(256).optional(),
    email: z.string().max(320).optional(),
    userId: z.string().min(1).max(64).nullable().openapi({
      description:
        "The workspace member this person is, or null to link nobody.",
    }),
  })
  .openapi("ImportPersonLink");

export const startImportRunBody = z.object({
  workspaceId: z.string().min(1),
  connection: importConnectionSchema,
  projectIds: projectIdsSchema,
  includeComments: z.boolean().default(true).openapi({
    description: "Import task comments too. Defaults to true.",
  }),
  choices: choicesSchema,
  targets: targetsSchema,
  linkPeople: z.boolean().default(true).openapi({
    description:
      "Credit task creators and comment authors who match a workspace member, by email or else by a unique name, to that member. When false, nobody is matched automatically: they are named, and their comments belong to the importer, except people linked in people. Assignees are always matched. Defaults to true.",
  }),
  people: z.array(personLinkSchema).max(MAX_IMPORT_PEOPLE).default([]).openapi({
    description:
      "Matches chosen in the match-people step, from listImportPeople. They apply to assignees, creators and comment authors and win over automatic matching.",
  }),
});

export const listImportPeopleBody = z.object({
  workspaceId: z.string().min(1),
  connection: importConnectionSchema,
  projectIds: projectIdsSchema,
  targets: targetsSchema,
  choices: choicesSchema,
});

export const workspaceIdParam = z.object({ workspaceId: z.string() });

export const importRunParam = z.object({
  workspaceId: z.string(),
  runId: z.string(),
});
