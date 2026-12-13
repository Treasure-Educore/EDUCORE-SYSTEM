import { useQuery } from "@tanstack/react-query";
import api from "../api/api";
import DataTable from "../components/DataTable";
import PageHeader from "../components/PageHeader";

const columns = [
  { key: "code", label: "Code", sortable: true },
  { key: "name", label: "Subject", sortable: true },
  { key: "department", label: "Department", sortable: true },
];

export default function Subjects() {
  const subjectsQuery = useQuery({ queryKey: ["subjects"], queryFn: api.subjects });
  const rows = (subjectsQuery.data || []).map((subject) => ({
    id: subject.id,
    code: subject.code || "—",
    name: subject.name,
    department: subject.department_name || "—",
  }));

  return (
    <div className="page-stack">
      <PageHeader title="Subjects" subtitle="Subjects taught at the school, grouped by department." />
      <DataTable title="Subject List" description="Search and sort subjects." columns={columns} data={rows} loading={subjectsQuery.isLoading} searchPlaceholder="Search subjects..." />
    </div>
  );
}