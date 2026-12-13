import { useQuery } from "@tanstack/react-query";
import api from "../../api/api";
import EmptyState from "../../components/EmptyState";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import PageHeader from "../../components/PageHeader";
import { primaryRoleOf } from "../.../lib/staffMapping";

export default function Departments() {
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: api.departments });
  const staffQuery = useQuery({ queryKey: ["staff"], queryFn: () => api.staff.list() });
  const departments = departmentsQuery.data || [];
  const staff = staffQuery.data || [];

  return (
    <div className="page-stack staff-page">
      <PageHeader title="Departments" subtitle="Departments, their subjects and the staff assigned to each." />

      {departmentsQuery.isLoading ? (
        <LoadingSkeleton rows={4} columns={2} />
      ) : departments.length === 0 ? (
        <EmptyState title="No departments available" description="Departments are created by the system administrator." />
      ) : (
        <section className="staff-page__department-grid">
          {departments.map((department) => {
            const members = staff.filter((member) => member.department === department.name);
            return (
              <article key={department.id} className="principal-card staff-page__department-card">
                <div className="principal-card__header">
                  <div>
                    <h3>{department.name}</h3>
                    <p>
                      {department.subjects?.length
                        ? `Subjects: ${department.subjects.map((subject) => subject.name).join(", ")}`
                        : "No subjects listed."}
                    </p>
                  </div>
                </div>
                <div className="staff-page__member-list">
                  {members.length === 0 ? (
                    <p className="form-field__hint">No staff currently assigned to this department.</p>
                  ) : (
                    members.map((member) => (
                      <span key={member.id} className="principal-student-chip">
                        <strong>{member.fullName}</strong>
                        <span>{primaryRoleOf(member)}</span>
                      </span>
                    ))
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}