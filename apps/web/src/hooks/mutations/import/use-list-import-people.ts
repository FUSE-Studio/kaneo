import { useMutation } from "@tanstack/react-query";
import listImportPeople, {
  type ListImportPeopleRequest,
} from "@/fetchers/import/list-import-people";

function useListImportPeople() {
  return useMutation({
    mutationFn: (data: ListImportPeopleRequest) => listImportPeople(data),
    gcTime: 0,
  });
}

export default useListImportPeople;
