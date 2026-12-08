import type { ImportedComment, ImportedPerson } from "@kaneo/importers";
import type db from "../../database";
import { activityTable } from "../../database/schema";
import { chunk } from "./chunk";
import { importPersonName } from "./import-person-name";
import { parseImportDate } from "./plan-import-tasks";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type TaskComments = { id: string; comments: readonly ImportedComment[] };

export async function writeImportComments(
  tx: Transaction,
  {
    tasks,
    importedBy,
    source,
    now,
    resolveAuthor = () => null,
  }: {
    tasks: readonly TaskComments[];
    importedBy: string;
    source: string;
    now: Date;
    resolveAuthor?: (person: ImportedPerson) => string | null;
  },
): Promise<number> {
  const rows = tasks.flatMap(({ id: taskId, comments }) =>
    comments
      .filter((comment) => comment.body.trim())
      .map((comment) => {
        // A matched author owns the comment; externalSource still marks it
        // as imported, and eventData says who imported it.
        const authorId = resolveAuthor(comment.author);
        return {
          taskId,
          type: "comment",
          userId: authorId ?? importedBy,
          content: comment.body,
          eventData: { importedBy },
          externalUserName: authorId
            ? null
            : (importPersonName(comment.author) ?? "Unknown user"),
          externalSource: source,
          createdAt: parseImportDate(comment.createdAt) ?? now,
        };
      }),
  );

  for (const batch of chunk(rows)) {
    await tx.insert(activityTable).values(batch);
  }

  return rows.length;
}
