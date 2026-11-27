import { useSearchParams } from "react-router-dom";

export default function useProjectId() {
    const [params] = useSearchParams();
    return params.get("projectId");
}
