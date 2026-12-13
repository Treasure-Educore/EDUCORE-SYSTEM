import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { apiErrorMessage } from "../../api/api";
import EmptyState from "../../components/EmptyState";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import Modal from "../../components/Modal";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useParams } from "react-router-dom";
import { canManageStaff } from "../../lib/permissions";
import { administrativeTitles, backendRoleLabel, primaryRoleOf, staffTypeOf, teacherTitles, titleToBackendRole } from "../.../lib/staffMapping";

function ReadOnlyField({ label, value }) {
  return (
    <label className="profile-page__field">
      <span className="profile-page__label">{label}</span>
      <input className="profile-page__input" value={value || "Not available"} readOnly />
    </label>
  );
}

export default function StaffRoles() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const detailQuery = useQuery({ queryKey: ["staff", id], queryFn: () => api.staff.get(id) });
  const streamsQuery = useQuery({ queryKey: ["streams"], queryFn: api.streams });
  const member = detailQuery.data;

  const [open, setOpen] = useState(false);
  const [primaryRole, setPrimaryRole] = useState("Teacher");
  const [classTeacherOf, setClassTeacherOf] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!member) return;
    setPrimaryRole(primaryRoleOf(member));
    setClassTeacherOf(member.classTeacher && member.classTeacher !== "—" ? member.classTeacher : "");
  }, [member]);

  const saveMutation = useMutation({
    mutationFn: (payload) => api.staff.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      setOpen(false);
      setError("");
    },
    onError: (err) => setError(apiErrorMessage(err, "Unable to update roles.")),
  });

  if (!canManageStaff(role)) {
    return (
      <div className="page-stack">
        <EmptyState title="Access denied" description="Only the principal and head teachers can change staff roles." />
      </div>
    );
  }
  if (detailQuery.isLoading) {
    return (
      <div className="page-stack">
        <LoadingSkeleton rows={4} columns={2} />
      </div>
    );
  }
  if (detailQuery.isError || !member) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Role Assignment"
          subtitle="The requested staff member could not be found."
          action={
            <Link to="/principal/staff" className="secondary-button">
              Back to Staff List
            </Link>
          }
        />
        <EmptyState title="Staff record not found" description="Open a valid staff profile and try again." />
      </div>
    );
  }

  const staffType = staffTypeOf(member);
  const titles = staffType === "teacher" ? teacherTitles : administrativeTitles;
  const streams = streamsQuery.data || [];

  function handleSave() {
    setError("");
    if (primaryRole === "Class Teacher" && !classTeacherOf) {
      setError("Pick the class this teacher leads.");
      return;
    }
    saveMutation.mutate({
      role: titleToBackendRole(primaryRole, staffType),
      class_teacher_stream: staffType === "teacher" ? classTeacherOf : "",
      extra: { ...(member.extra || {}), primaryRole },
    });
  }

  return (
    <div className="page-stack student-profile-page">
      <div className="student-profile__breadcrumbs" aria-label="Breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <span>/</span>
        <Link to="/principal/staff">Staff</Link>
        <span>/</span>
        <span>Assign Roles</span>
      </div>

      <PageHeader
        title={`${member.fullName} - Roles`}
        subtitle="Change the job title and class assignment. The title decides what this person can do in the system."
        action={
          <div className="student-profile__actions">
            <Link to={`/principal/staff/${member.id}`} className="secondary-button">
              Back
            </Link>
            <button type="button" className="primary-button" onClick={() => setOpen(true)}>
              Edit Roles
            </button>
          </div>
        }
      />

      <section className="student-profile__summary">
        <article className="student-profile__summary-card">
          <strong>{primaryRoleOf(member)}</strong>
          <span>Job Title</span>
        </article>
        <article className="student-profile__summary-card">
          <strong>{backendRoleLabel[member.role] || member.role}</strong>
          <span>System Access</span>
        </article>
        <article className="student-profile__summary-card">
          <strong>{member.classTeacher && member.classTeacher !== "—" ? member.classTeacher : "None"}</strong>
          <span>Class Teacher Of</span>
        </article>
      </section>

      <section className="student-profile__content">
        <div className="profile-grid">
          <ReadOnlyField label="Name" value={member.fullName} />
          <ReadOnlyField label="Email" value={member.email} />
          <ReadOnlyField label="Staff Type" value={staffType === "teacher" ? "Teacher" : "Administrator"} />
          <ReadOnlyField label="Status" value={member.status} />
        </div>
      </section>

      <Modal
        open={open}
        title="Role Assignment"
        onClose={() => {
          setOpen(false);
          setError("");
        }}
        footer={
          <div className="settings-actions">
            <button type="button" className="secondary-button" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="button" className="primary-button" onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving..." : "Save Roles"}
            </button>
          </div>
        }
      >
        <div className="form-grid">
          <label className="profile-page__field">
            <span className="profile-page__label">Job Title</span>
            <select className="profile-page__input" value={primaryRole} onChange={(event) => setPrimaryRole(event.target.value)}>
              {titles.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          {staffType === "teacher" ? (
            <label className="profile-page__field">
              <span className="profile-page__label">Class Teacher Of</span>
              <select className="profile-page__input" value={classTeacherOf} onChange={(event) => setClassTeacherOf(event.target.value)}>
                <option value="">None</option>
                {streams.map((stream) => (
                  <option key={stream.id} value={stream.display_name}>
                    {stream.display_name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        {error ? <div className="staff-form__notice staff-form__notice--error">{error}</div> : null}
      </Modal>
    </div>
  );
}