import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { apiErrorMessage } from "../../api/api";
import EmptyState from "../../components/EmptyState";
import FormInput from "../../components/FormInput";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { canManageStaff } from "../../lib/permissions";
import { administrativeTitles, detailToForm, formToPayload, teacherTitles } from "../.../lib/staffMapping";

function SectionField({ label, children, hint, error }) {
  return (
    <label className="profile-page__field">
      <span className="profile-page__label">{label}</span>
      {children}
      {hint ? <small className="form-field__hint">{hint}</small> : null}
      {error ? <small className="form-field__error">{error}</small> : null}
    </label>
  );
}

export default function StaffForm({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const editing = mode === "edit";

  const detailQuery = useQuery({ queryKey: ["staff", id], queryFn: () => api.staff.get(id), enabled: editing });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: api.departments });
  const subjectsQuery = useQuery({ queryKey: ["subjects"], queryFn: api.subjects });
  const streamsQuery = useQuery({ queryKey: ["streams"], queryFn: api.streams });

  const [form, setForm] = useState(() => detailToForm(null));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (editing && detailQuery.data) setForm(detailToForm(detailQuery.data));
    if (!editing) setForm(detailToForm(null));
    setErrors({});
  }, [editing, detailQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (payload) => (editing ? api.staff.update(id, payload) : api.staff.create(payload)),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      navigate(`/principal/staff/${saved?.id || id}`, { replace: true });
    },
    onError: (error) => setErrors({ form: apiErrorMessage(error, "Unable to save staff profile.") }),
  });

  if (!canManageStaff(role)) {
    return (
      <div className="page-stack">
        <EmptyState title="Access denied" description="Only the principal and head teachers can add or edit staff." />
      </div>
    );
  }

  if (editing && detailQuery.isLoading) {
    return (
      <div className="page-stack">
        <LoadingSkeleton rows={6} columns={2} />
      </div>
    );
  }

  if (editing && (detailQuery.isError || !detailQuery.data)) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Staff Record"
          subtitle="The requested staff member could not be found."
          action={
            <Link to="/principal/staff" className="secondary-button">
              Back to Staff List
            </Link>
          }
        />
        <EmptyState title="Staff record not found" description="Check the staff directory and try again." />
      </div>
    );
  }

  const departments = departmentsQuery.data || [];
  const subjects = subjectsQuery.data || [];
  const streams = streamsQuery.data || [];
  const titles = form.staffType === "teacher" ? teacherTitles : administrativeTitles;

  function update(field) {
    return (event) => {
      const value = event.target.value;
      setForm((current) => {
        const next = { ...current, [field]: value };
        if (field === "staffType") {
          next.primaryRole = value === "teacher" ? "Teacher" : "Secretary";
          if (value !== "teacher") {
            next.subjectIds = [];
            next.classAssigned = "";
          }
        }
        return next;
      });
    };
  }

  function toggleSubject(subjectId) {
    setForm((current) => ({
      ...current,
      subjectIds: current.subjectIds.includes(subjectId)
        ? current.subjectIds.filter((item) => item !== subjectId)
        : [...current.subjectIds, subjectId],
    }));
  }

  function validate() {
    const next = {};
    if (!form.firstName.trim()) next.firstName = "First name is required.";
    if (!form.lastName.trim()) next.lastName = "Last name is required.";
    if (!form.gender) next.gender = "Gender is required.";
    if (!form.email.trim()) next.email = "Email is required.";
    if (!editing && form.password.length < 8) next.password = "Password must be at least 8 characters.";
    if (form.primaryRole === "Class Teacher" && !form.classAssigned) next.classAssigned = "Pick the class this teacher leads.";
    return next;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    saveMutation.mutate(formToPayload(form, { creating: !editing }));
  }

  return (
    <form className="page-stack staff-form" onSubmit={handleSubmit}>
      <PageHeader
        title={editing ? "Edit Staff Member" : "Register Staff"}
        subtitle="Create and maintain teacher and administrator records."
        action={
          <div className="student-profile__actions">
            <Link to="/principal/staff" className="secondary-button">
              Cancel
            </Link>
            <button type="submit" className="primary-button" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving..." : editing ? "Save Changes" : "Create Staff"}
            </button>
          </div>
        }
      />

      {errors.form ? <div className="staff-form__notice staff-form__notice--error">{errors.form}</div> : null}

      <section className="data-card">
        <div className="data-card__header">
          <div>
            <h3>Common Details</h3>
            <p>These details also create the staff member's login account.</p>
          </div>
        </div>
        <div className="form-grid">
          <FormInput label="First Name" value={form.firstName} onChange={update("firstName")} error={errors.firstName} />
          <FormInput label="Last Name" value={form.lastName} onChange={update("lastName")} error={errors.lastName} />
          <SectionField label="Gender" error={errors.gender}>
            <select className="profile-page__input" value={form.gender} onChange={update("gender")}>
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </SectionField>
          <FormInput label="Date of Birth" type="date" value={form.dateOfBirth} onChange={update("dateOfBirth")} />
          <FormInput label="National ID" value={form.nationalId} onChange={update("nationalId")} />
          <FormInput label="Phone Number" value={form.phoneNumber} onChange={update("phoneNumber")} />
          <FormInput label="Email (login)" type="email" value={form.email} onChange={update("email")} error={errors.email} />
          {!editing ? (
            <FormInput
              label="Temporary Password"
              type="password"
              value={form.password}
              onChange={update("password")}
              error={errors.password}
              hint="At least 8 characters. The staff member signs in with this."
              autoComplete="new-password"
            />
          ) : null}
          <FormInput label="Address" value={form.address} onChange={update("address")} />
          <FormInput label="Date of Employment" type="date" value={form.dateOfEmployment} onChange={update("dateOfEmployment")} />
          {editing ? (
            <SectionField label="Status" hint="Inactive staff can no longer sign in.">
              <select className="profile-page__input" value={form.status} onChange={update("status")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </SectionField>
          ) : null}
          <SectionField label="Staff Type">
            <select className="profile-page__input" value={form.staffType} onChange={update("staffType")}>
              <option value="teacher">Teacher</option>
              <option value="non-teaching">Administrator</option>
            </select>
          </SectionField>
        </div>
      </section>

      <section className="data-card">
        <div className="data-card__header">
          <div>
            <h3>Role</h3>
            <p>The job title decides what the person can do in the system.</p>
          </div>
        </div>
        <div className="form-grid">
          <SectionField label="Job Title">
            <select className="profile-page__input" value={form.primaryRole} onChange={update("primaryRole")}>
              {titles.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          </SectionField>
          <SectionField label="Department">
            <select className="profile-page__input" value={form.departmentId} onChange={update("departmentId")}>
              <option value="">None</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </SectionField>
          <FormInput label="Qualification" value={form.qualification} onChange={update("qualification")} />
          {form.staffType !== "teacher" ? <FormInput label="Position" value={form.position} onChange={update("position")} /> : null}
          <SectionField label="Additional Roles" hint="Optional, comma-separated.">
            <textarea className="profile-page__input profile-page__textarea" rows={2} value={form.additionalRoles} onChange={update("additionalRoles")} />
          </SectionField>
        </div>
      </section>

      {form.staffType === "teacher" ? (
        <section className="data-card">
          <div className="data-card__header">
            <div>
              <h3>Teaching</h3>
              <p>Subjects taught and the class this teacher leads, if any.</p>
            </div>
          </div>
          <div className="form-grid">
            <SectionField label="Class Teacher Of" error={errors.classAssigned}>
              <select className="profile-page__input" value={form.classAssigned} onChange={update("classAssigned")}>
                <option value="">None</option>
                {streams.map((stream) => (
                  <option key={stream.id} value={stream.display_name}>
                    {stream.display_name}
                  </option>
                ))}
              </select>
            </SectionField>
            <div className="form-field form-field--wide teacher-leadership">
              <span className="form-field__label">Subjects Taught</span>
              <div className="teacher-leadership__options">
                {subjects.length === 0 ? <small className="form-field__hint">No subjects have been created yet.</small> : null}
                {subjects.map((subject) => (
                  <label className="teacher-leadership__option" key={subject.id}>
                    <input type="checkbox" checked={form.subjectIds.includes(subject.id)} onChange={() => toggleSubject(subject.id)} />
                    <span>{subject.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </form>
  );
}