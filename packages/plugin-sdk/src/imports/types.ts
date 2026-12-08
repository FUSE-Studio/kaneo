import type {
  BooleanSetting,
  SecretSetting,
  SelectSetting,
  SettingsValues,
  TextSetting,
} from "../settings/types.js";

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export type ImportedPriority =
  | "no-priority"
  | "low"
  | "medium"
  | "high"
  | "urgent";

export type ImportedColumn = {
  key: string;
  name: string;
  isFinal: boolean;
};

export type ImportedLabel = {
  key: string;
  name: string;
  color: string;
};

export type ImportedPerson = {
  /** The person's ID in the source. Matches a `SourcePerson.key` from `listPeople`. */
  key?: string;
  name?: string;
  email?: string;
};

export type ImportedComment = {
  author: ImportedPerson;
  body: string;
  createdAt?: string;
};

export type ImportedTask = {
  key: string;
  number?: number;
  columnKey: string | null;
  archived?: boolean;
  title: string;
  description: string;
  priority: ImportedPriority;
  startDate?: string;
  dueDate?: string;
  createdAt?: string;
  /** Who created the task in the source. Kaneo shows this name on the task's "created" activity. */
  creator?: ImportedPerson;
  assignee?: ImportedPerson;
  labelKeys: string[];
  comments: ImportedComment[];
  attachments?: ImportedAttachment[];
};

/**
 * A file on a task. Kaneo copies it into its own storage when it can, and links
 * to `url` when it can't: storage isn't set up, the file is too large, or the
 * download fails.
 */
export type ImportedAttachment = {
  name: string;
  mimeType?: string;
  size?: number;
  /** A link to the original, used when the file is not copied. */
  url?: string;
  /** Text in the task description, such as an inline image's URL, to replace with the copied file's URL. */
  replaces?: string;
  /**
   * Downloads the file. Kaneo calls it while saving the project and aborts
   * `signal` when the file takes too long or the import stops. Omit it for
   * files that are only links.
   */
  download?(options: { signal: AbortSignal }): Promise<Response>;
};

export type ImportedRelationType = "subtask" | "blocks" | "related";

export type ImportedRelation = {
  sourceKey: string;
  targetKey: string;
  type: ImportedRelationType;
};

export type ImportedProject = {
  name: string;
  key?: string;
  description?: string;
  columns: ImportedColumn[];
  labels: ImportedLabel[];
  tasks: ImportedTask[];
  relations: ImportedRelation[];
  warnings: string[];
};

/** Someone who can appear in the selected projects, for matching to workspace members before the import. */
export type SourcePerson = {
  key: string;
  name?: string;
  email?: string;
};

export type SourceProject = {
  id: string;
  name: string;
  detail?: string;
};

export type ImportChoiceValues = Readonly<Record<string, unknown>>;

export type ReadProjectOptions<Choices = ImportChoiceValues> = {
  includeComments: boolean;
  /** The values of the source's `choices`, with defaults filled in. */
  choices: Choices;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
};

export type ImportSource<Choices = ImportChoiceValues> = {
  listProjects(): Promise<SourceProject[]>;
  /**
   * Optional: the people who appear in these projects (assignees, creators,
   * comment authors), so the person importing can match them to members.
   * `choices` are the import's choices, as `readProject` receives them.
   */
  listPeople?(
    projectIds: readonly string[],
    options: { choices: Choices; signal?: AbortSignal },
  ): Promise<SourcePerson[]>;
  readProject(
    projectId: string,
    options: ReadProjectOptions<Choices>,
  ): Promise<ImportedProject>;
};

export type ImportConnectOptions = {
  /** Use this for every request: Kaneo blocks private addresses and enforces the import's timeout. */
  fetch: FetchLike;
  signal: AbortSignal;
};

export type ImportField = TextSetting | SecretSetting;

export type ImportFields = Readonly<Record<string, ImportField>>;

/** A choice about what one import brings over, shown next to the project list. */
export type ImportChoice = BooleanSetting | SelectSetting;

export type ImportChoices = Readonly<Record<string, ImportChoice>>;

export type ImportUnit = "project" | "board" | "team";

export type ImportSourceConfig<
  Fields extends ImportFields,
  Choices extends ImportChoices = Record<never, ImportChoice>,
> = {
  name: string;
  description?: string;
  intro?: string;
  unit?: ImportUnit;
  fields: Fields;
  /** Per-import choices, such as whether to include completed tasks. */
  choices?: Choices;
  credentialHint?: string;
  connect(
    credentials: SettingsValues<Fields>,
    options: ImportConnectOptions,
  ):
    | ImportSource<SettingsValues<Choices>>
    | Promise<ImportSource<SettingsValues<Choices>>>;
};
