import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import ShortcutList from '../components/ShortcutList';
import {
  getTournaments, getAthletes, getPendingNotifications,
  approveRegistration, rejectRegistration,
  approveParticipationRequest, rejectParticipationRequest,
} from '../services/api';

const shortcuts = [
  {
    section: "Athletes",
    items: [
      { to: "/admin/manage-athletes", title: "Manage athletes", desc: "Edit or delete existing athletes" },
      { to: "/admin/add-athlete", title: "Add athlete", desc: "Manually add a new athlete" },
      { to: "/admin/import-excel", title: "Import from Excel", desc: "Bulk import athletes from a spreadsheet" },
    ]
  },
  {
    section: "Tournaments",
    items: [
      { to: "/admin/create-tournament", title: "Create tournament", desc: "Set up a new tournament and its points rules" },
      { to: "/admin/bulk-add-tournament", title: "Bulk add to tournament", desc: "Assign athletes to a tournament directly" },
    ]
  },
  {
    section: "Configuration",
    items: [
      { to: "/admin/weight-categories", title: "Weight categories", desc: "Age, gender and weight divisions" },
      { to: "/admin/add-club", title: "Register club", desc: "Create a club and its coach accounts" },
    ]
  },
];

const AdminPanel = () => {
  const [tournaments, setTournaments] = useState([]);
  const [athletes, setAthletes] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [tRes, aRes, nRes] = await Promise.all([getTournaments(), getAthletes(), getPendingNotifications()]);
      setTournaments(tRes.data);
      setAthletes(aRes.data);
      setNotifications(nRes.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const dropNotification = (type, id) =>
    setNotifications(p => p.filter(n => !(n.id === id && (type === 'registration') === (n._type === 'registration'))));

  const handleApproveRegistration = async (id) => {
    try { await approveRegistration(id); dropNotification('registration', id); }
    catch { alert('Failed to approve'); }
  };

  const handleRejectRegistration = async (id) => {
    const note = prompt('Rejection reason (optional):');
    if (note === null) return;
    try { await rejectRegistration(id, note); dropNotification('registration', id); }
    catch { alert('Failed to reject'); }
  };

  const handleApproveParticipation = async (id) => {
    try { await approveParticipationRequest(id); dropNotification('participation', id); }
    catch { alert('Failed to approve'); }
  };

  const handleRejectParticipation = async (id) => {
    const note = prompt('Rejection reason (optional):');
    if (note === null) return;
    try { await rejectParticipationRequest(id, note); dropNotification('participation', id); }
    catch { alert('Failed to reject'); }
  };

  if (loading) return <div className="container mt-5"><div className="text-center"><div className="spinner-border text-secondary" /></div></div>;

  return (
    <div className="container mt-4">
      <h2 className="mb-1">Admin Panel</h2>
      <p className="text-muted mb-4">Manage athletes, tournaments, clubs, and approvals</p>

      {/* Stats row */}
      <div className="row g-3 mb-4">
        {[
          { label: "Athletes", value: athletes.length, to: "/admin/manage-athletes" },
          { label: "Tournaments", value: tournaments.length, to: "/tournaments" },
          { label: "Pending approvals", value: notifications.length, highlight: notifications.length > 0 },
        ].map(s => (
          <div key={s.label} className="col-md-4">
            <div className="card h-100">
              <div className="card-body py-3">
                <div className={`stat-value${s.highlight ? ' text-warning-emphasis' : ''}`}>{s.value}</div>
                <div className="d-flex justify-content-between small">
                  <span className="text-muted">{s.label}</span>
                  {s.to && <Link to={s.to}>View</Link>}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Unified notifications */}
      {notifications.length > 0 && (
        <div className="card mb-4">
          <div className="card-header d-flex justify-content-between align-items-center">
            <strong>Pending approvals</strong>
            <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis">{notifications.length}</span>
          </div>
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Type</th>
                  <th>Details</th>
                  <th>Club</th>
                  <th>Submitted</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map(n => {
                  const isReg = n._type === 'registration';
                  return (
                    <tr key={`${n._type}-${n.id}`}>
                      <td>
                        <span className={`badge ${isReg ? 'bg-info-subtle text-info-emphasis' : 'bg-primary-subtle text-primary-emphasis'}`}>
                          {isReg ? 'New athlete' : 'Tournament entry'}
                        </span>
                      </td>
                      <td>
                        {isReg ? (
                          <><strong>{n.first_name} {n.last_name}</strong><br />
                            <small className="text-muted">
                              {n.weight_categories?.name ? `${n.weight_categories.name} (${n.weight_categories.weight}kg)` : 'No category'}
                            </small></>
                        ) : (
                          <><strong>{n.athletes?.first_name} {n.athletes?.last_name}</strong><br />
                            <small className="text-muted">→ {n.tournaments?.name || 'Tournament'}</small></>
                        )}
                      </td>
                      <td>{n.clubs?.name || '—'}</td>
                      <td className="text-muted small">
                        {n.submitted_by_user?.username}<br />
                        {new Date(n.created_at).toLocaleDateString()}
                      </td>
                      <td className="text-end">
                        {isReg ? (
                          <>
                            <button className="btn btn-success btn-sm me-1" onClick={() => handleApproveRegistration(n.id)}>Approve</button>
                            <button className="btn btn-outline-danger btn-sm" onClick={() => handleRejectRegistration(n.id)}>Reject</button>
                          </>
                        ) : (
                          <>
                            <button className="btn btn-success btn-sm me-1" onClick={() => handleApproveParticipation(n.id)}>Approve</button>
                            <button className="btn btn-outline-danger btn-sm" onClick={() => handleRejectParticipation(n.id)}>Reject</button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="row g-3">
        {shortcuts.map(group => (
          <div key={group.section} className="col-lg-4">
            <ShortcutList title={group.section} items={group.items} />
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminPanel;