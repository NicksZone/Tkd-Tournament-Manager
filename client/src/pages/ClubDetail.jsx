import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { getClub, getFreeCoaches, assignCoach, unassignCoach } from "../services/api";
import { useAuth } from "../context/AuthContext";

function ClubDetail() {
  const { id } = useParams();
  const { isStaff } = useAuth();
  const [club, setClub] = useState(null);
  const [freeCoaches, setFreeCoaches] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchClub = useCallback(() => {
    getClub(id)
      .then((res) => setClub(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchClub();
    if (isStaff) {
      getFreeCoaches().then(r => setFreeCoaches(r.data)).catch(console.error);
    }
  }, [id, isStaff, fetchClub]);

  const handleAssign = async (coachId) => {
    try {
      await assignCoach(coachId, Number(id));
      setFreeCoaches(prev => prev.filter(c => c.id !== coachId));
      fetchClub();
    } catch (err) {
      alert("Failed to assign coach");
    }
  };

  const handleRemove = async (coachId) => {
    if (!window.confirm("Remove this coach from the club?")) return;
    try {
      await unassignCoach(coachId);
      fetchClub();
      getFreeCoaches().then(r => setFreeCoaches(r.data)).catch(console.error);
    } catch (err) {
      alert("Failed to remove coach");
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center mt-5">
        <div className="spinner-border" role="status" />
      </div>
    );
  }

  if (!club) return <div className="container mt-4"><h4>Club not found</h4></div>;

  return (
    <div className="container mt-4">
      <Link to="/clubs" className="btn btn-outline-secondary btn-sm mb-3">← Back to Clubs</Link>

      <div className="row mb-4">
        <div className="col-md-8">
          <h2>{club.name}</h2>
          {club.location && <p className="text-muted">{club.location}</p>}
          {club.description && <p>{club.description}</p>}
        </div>
        {club.logo_url && (
          <div className="col-md-4 text-end">
            <img src={club.logo_url} alt={club.name} style={{ maxHeight: 120 }} />
          </div>
        )}
      </div>

      <div className="row">
        {/* Coaches */}
        <div className="col-md-6 mb-4">
          <div className="card shadow-sm">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Coaches</strong>
              <span className="badge bg-secondary">{club.coaches?.length || 0}</span>
            </div>
            <ul className="list-group list-group-flush">
              {club.coaches?.length ? (
                club.coaches.map((c) => (
                  <li key={c.id} className="list-group-item d-flex justify-content-between align-items-center">
                    {c.username}
                    <span>
                      <span className="badge bg-success me-2">{c.role}</span>
                      {isStaff && (
                        <button className="btn btn-outline-danger btn-sm" onClick={() => handleRemove(c.id)} title="Remove from club">
                          ✕
                        </button>
                      )}
                    </span>
                  </li>
                ))
              ) : (
                <li className="list-group-item text-muted">No coaches assigned</li>
              )}
            </ul>

            {/* Assign free coaches (staff only) */}
            {isStaff && freeCoaches.length > 0 && (
              <div className="card-footer bg-light">
                <label className="form-label small fw-bold">Assign a free coach:</label>
                <div className="d-flex gap-2 flex-wrap">
                  {freeCoaches.map(c => (
                    <button
                      key={c.id}
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => handleAssign(c.id)}
                    >
                      + {c.username}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Athletes */}
        <div className="col-md-6 mb-4">
          <div className="card shadow-sm">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Athletes</strong>
              <span className="badge bg-secondary">{club.athletes?.length || 0}</span>
            </div>
            <ul className="list-group list-group-flush">
              {club.athletes?.length ? (
                club.athletes.map((a) => (
                  <li key={a.id} className="list-group-item d-flex justify-content-between align-items-center">
                    <Link to={`/athletes/${a.id}`}>{a.first_name} {a.last_name}</Link>
                    <span className="text-muted small">
                      {a.gender && `${a.gender} · `}
                      {a.weight_category}
                      {a.ranking_points > 0 && ` · ${a.ranking_points} pts`}
                    </span>
                  </li>
                ))
              ) : (
                <li className="list-group-item text-muted">No athletes assigned</li>
              )}
                <li className="list-group-item text-muted">No athletes assigned</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ClubDetail;
