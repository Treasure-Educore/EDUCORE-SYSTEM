import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import api, { apiErrorMessage } from "../../api/api";
import EmptyState from "../../components/EmptyState";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { canManageStaff } from "../../lib/permissions";
import { initials, primaryRoleOf, staffTypeOf } from "../.../lib/staffMapping";

export default function StaffList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const canManage = canManageStaff(role);
  const staffQuery = useQuery({ queryKey: ["staff"], queryFn: () => api.staff.list() });
  const staff = staffQuery.data || [];

  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [notice, setNotice] = useState(null);

  const departmentOptions = useMemo(() => ["all", ...new Set(staff.map((member) => member.department).filter(Boolean))], [staff]);

  const filteredStaff = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return staff.filter((member) => {
      const matchesQuery =
        !normalized ||
        [member.fullName, member.email, member.department, primaryRoleOf(member), member.phone].some((value) => String(value || "").toLowerCase().includes(normalized));
      const matchesDepartment = departmentFilter === "all" || member.department === departmentFilter;
      const matchesType = typeFilter === "all" || staffTypeOf(member) === typeFilter;
      const matchesStatus = statusFilter === "all" || member.status.toLowerCase() === statusFilter;
      return matchesQuery && matchesDepartment && matchesType && matchesStatus;
    });
  }, [departmentFilter, query, staff, statusFilter, typeFilter]);

  const teacherCount = staff.filter((member) => staffTypeOf(member) === "teacher").length;
  const activeCount = staff.filter((member) => member.status === "Active").length;

  function onChanged(message) {
    queryClient.invalidateQueries({ queryKey: ["staff"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    setNotice({ type: "success", message });
  }

  const toggle = useMutation({
    mutationFn: (member) => api.staff.update(member.id, { status: member.status === "Active" ? "Inactive" : "Active" }),
    onSuccess: () => onChanged("Status updated."),
    onError: (error) => setNotice({ type: "error", message: apiErrorMessage(error) }),
  });

  const remove = useMutation({
    mutationFn: (id) => api.staff.remove(id),
    onSuccess: () => onChanged("Staff record deleted."),
    onError: (error) => setNotice({ type: "error", message: apiErrorMessage(error) }),
  });

  function handleDelete(member) {
    if (window.confirm(`Delete ${member.fullName}? Their login account will be removed too.`)) {
      remove.mutate(member.id);
    }
  }

  return (
    <div className="page-stack staff-page">
      <PageHeader
        title="Staff Management"
        subtitle="Register teachers and administrators, manage status, and keep department assignments organised."
        action={
          canManage ? (
            <Link to="/principal/staff/new" className="primary-button">
              Register Staff
            </Link>
          ) : null
        }
      />

      {notice ? (
        <div className={notice.type === "error" ? "staff-form__notice staff-form__notice--error" : "staff-form__notice staff-form__notice--success"}>
          {notice.message}
        </div>
      ) : null}

      <section className="stats-grid staff-page__stats">
        <article className="stat-card">
          <strong className="stat-card__value">{staff.length}</strong>
          <p className="stat-card__title">Total Staff</p>
          <span className="stat-card__subtitle">All records</span>
        </article>
        <article className="stat-card card--emerald">
          <strong className="stat-card__value">{teacherCount}</strong>
          <p className="stat-card__title">Teaching Staff</p>
          <span className="stat-card__subtitle">Teachers, DOS, head teachers</span>
        </article>
        <article className="stat-card card--gold">
          <strong className="stat-card__value">{staff.length - teacherCount}</strong>
          <p className="stat-card__title">Administrators</p>
          <span className="stat-card__subtitle">Administrative support</span>
        </article>
        <article className="stat-card card--violet">
          <strong className="stat-card__value">{activeCount}</strong>
          <p className="stat-card__title">Active Accounts</p>
          <span className="stat-card__subtitle">Able to sign in</span>
        </article>
      </section>

      <section className="data-card">
        <div className="data-card__header">
          <div>
            <h3>Staff Directory</h3>
            <p>Search, filter and manage staff records.</p>
          </div>
          <label className="table-search staff-page__search">
            <span>Search</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, role, or email..." />
          </label>
        </div>

        <div className="staff-page__filters">
          <label className="profile-page__field">
            <span className="profile-page__label">Department</span>
            <select className="profile-page__input" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
              {departmentOptions.map((department) => (
                <option key={department} value={department}>
                  {department === "all" ? "All departments" : department}
                </option>
              ))}
            </select>
          </label>
          <label className="profile-page__field">
            <span className="profile-page__label">Staff Type</span>
            <select className="profile-page__input" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="all">All staff types</option>
              <option value="teacher">Teaching staff</option>
              <option value="non-teaching">Administrator</option>
            </select>
          </label>
          <label className="profile-page__field">
            <span className="profile-page__label">Status</span>
            <select className="profile-page__input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="on leave">On leave</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>

        {staffQuery.isLoading ? (
          <LoadingSkeleton rows={4} columns={5} />
        ) : staffQuery.isError ? (
          <EmptyState title="Could not load staff" description={apiErrorMessage(staffQuery.error)} />
        ) : filteredStaff.length === 0 ? (
          <EmptyState title="No staff records found" description="Adjust the filters or register a new staff member." />
        ) : (
          <div className="table-wrap">
            <table className="data-table staff-table">
              <thead>
                <tr>
                  <th>Photo</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((member) => (
                  <tr key={member.id}>
                    <td data-label="Photo">
                      <div className="staff-avatar">
                        <span>{initials(member.fullName)}</span>
                      </div>
                    </td>
                    <td data-label="Name">
                      <strong>{member.fullName}</strong>
                    </td>
                    <td data-label="Email">{member.email}</td>
                    <td data-label="Department">{member.department || "Unassigned"}</td>
                    <td data-label="Role">{primaryRoleOf(member)}</td>
                    <td data-label="Status">
                      <span className={member.status === "Inactive" ? "status-pill is-inactive" : "status-pill is-active"}>{member.status}</span>
                    </td>
                    <td data-label="Actions">
                      <div className="table-actions staff-page__actions">
                        <button type="button" className="action-btn" onClick={() => navigate(`/principal/staff/${member.id}`)}>
                          View
                        </button>
                        {canManage ? (
                          <>
                            <button type="button" className="action-btn" onClick={() => navigate(`/principal/staff/${member.id}/edit`)}>
                              Edit
                            </button>
                            <button type="button" className="action-btn" onClick={() => navigate(`/principal/staff/${member.id}/roles`)}>
                              Assign Role
                            </button>
                            <button type="button" className="action-btn" onClick={() => toggle.mutate(member)} disabled={toggle.isPending}>
                              {member.status === "Active" ? "Deactivate" : "Activate"}
                            </button>
                            <button type="button" className="action-btn action-btn--danger" onClick={() => handleDelete(member)}>
                              Delete
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}