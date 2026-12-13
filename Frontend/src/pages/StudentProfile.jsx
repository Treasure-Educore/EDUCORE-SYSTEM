import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { apiErrorMessage } from "../api/api";
import LoadingSkeleton from "../components/LoadingSkeleton";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { canRegisterStudents, canViewAttendance } from "../lib/permissions";

const sections = [
  { key: "personal", label: "Personal" },
  { key: "academic", label: "Academic" },
  { key: "guardian", label: "Parent / Guardian" },
  { key: "medical", label: "Medical" },
  { key: "attendance", label: "Attendance" },
];

function Field({ label, value }) {
  return (
    <label className="profile-field">
      <span className="profile-field__label">{label}</span>
      <input className="profile-field__input" readOnly value={value ?? ""} placeholder="—" />
    </label>
  );
}

function AttendancePanel({ student }) {
  const { role } = useAuth();
  const allowed = canViewAttendance(role);
  const summary = useQuery({
    queryKey: ["attendance-summary", student.streamId],
    queryFn: () => api.attendance.summary({ streamId: student.streamId }),
    enabled: allowed && Boolean(student.streamId),
    retry: false,
  });

  if (!allowed) return <p>Attendance is not available for your role.</p>;
  if (summary.isLoading) return <LoadingSkeleton rows={1} columns={3} />;
  if (summary.isError) return <p>{apiErrorMessage(summary.error)}</p>;

  const row = (summary.data || []).find((item) => item.studentId === student.id);
  if (!row || !row.daysRecorded) return <p>No attendance has been recorded for this student yet.</p>;

  return (
    <div className="profile-grid profile-grid--three">
      <Field label="Present Days" value={row.present} />
      <Field label="Late Days" value={row.late} />
      <Field label="Absent Days" value={row.absent} />
      <Field label="Attendance Percentage" value={`${row.attendancePercent}%`} />
    </div>
  );
}

export default function StudentProfile() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const [activeSection, setActiveSection] = useState("personal");
  const query = useQuery({ queryKey: ["student", studentId], queryFn: () => api.students.get(studentId), retry: false });
  const student = query.data;

  useEffect(() => {
    document.title = student ? `${student.fullName} | Student Profile` : "Student Profile";
  }, [student]);

  if (query.isLoading) {
    return (
      <div className="page-stack">
        <PageHeader title="Student Profile" subtitle="Loading..." />
        <LoadingSkeleton rows={3} columns={3} />
      </div>
    );
  }

  if (query.isError || !student) {
    const notFound = query.error?.response?.status === 404;
    return (
      <div className="page-stack">
        <PageHeader
          title="Student Profile"
          subtitle={notFound ? "The requested student record could not be found." : apiErrorMessage(query.error)}
          action={
            <button type="button" className="secondary-button" onClick={() => navigate("/students")}>
              Back
            </button>
          }
        />
        <section className="empty-state">
          <strong>{notFound ? "Student not found" : "Could not load this student"}</strong>
          <p>Check the student directory and try again.</p>
        </section>
      </div>
    );
  }

  const extra = student.extra || {};
  const personal = extra.personal || {};
  const academic = extra.academic || {};
  const medical = extra.medical || {};
  const guardians = extra.guardians?.length ? extra.guardians : [{}];
  const [guardianName, guardianPhone] = String(student.parentDetails || "").split(" - ");

  function renderSection(key) {
    switch (key) {
      case "personal":
        return (
          <section className="profile-panel">
            <div className="profile-panel__photo">
              <div className="profile-photo" aria-hidden="true">
                {student.fullName
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <span>Student Photo</span>
            </div>
            <div className="profile-grid">
              <Field label="Student Number" value={student.studentNumber} />
              <Field label="Admission Number" value={extra.admissionNumber} />
              <Field label="Full Name" value={student.fullName} />
              <Field label="Gender" value={student.gender} />
              <Field label="Date of Birth" value={student.dateOfBirth} />
              <Field label="Nationality" value={personal.nationality} />
              <Field label="Religion" value={personal.religion} />
              <Field label="Address" value={[personal.address, personal.city, personal.district].filter(Boolean).join(", ")} />
            </div>
          </section>
        );
      case "academic":
        return (
          <section className="profile-panel">
            <div className="profile-grid">
              <Field label="Class / Stream" value={student.stream} />
              <Field label="Year of Entry" value={student.yearOfEntry} />
              <Field label="Admission Date" value={academic.admissionDate} />
              <Field label="Status" value={student.status} />
              <Field label="House / Dormitory" value={student.dormitory} />
              <Field label="Club" value={student.club} />
              <Field label="Boarding Status" value={academic.boardingStatus} />
              <Field label="Previous School" value={academic.previousSchool} />
            </div>
          </section>
        );
      case "guardian":
        return (
          <section className="profile-panel">
            {guardians.map((guardian, index) => (
              <div className="profile-grid" key={index}>
                <Field label={index === 0 ? "Parent/Guardian Name" : `Guardian ${index + 1} Name`} value={guardian.name || (index === 0 ? guardianName : "")} />
                <Field label="Relationship" value={guardian.relationship} />
                <Field label="Phone Number" value={guardian.phoneNumber || (index === 0 ? guardianPhone : "")} />
                <Field label="Alternative Contact" value={guardian.alternativePhoneNumber} />
                <Field label="Email Address" value={guardian.emailAddress} />
                <Field label="Home Address" value={guardian.homeAddress} />
              </div>
            ))}
          </section>
        );
      case "medical":
        return (
          <section className="profile-panel">
            <div className="profile-grid">
              <Field label="Blood Group" value={medical.bloodGroup} />
              <Field label="Allergies" value={medical.allergies} />
              <Field label="Medical Conditions" value={medical.medicalConditions} />
              <Field label="Current Medication" value={medical.currentMedication} />
              <Field label="Special Needs" value={medical.specialNeeds} />
              <Field label="Doctor" value={[medical.doctorName, medical.doctorContact].filter(Boolean).join(" - ")} />
            </div>
          </section>
        );
      case "attendance":
        return (
          <section className="profile-panel">
            <AttendancePanel student={student} />
          </section>
        );
      default:
        return null;
    }
  }

  return (
    <div className="page-stack student-profile-page">
      <div className="student-profile__breadcrumbs" aria-label="Breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <span>/</span>
        <Link to="/students">Students</Link>
        <span>/</span>
        <span>Student Profile</span>
      </div>

      <PageHeader
        title={student.fullName}
        subtitle={`Student Profile - ${student.stream || "No class assigned"}`}
        action={
          <div className="student-profile__actions">
            <button type="button" className="secondary-button" onClick={() => navigate(-1)}>
              Back
            </button>
            <button type="button" className="secondary-button" onClick={() => window.print()}>
              Print
            </button>
            {canRegisterStudents(role) ? (
              <Link className="primary-button" to={`/principal/students/registration/${student.id}/edit`}>
                Edit
              </Link>
            ) : null}
          </div>
        }
      />

      <section className="student-profile__summary">
        <article className="student-profile__summary-card">
          <strong>{student.status}</strong>
          <span>Status</span>
        </article>
        <article className="student-profile__summary-card">
          <strong>{student.studentNumber}</strong>
          <span>Student Number</span>
        </article>
      </section>

      <section className="student-profile__tabs" role="tablist" aria-label="Student profile sections">
        {sections.map((section) => (
          <button
            key={section.key}
            type="button"
            role="tab"
            aria-selected={activeSection === section.key}
            className={activeSection === section.key ? "student-profile__tab is-active" : "student-profile__tab"}
            onClick={() => setActiveSection(section.key)}
          >
            {section.label}
          </button>
        ))}
      </section>

      <section className="student-profile__content" role="tabpanel">
        <div className="student-profile__section-header">
          <h3>{sections.find((section) => section.key === activeSection)?.label}</h3>
          <span>Read-only view</span>
        </div>
        {renderSection(activeSection)}
      </section>
    </div>
  );
}