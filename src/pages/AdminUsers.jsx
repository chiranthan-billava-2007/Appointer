import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import { api } from "../services/api";

function AdminUsers() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { setDashboard(await api.getDashboard()); } catch (err) { setError(err.message || "Could not load user totals."); }
  }, []);

  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer); }, [load]);

  const handleDelete = async (registeredUser) => {
    const warning = registeredUser.role === "doctor"
      ? "This also removes the doctor profile and cancels their upcoming appointments."
      : "This also cancels their upcoming appointments.";
    if (!window.confirm(`Delete ${registeredUser.name} (${registeredUser.email})? This cannot be undone. ${warning}`)) return;

    setError("");
    setDeletingId(registeredUser._id);
    try {
      await api.deleteUser(registeredUser._id);
      await load();
    } catch (err) {
      setError(err.message || "Could not delete user.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <DashboardLayout role="admin">
      <div className="dashboard-page">
        <p className="eyebrow">ADMIN PORTAL</p>
        <h1>Users</h1>
        <p className="muted">A quick view of registered patients and doctors.</p>
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {!dashboard && !error && <p className="muted">Loading user totals…</p>}
        {dashboard && <>
          <div className="stats-grid">
            <div><span>Registered patients</span><strong>{dashboard.stats.patients}</strong></div>
            <div><span>Registered doctors</span><strong>{dashboard.stats.doctors}</strong></div>
          </div>
          <section className="dashboard-panel wide-panel">
            <div className="panel-heading"><h2>Registered users</h2><span className="muted">Latest 100</span></div>
            {dashboard.users.length === 0 && <p className="muted">No users registered yet.</p>}
            {dashboard.users.map((registeredUser) => (
              <div className="activity-table" key={registeredUser._id}>
                <b>{registeredUser.name}</b>
                <span>{registeredUser.email} · {registeredUser.role}</span>
                {registeredUser.role === "admin" ? (
                  <span className="muted">Protected</span>
                ) : (
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => handleDelete(registeredUser)}
                    disabled={deletingId === registeredUser._id}
                  >
                    {deletingId === registeredUser._id ? "Deleting…" : "Delete"}
                  </button>
                )}
              </div>
            ))}
          </section>
        </>}
      </div>
    </DashboardLayout>
  );
}

export default AdminUsers;
