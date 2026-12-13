import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api, { apiErrorMessage } from "../../api/api";
import EmptyState from "../../components/EmptyState";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { canManageStaff } from "../../lib/permissions";
import { initials, nameParts, primaryRoleOf, staffTypeOf } from "../.../lib/staffMapping";

function ReadOnlyField({ label, value }) {
  return (
    <label className="profile-page__field">
      <span className="profile-page__label">{label}</span>
      <input className="profile-page__input" value={value || "Not available"} readOnly />
    </label>
  );
}

export default function StaffDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const canManage = canManageStaff(role);

  const staffQuery = useQuery({ queryKey: ["staff", id], queryFn: () => api.staff.get(id), retry: false });
  const subjectsQuery = useQuery({ queryKey: ["subjects"], queryFn: api.subjects });
  const member = staffQuery.data;

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["staff"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  }

  const toggle = useMutation({
    mutationFn: () => api.staff.update(id, { status: member.status === "Active" ? "Inactive" : "Active" }),
    onSuccess: refresh,
    onError: (error) => window.alert(apiErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: () => api.staff.remove(id),
    onSuccess: () => {
      refresh();
      navigate("/principal/staff", { replace: true, state: { flash: "Staff record deleted." } });
    },
    onError: (error) => window.alert(apiErrorMessage(error)),
  });

  if (staffQuery.isLoading) {
    return (
      <div className="page-stack">
        <PageHeader title="Staff Profile" subtitle="Loading..." />
        <LoadingSkeleton rows={3} columns={3} />
      </div>
    );
  }

  if (staffQuery.isError || !member) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Staff Profile"
          subtitle="The requested staff member could not be found."
          action={
            <Link to="/principal/staff" className="secondary-button">
              Back to Staff List
            </Link>
          }
        />
        <EmptyState title="Staff record not found" description={apiErrorMessage(staffQuery.error, "Use the staff directory to open an available record.")} />
      </div>
    );
  }

  const extra = member.extra || {};
  const { firstName, lastName } = nameParts(member.fullName);
  const staffType = staffTypeOf(member);
  const subjectNames = (subjectsQuery.data || []).filter((subject) => member.subjectIds.includes(subject.id)).map((subject) => subject.name);
  const flash = location.state?.flash;

  return (
    <div className="page-stack student-profile-page">
      <div className="student-profile__breadcrumbs" aria-label="Breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <span>/</span>
        <Link to="/principal/staff">Staff</Link>
        <span>/</span>
        <span>Staff Profile</span>
      </div>

      <PageHeader
        title={member.fullName}
        subtitle={primaryRoleOf(member)}
        action={
          <div className="student-profile__actions">
            <button type="button" className="secondary-button" onClick={() => navigate("/principal/staff")}>
              Back
            </button>
            <button type="button" className="secondary-button" onClick={() => window.print()}>
              Print
            </button>
            {canManage ? (
              <>
                <Link to={`/principal/staff/${member.id}/edit`} className="primary-button">
                  Edit
                </Link>
                <Link to={`/principal/staff/${member.id}/roles`} className="secondary-button">
                  Assign Role
                </Link>
                <button type="button" className="secondary-button" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
                  {member.status === "Active" ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => window.confirm(`Delete ${member.fullName}? Their login account will be removed too.`) && remove.mutate()}
                >
                  Delete
                </button>
              </>
            ) : null}
          </div>
        }
      />

      {flash ? <div className="staff-form__notice staff-form__notice--success">{flash}</div> : null}

      <section className="student-profile__summary">
        <article className="student-profile__summary-card">
          <strong>{member.status}</strong>
          <span>Status</span>
        </article>
        <article className="student-profile__summary-card">
          <strong>{member.department || "Unassigned"}</strong>
          <span>Department</span>
        </article>
        <article className="student-profile__summary-card">
          <strong>{staffType === "teacher" ? "Teaching Staff" : "Administrator"}</strong>
          <span>Staff Type</span>
        </article>
      </section>

      <section className="student-profile__content">
        <div className="profile-panel__photo">
          <div className="profile-photo" aria-hidden="true">
            {extra.profilePhoto ? <img src={extra.profilePhoto} alt={member.fullName} /> : initials(member.fullName)}
          </div>
          <span>Profile Photo</span>
        </div>

        <div className="profile-grid">
          <ReadOnlyField label="First Name" value={firstName} />
          <ReadOnlyField label="Last Name" value={lastName} />
          <ReadOnlyField label="Gender" value={member.gender} />
          <ReadOnlyField label="Date of Birth" value={extra.dateOfBirth} />
          <ReadOnlyField label="National ID" value={extra.nationalId} />
          <ReadOnlyField label="Phone Number" value={member.phone} />
          <ReadOnlyField label="Email" value={member.email} />
          <ReadOnlyField label="Address" value={extra.address} />
          <ReadOnlyField label="Date of Employment" value={extra.dateOfEmployment} />
        </div>

        <div className="profile-grid">
          <ReadOnlyField label="Job Title" value={primaryRoleOf(member)} />
          <ReadOnlyField label="Additional Roles" value={(extra.additionalRoles || []).join(", ") || "None"} />
          <ReadOnlyField label="Department" value={member.department} />
          <ReadOnlyField label="Qualification" value={extra.qualification} />
          <ReadOnlyField label="Class Teacher Of" value={member.classTeacher && member.classTeacher !== "—" ? member.classTeacher : "Not assigned"} />
          <ReadOnlyField label="Status" value={member.status} />
        </div>

        {staffType === "teacher" ? (
          <div className="profile-grid">
            <ReadOnlyField label="Subjects Taught" value={subjectNames.join(", ") || "None assigned"} />
          </div>
        ) : (
          <div className="profile-grid">
            <ReadOnlyField label="Position" value={extra.position} />
          </div>
        )}
      </section>
    </div>
  );
}