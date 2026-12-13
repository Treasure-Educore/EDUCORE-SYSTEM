import { useQuery } from "@tanstack/react-query";
import api from "../api/api";
import DataTable from "../components/DataTable";
import PageHeader from "../components/PageHeader";

export default function Classes() {
  const streamsQuery = useQuery({ queryKey: ["streams"], queryFn: api.streams });
  const studentsQuery = useQuery({ queryKey: ["students"], queryFn: () => api.students.list() });
  const staffQuery = useQuery({ queryKey: ["staff"], queryFn: () => api.staff.list(), retry: false });

  const students = studentsQuery.data || [];
  const staff = staffQuery.data || [];

  const rows = (streamsQuery.data || []).map((stream) => {
    const inClass = students.filter((student) => student.stream === stream.display_name || student.streamId === stream.id);
    const teacher = staff.find((member) => member.classTeacher === stream.display_name);
    return {
      id: stream.id,
      className: stream.display_name,
      teacher: teacher ? teacher.fullName : "Not assigned",
      students: inClass.filter((student) => student.status === "Active").length,
      year: stream.academic_year,
    };
  });

  const columns = [
    { key: "className", label: "Class", sortable: true },
    { key: "teacher", label: "Class Teacher", sortable: true },
    { key: "students", label: "Active Students", sortable: true },
    { key: "year", label: "Academic Year", sortable: true },
  ];

  return (
    <div className="page-stack">
      <PageHeader title="Classes" subtitle="Classes and streams with their enrolment and class teachers." />
      <DataTable
        title="Class Overview"
        description="Enrolment is counted from active students."
        columns={columns}
        data={rows}
        loading={streamsQuery.isLoading}
        searchPlaceholder="Search classes..."
      />
    </div>
  );
}