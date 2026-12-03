import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import { api } from "../services/api";

const ROLE_FILTERS = [
  { value: "all", label: "All roles" },
  { value: "patient", label: "Patients" },
  { value: "doctor", label: "Doctors" },
  { value: "admin", label: "Admins" },
];

const formatJoined = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

function AdminUsers() {
  const [dashboard, setDashboard] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [pendingDelete, setPendingDelete] = useState(null); // user awaiting confirmation
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setDashboard(await api.getDashboard());
    } catch (err) {
      setLoadError(err.message || "Could not load users.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Close the confirmation dialog with Escape (unless a delete is in progress)
  useEffect(() => {
    if (!pendingDelete) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !deleting) setPendingDelete(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingDelete, deleting]);

  const users = useMemo(() => dashboard?.users || [], [dashboard]);

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== "all" && user.role !== roleFilter) return false;
      if (!term) return true;
      return (user.name || "").toLowerCase().includes(term) || (user.email || "").toLowerCase().includes(term);
    });
  }, [users, search, roleFilter]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setNotice(null);
    try {
      const result = await api.deleteUser(pendingDelete._id);
      const details = [];
      if (result.cancelledAppointments) {
        details.push(`${result.cancelledAppointments} upcoming appointment${result.cancelledAppointments === 1 ? "" : "s"} cancelled`);
      }
      if (result.deletedDoctorProfile) details.push("doctor profile removed");
      const suffix = details.length ? ` (${details.join(", ")})` : "";
      setNotice({ type: "success", text: `${pendingDelete.name} was deleted${suffix}.` });
      setPendingDelete(null);
      await load();
    } catch (err) {
      setNotice({ type: "error", text: err.message || "Could not delete user." });
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout role="admin">
      <div className="dashboard-page">
        <p className="eyebrow">ADMIN PORTAL</p>
        <h1>Users</h1>
        <p className="muted">Manage registered patients, doctors and admins.</p>

        {loadError && <p className="dashboard-error" role="alert">{loadError}</p>}
        {notice && (
          notice.type === "success"
            ? <p className="notice-success" role="status">{notice.text}</p>
            : <p className="dashboard-error" role="alert">{notice.text}</p>
        )}
        {!dashboard && !loadError && <p className="muted">Loading users…</p>}

        {dashboard && <>
          <div className="stats-grid">
            <div><span>Registered patients</span><strong>{dashboard.stats.patients}</strong></div>
            <div><span>Registered doctors</span><strong>{dashboard.stats.doctors}</strong></div>
          </div>

          <section className="dashboard-panel wide-panel">
            <div className="panel-heading">
              <h2>Registered users</h2>
              <span className="muted">Showing {visibleUsers.length} of {users.length} · latest 100</span>
            </div>

            <div className="users-toolbar">
              <input
                type="search"
                placeholder="Search by name or email"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search users"
              />
              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter by role">
                {ROLE_FILTERS.map((filter) => (
                  <option key={filter.value} value={filter.value}>{filter.label}</option>
                ))}
              </select>
            </div>

            {users.length === 0 && <p className="muted">No users registered yet.</p>}
            {users.length > 0 && visibleUsers.length === 0 && <p className="muted">No users match your search.</p>}

            {visibleUsers.length > 0 && (
              <div className="users-table-wrap">
                <table className="users-table">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">Role</th>
                      <th scope="col">Joined</th>
                      <th scope="col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((user) => (
                      <tr key={user._id}>
                        <td>{user.name}</td>
                        <td>{user.email}</td>
                        <td><span className={`role-badge role-${user.role}`}>{user.role}</span></td>
                        <td>{formatJoined(user.createdAt)}</td>
                        <td className="users-actions">
                          {user.role === "admin" ? (
                            <span className="muted">Protected</span>
                          ) : (
                            <button
                              type="button"
                              className="danger-button"
                              onClick={() => setPendingDelete(user)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>}

        {pendingDelete && (
          <div className="modal-backdrop" onClick={() => !deleting && setPendingDelete(null)}>
            <div
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-user-title"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 id="delete-user-title">Delete this user?</h2>
              <p>
                <strong>{pendingDelete.name}</strong> · {pendingDelete.email} · {pendingDelete.role}
              </p>
              <ul>
                <li>Their login account is permanently removed.</li>
                <li>Their upcoming appointments are cancelled.</li>
                {pendingDelete.role === "doctor" && <li>Their doctor profile is removed.</li>}
              </ul>
              <p className="muted">This cannot be undone.</p>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setPendingDelete(null)} disabled={deleting}>
                  Cancel
                </button>
                <button type="button" className="danger-button" onClick={confirmDelete} disabled={deleting}>
                  {deleting ? "Deleting…" : "Delete user"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default AdminUsers;
