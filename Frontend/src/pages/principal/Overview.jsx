import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { apiErrorMessage } from "../../api/api";
import EmptyState from "../../components/EmptyState";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import PrincipalChartCard from "../../components/principal/PrincipalChartCard";
import PrincipalStatCard from "../../components/principal/PrincipalStatCard";
import { useAuth } from "../../context/AuthContext";
import { countBy, recentStudents } from "../../lib/dashboardView";
import { principalDashboardShortcuts } from "../../data/principalNavigation";

const accents = ["blue", "emerald", "gold", "violet"];

export default function Overview() {
  const { role } = useAuth();
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });
  const students = useQuery({ queryKey: ["students"], queryFn: () => api.students.list() });

  const metrics = dashboard.data?.metrics || [];
  const announcements = dashboard.data?.announcements || [];
  const studentList = students.data || [];
  const byClass = countBy(studentList, (student) => String(student.stream || "").split(" ")[0]).sort((a, b) => a.label.localeCompare(b.label));
  const byStatus = countBy(studentList, (student) => student.status);
  const recent = recentStudents(studentList, 6);

  if (dashboard.isError) {
    return (
      <div className="principal-page">
        <EmptyState title="Unable to load the overview" description={apiErrorMessage(dashboard.error)} />
      </div>
    );
  }

  return (
    <div className="principal-page">
      <section className="principal-hero">
        <div>
          <p className="principal-hero__eyebrow">School Administration</p>
          <h2>School-wide operations at a glance</h2>
          <p className="principal-hero__copy">
            Monitor learners, staff, classes and announcements from one central place.
          </p>
        </div>
        <div className="principal-hero__panel">
          <strong>System status</strong>
          <span>Connected to the school database</span>
        </div>
      </section>

      <section className="principal-stat-grid">
        {dashboard.isLoading ? (
          <LoadingSkeleton rows={2} columns={3} />
        ) : (
          metrics.map((metric, index) => (
            <PrincipalStatCard
              key={metric.label}
              title={metric.label}
              value={typeof metric.value === "number" ? metric.value.toLocaleString() : metric.value}
              delta={metric.trend}
              note=""
              accent={accents[index % accents.length]}
            />
          ))
        )}
      </section>

      <section className="principal-grid">
        <article className="principal-card">
          <div className="principal-card__header">
            <div>
              <h3>Latest Announcements</h3>
              <p>Communication broadcast across the school.</p>
            </div>
          </div>
          <div className="principal-announcement-list">
            {announcements.length === 0 ? (
              <p>No announcements yet.</p>
            ) : (
              announcements.map((announcement) => (
                <div className="principal-announcement-item" key={announcement.id || announcement.title}>
                  <strong>{announcement.title}</strong>
                  <p>{announcement.message || announcement.content}</p>
                </div>
              ))
            )}
          </div>
        </article>

        <article className="principal-card">
          <div className="principal-card__header">
            <div>
              <h3>Recently Registered Students</h3>
              <p>Fresh admissions to the school register.</p>
            </div>
          </div>
          {students.isLoading ? (
            <LoadingSkeleton rows={2} columns={3} />
          ) : recent.length === 0 ? (
            <p>No students registered yet.</p>
          ) : (
            <div className="principal-student-strip">
              {recent.map((student) => (
                <div className="principal-student-chip" key={student.id}>
                  <strong>{student.fullName}</strong>
                  <span>{student.studentNumber}</span>
                  <small>{student.stream || "Unassigned"}</small>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="principal-actions">
        {principalDashboardShortcuts.filter((action) => !action.accessRoles || action.accessRoles.includes(role)).map((action) => (
          <Link key={action.label} to={action.path} className="principal-action-card">
            <span className="principal-action-card__icon" aria-hidden="true">
              <action.icon />
            </span>
            <strong>{action.label}</strong>
            <span>Open workspace</span>
          </Link>
        ))}
      </section>

      {studentList.length > 0 ? (
        <section className="principal-analytics">
          <PrincipalChartCard title="Students by Class" subtitle="Current enrolment per class level" type="bar" data={byClass} />
          <PrincipalChartCard title="Students by Status" subtitle="Active and inactive learners" type="donut" data={byStatus} />
        </section>
      ) : null}
    </div>
  );
}