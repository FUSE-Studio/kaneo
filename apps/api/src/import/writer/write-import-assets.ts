import type db from "../../database";
import { assetTable } from "../../database/schema";
import type { ImportedAsset } from "../attachments/staged-attachments";
import { chunk } from "./chunk";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function writeImportAssets(
  tx: Transaction,
  {
    workspaceId,
    projectId,
    createdBy,
    assets,
  }: {
    workspaceId: string;
    projectId: string;
    createdBy: string;
    assets: readonly ImportedAsset[];
  },
): Promise<void> {
  for (const batch of chunk(assets)) {
    await tx.insert(assetTable).values(
      batch.map((asset) => ({
        id: asset.id,
        workspaceId,
        projectId,
        taskId: asset.taskId,
        objectKey: asset.objectKey,
        filename: asset.filename,
        mimeType: asset.mimeType,
        size: asset.size,
        kind: asset.kind,
        surface: "description",
        createdBy,
      })),
    );
  }
}
