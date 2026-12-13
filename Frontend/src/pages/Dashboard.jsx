import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { apiErrorMessage } from "../api/api";
import DashboardCard from "../components/DashboardCard";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { metricToCard, recentStudents, studentRow } from "../lib/dashboardView";
import { canRegisterStudents } from "../lib/permissions";

const columns = [
  { key: "id", label: "Student ID", sortable: true },
  { key: "name", label: "Student", sortable: true },
  { key: "className", label: "Class", sortable: true },
  { key: "guardian", label: "Guardian", sortable: true },
  { key: "status", label: "Status", sortable: true },
];

export default function Dashboard() {
  const { role, user } = useAuth();
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });
  const students = useQuery({ queryKey: ["students"], queryFn: () => api.students.list() });

  const cards = (dashboard.data?.metrics || []).map(metricToCard);
  const announcements = dashboard.data?.announcements || [];
  const rows = recentStudents(students.data || []).map(studentRow);

  return (
    <div className="page-stack">
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back${user?.name ? `, ${user.name}` : ""}. Here is how the school is doing today.`}
        action={
          canRegisterStudents(role) ? (
            <Link className="primary-button" to="/principal/students/registration">
              Add Student
            </Link>
          ) : null
        }
      />

      {dashboard.isError ? (
        <EmptyState title="Could not load the dashboard" description={apiErrorMessage(dashboard.error)} />
      ) : (
        <section className="stats-grid">
          {dashboard.isLoading ? <LoadingSkeleton rows={1} columns={4} /> : cards.map((card) => <DashboardCard key={card.title} {...card} />)}
        </section>
      )}

      <section className="dashboard-grid">
        <DataTable
          title="Recent Students"
          description="The most recently registered learners."
          columns={columns}
          data={rows}
          loading={students.isLoading}
          searchPlaceholder="Search students..."
          emptyTitle={students.isError ? "Could not load students" : "No students yet"}
          emptyDescription={students.isError ? apiErrorMessage(students.error) : "Registered students will appear here."}
        />

        <aside className="panel-card">
          <div className="panel-card__header">
            <h3>Announcements</h3>
            <span>Latest</span>
          </div>
          <div className="activity-list">
            {announcements.length === 0 ? (
              <p>No announcements yet.</p>
            ) : (
              announcements.map((item) => (
                <article className="activity-item" key={item.id || item.title}>
                  <strong>{item.title}</strong>
                  <p>{item.message || item.content}</p>
                  <span>{item.date}</span>
                </article>
              ))
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}