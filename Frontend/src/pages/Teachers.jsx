import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { staffTypeOf } from ".../lib/staffMapping";

const allowed = ["principal", "head-teacher", "dos", "non-teaching-staff"];

export default function Teachers() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const staffQuery = useQuery({ queryKey: ["staff"], queryFn: () => api.staff.list(), enabled: allowed.includes(role) });

  if (!allowed.includes(role)) {
    return (
      <div className="page-stack">
        <EmptyState title="Access denied" description="Only administrators, DOS, principals, and head teachers can view the teacher list." />
      </div>
    );
  }

  const teachers = (staffQuery.data || [])
    .filter((member) => staffTypeOf(member) === "teacher")
    .map((member) => ({
      id: member.id,
      name: member.fullName,
      subjects: (member.subjects || []).join(", ") || "Not assigned",
      classTeacher: member.classTeacher && member.classTeacher !== "—" ? member.classTeacher : "None",
      department: member.department || "—",
      status: member.status,
    }));

  const columns = [
    { key: "name", label: "Teacher", sortable: true },
    { key: "subjects", label: "Subjects", sortable: true },
    { key: "department", label: "Department", sortable: true },
    { key: "classTeacher", label: "Class Teacher Of", sortable: true },
    { key: "status", label: "Status", sortable: true },
  ];

  return (
    <div className="page-stack">
      <PageHeader title="Teachers" subtitle="Teaching staff, their subjects and class assignments. Staff are added under Staff." />
      <section className="stats-grid">
        <article className="stat-card card--blue">
          <strong className="stat-card__value">{teachers.length}</strong>
          <p className="stat-card__title">Total Teachers</p>
          <span className="stat-card__subtitle">Staff directory</span>
        </article>
      </section>
      <DataTable
        title="Teacher List"
        description="Search and sort teaching staff."
        columns={columns}
        data={teachers}
        loading={staffQuery.isLoading}
        searchPlaceholder="Search teachers..."
        onView={role === "principal" || role === "head-teacher" ? (row) => navigate(`/principal/staff/${row.id}`) : undefined}
      />
    </div>
  );
}