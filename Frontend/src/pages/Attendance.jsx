import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api, { apiErrorMessage } from "../api/api";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { canTakeAttendance, canViewAttendance } from "../lib/permissions";

const today = () => new Date().toISOString().slice(0, 10);
const options = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
];

export default function Attendance() {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const canTake = canTakeAttendance(role);
  const streamsQuery = useQuery({ queryKey: ["streams"], queryFn: api.streams, enabled: canViewAttendance(role) });
  const [streamId, setStreamId] = useState("");
  const [date, setDate] = useState(today());
  const [marks, setMarks] = useState({});
  const [notice, setNotice] = useState(null);

  const registerQuery = useQuery({
    queryKey: ["attendance", streamId, date],
    queryFn: () => api.attendance.register({ streamId, date }),
    enabled: Boolean(streamId),
  });
  const summaryQuery = useQuery({
    queryKey: ["attendance-summary", streamId],
    queryFn: () => api.attendance.summary({ streamId }),
    enabled: Boolean(streamId),
  });

  const rows = registerQuery.data || [];

  useEffect(() => {
    // Start from what is saved; unmarked students default to present.
    const next = {};
    rows.forEach((row) => {
      next[row.studentId] = row.status || "present";
    });
    setMarks(next);
  }, [registerQuery.data]);

  useEffect(() => {
    setNotice(null);
  }, [streamId, date]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.attendance.submit({
        streamId,
        date,
        records: rows.map((row) => ({ studentId: row.studentId, status: marks[row.studentId] || "present" })),
      }),
    onSuccess: (data) => {
      setNotice({ type: "success", text: data?.detail || "Attendance saved." });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
    },
    onError: (error) => setNotice({ type: "error", text: apiErrorMessage(error, "Unable to save attendance.") }),
  });

  const totals = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0 };
    Object.values(marks).forEach((value) => {
      if (counts[value] !== undefined) counts[value] += 1;
    });
    return counts;
  }, [marks]);

  if (!canViewAttendance(role)) {
    return (
      <div className="page-stack">
        <EmptyState title="Access denied" description="You do not have access to attendance." />
      </div>
    );
  }

  const streams = streamsQuery.data || [];

  return (
    <div className="page-stack">
      <PageHeader title="Attendance" subtitle="Mark and review the daily class register." />

      <section className="data-card">
        <div className="form-grid">
          <label className="profile-page__field">
            <span className="profile-page__label">Class</span>
            <select className="profile-page__input" value={streamId} onChange={(event) => setStreamId(event.target.value)}>
              <option value="">Select a class</option>
              {streams.map((stream) => (
                <option key={stream.id} value={stream.id}>
                  {stream.display_name}
                </option>
              ))}
            </select>
          </label>
          <label className="profile-page__field">
            <span className="profile-page__label">Date</span>
            <input className="profile-page__input" type="date" max={today()} value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>
      </section>

      {!streamId ? (
        <EmptyState title="Choose a class" description="Pick a class and date to see its register." />
      ) : registerQuery.isLoading ? (
        <LoadingSkeleton rows={5} columns={4} />
      ) : registerQuery.isError ? (
        <div className="staff-form__notice staff-form__notice--error">{apiErrorMessage(registerQuery.error)}</div>
      ) : rows.length === 0 ? (
        <EmptyState title="No active students" description="This class has no active students yet." />
      ) : (
        <section className="data-card">
          <div className="data-card__header">
            <div>
              <h3>Register</h3>
              <p>
                Present {totals.present} · Absent {totals.absent} · Late {totals.late}
              </p>
            </div>
            {canTake ? (
              <button type="button" className="primary-button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : "Save Attendance"}
              </button>
            ) : null}
          </div>
          {notice ? (
            <div className={`staff-form__notice staff-form__notice--${notice.type === "success" ? "success" : "error"}`}>{notice.text}</div>
          ) : null}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Student</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.studentId}>
                    <td>{row.studentNumber}</td>
                    <td>{row.name}</td>
                    <td>
                      {options.map((option) => (
                        <label key={option.value} style={{ marginRight: 12 }}>
                          <input
                            type="radio"
                            name={`att-${row.studentId}`}
                            value={option.value}
                            disabled={!canTake}
                            checked={(marks[row.studentId] || "present") === option.value}
                            onChange={() => setMarks((current) => ({ ...current, [row.studentId]: option.value }))}
                          />{" "}
                          {option.label}
                        </label>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {streamId && (summaryQuery.data || []).length > 0 ? (
        <section className="data-card">
          <div className="data-card__header">
            <div>
              <h3>Attendance Summary</h3>
              <p>Totals across all recorded days for this class.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {summaryQuery.data.map((row) => (
                  <tr key={row.studentId}>
                    <td>{row.name}</td>
                    <td>{row.present}</td>
                    <td>{row.absent}</td>
                    <td>{row.late}</td>
                    <td>{row.attendancePercent === null ? "—" : `${row.attendancePercent}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}