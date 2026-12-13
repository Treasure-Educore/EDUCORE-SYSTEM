import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api, { apiErrorMessage } from "../api/api";
import EmptyState from "../components/EmptyState";
import FormInput from "../components/FormInput";
import LoadingSkeleton from "../components/LoadingSkeleton";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { canPostAnnouncements } from "../lib/permissions";

const emptyDraft = { title: "", message: "", audience: "All" };

export default function Announcements() {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const canPost = canPostAnnouncements(role);
  const listQuery = useQuery({ queryKey: ["announcements"], queryFn: api.announcements.list });
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: (payload) => api.announcements.create(payload),
    onSuccess: () => {
      setDraft(emptyDraft);
      setError("");
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(apiErrorMessage(err, "Unable to post announcement.")),
  });

  function handleSubmit(event) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.message.trim()) {
      setError("Title and message are required.");
      return;
    }
    createMutation.mutate(draft);
  }

  const items = listQuery.data || [];

  return (
    <div className="page-stack">
      <PageHeader title="Announcements" subtitle="School notices for staff and students." />

      {canPost ? (
        <form className="data-card" onSubmit={handleSubmit}>
          <div className="data-card__header">
            <div>
              <h3>Post an Announcement</h3>
            </div>
          </div>
          {error ? <div className="staff-form__notice staff-form__notice--error">{error}</div> : null}
          <div className="form-grid">
            <FormInput label="Title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
            <label className="profile-page__field">
              <span className="profile-page__label">Audience</span>
              <select className="profile-page__input" value={draft.audience} onChange={(event) => setDraft((current) => ({ ...current, audience: event.target.value }))}>
                <option value="All">Everyone</option>
                <option value="Staff">Staff</option>
                <option value="Students">Students</option>
              </select>
            </label>
            <label className="profile-page__field form-field--wide">
              <span className="profile-page__label">Message</span>
              <textarea className="profile-page__input profile-page__textarea" rows={4} value={draft.message} onChange={(event) => setDraft((current) => ({ ...current, message: event.target.value }))} />
            </label>
          </div>
          <div className="settings-actions">
            <button type="submit" className="primary-button" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Posting..." : "Post Announcement"}
            </button>
          </div>
        </form>
      ) : null}

      {listQuery.isLoading ? (
        <LoadingSkeleton rows={3} columns={1} />
      ) : items.length === 0 ? (
        <EmptyState title="No announcements yet" description="New notices will appear here." />
      ) : (
        <section className="page-stack">
          {items.map((item) => (
            <article key={item.id} className="data-card">
              <div className="data-card__header">
                <div>
                  <h3>{item.title}</h3>
                  <p>
                    {item.date} · {item.author || "School office"} · {item.audience}
                  </p>
                </div>
              </div>
              <p>{item.message}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}