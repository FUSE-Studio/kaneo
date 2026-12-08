import { client } from "@kaneo/libs";
import type { InferRequestType, InferResponseType } from "hono";
import { HttpError } from "@/lib/http-error";

export type ListImportPeopleRequest = InferRequestType<
  (typeof client)["import"]["people"]["$post"]
>["json"];

export type ListImportPeopleResponse = InferResponseType<
  (typeof client)["import"]["people"]["$post"],
  200
>;

export type ImportPerson = ListImportPeopleResponse["people"][number];

export type ImportMember = ListImportPeopleResponse["members"][number];

async function listImportPeople(
  data: ListImportPeopleRequest,
): Promise<ListImportPeopleResponse> {
  const response = await client.import.people.$post({ json: data });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listImportPeople;
