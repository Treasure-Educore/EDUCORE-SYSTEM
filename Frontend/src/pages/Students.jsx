import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import api, { apiErrorMessage } from "../api/api";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { canDeleteStudents, canRegisterStudents } from "../lib/permissions";

const columns = [
  { key: "studentNumber", label: "ID", sortable: true },
  { key: "name", label: "Student", sortable: true },
  { key: "className", label: "Class", sortable: true },
  { key: "guardian", label: "Guardian", sortable: true },
  { key: "status", label: "Status", sortable: true },
];

export default function Students() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const canEdit = canRegisterStudents(role);
  const canDelete = canDeleteStudents(role);

  const students = useQuery({ queryKey: ["students"], queryFn: () => api.students.list() });
  const streams = useQuery({ queryKey: ["streams"], queryFn: api.streams });

  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState({ fullName: "", streamId: "", parentDetails: "", status: "Active" });
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState(null);

  const rows = useMemo(
    () =>
      (students.data || []).map((student) => ({
        id: student.id,
        studentNumber: student.studentNumber,
        name: student.fullName,
        className: student.stream || "Unassigned",
        guardian: student.parentDetails,
        status: student.status,
      })),
    [students.data],
  );

  const save = useMutation({
    mutationFn: ({ id, payload }) => api.students.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setSelected(null);
      setNotice({ type: "success", message: "Student updated." });
    },
    onError: (error) => setFormError(apiErrorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (id) => api.students.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setNotice({ type: "success", message: "Student deleted." });
    },
    onError: (error) => setNotice({ type: "error", message: apiErrorMessage(error) }),
  });

  function openEditor(row) {
    const streamId = (streams.data || []).find((stream) => stream.display_name === row.className)?.id || "";
    setSelected(row);
    setDraft({ fullName: row.name, streamId, parentDetails: row.guardian, status: row.status });
    setFormError("");
  }

  function handleSave() {
    if (!draft.fullName.trim()) return setFormError("Student name is required.");
    if (!draft.streamId) return setFormError("Please choose a class.");
    if (!draft.parentDetails.trim()) return setFormError("Guardian details are required.");
    setFormError("");
    save.mutate({
      id: selected.id,
      payload: {
        full_name: draft.fullName.trim(),
        stream: draft.streamId,
        parent_details: draft.parentDetails.trim(),
        status: draft.status,
      },
    });
  }

  function handleDelete(row) {
    if (window.confirm(`Delete ${row.name}? This cannot be undone.`)) {
      remove.mutate(row.id);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Students"
        subtitle="Learner records, guardians and class placement."
        action={
          canEdit ? (
            <Link className="primary-button" to="/principal/students/registration">
              Register Student
            </Link>
          ) : null
        }
      />

      {notice ? (
        <div className={notice.type === "error" ? "staff-form__notice staff-form__notice--error" : "staff-form__notice staff-form__notice--success"}>
          {notice.message}
        </div>
      ) : null}

      <DataTable
        title="Student Directory"
        description="Search, sort and open any learner's full profile."
        columns={columns}
        data={rows}
        loading={students.isLoading}
        searchPlaceholder="Search students..."
        emptyTitle={students.isError ? "Could not load students" : "No students found"}
        emptyDescription={students.isError ? apiErrorMessage(students.error) : "Try adjusting your search, or register a new student."}
        onView={(row) => navigate(`/students/${row.id}`)}
        onEdit={canEdit ? openEditor : undefined}
        onDelete={canDelete ? handleDelete : undefined}
      />

      <Modal
        open={Boolean(selected)}
        title={selected ? `Edit ${selected.name}` : "Edit Student"}
        onClose={() => setSelected(null)}
        footer={
          <div className="settings-actions">
            <button type="button" className="secondary-button" onClick={() => setSelected(null)}>
              Cancel
            </button>
            <button type="button" className="primary-button" onClick={handleSave} disabled={save.isPending}>
              {save.isPending ? "Saving..." : "Save Student"}
            </button>
          </div>
        }
      >
        {formError ? <div className="staff-form__notice staff-form__notice--error">{formError}</div> : null}
        <div className="form-grid">
          <FormInput label="Student Name" value={draft.fullName} onChange={(event) => setDraft((current) => ({ ...current, fullName: event.target.value }))} />
          <label className="form-field">
            <span className="form-field__label">Class</span>
            <select value={draft.streamId} onChange={(event) => setDraft((current) => ({ ...current, streamId: event.target.value }))}>
              <option value="">Select class</option>
              {(streams.data || []).map((stream) => (
                <option key={stream.id} value={stream.id}>
                  {stream.display_name}
                </option>
              ))}
            </select>
          </label>
          <FormInput
            label="Guardian"
            value={draft.parentDetails}
            onChange={(event) => setDraft((current) => ({ ...current, parentDetails: event.target.value }))}
            placeholder="Name - phone number"
          />
          <label className="form-field">
            <span className="form-field__label">Status</span>
            <select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>
        </div>
      </Modal>
    </div>
  );
}