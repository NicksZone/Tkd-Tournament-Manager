import { useState, useEffect } from 'react';
import { getTournaments, getClub, submitParticipationRequests, getAllWeightCategories, getAgeGroups } from '../services/api';
import { useAuth } from '../context/AuthContext';

function computeAgeGroupId(birthdate, ageGroups) {
  if (!birthdate || !ageGroups?.length) return null;
  const today = new Date();
  const birth = new Date(birthdate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  for (const g of ageGroups) {
    if (age >= (g.min_age ?? 0) && age <= (g.max_age ?? 999)) return g.id;
  }
  return null;
}

function RequestTournamentRegistration() {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState([]);
  const [clubAthletes, setClubAthletes] = useState([]);
  const [weightCategories, setWeightCategories] = useState([]);
  const [ageGroups, setAgeGroups] = useState([]);
  const [selectedTournament, setSelectedTournament] = useState('');
  const [selectedAthletes, setSelectedAthletes] = useState([]);
  const [competingByAthlete, setCompetingByAthlete] = useState({}); // athleteId -> weight_category_id

  // Categories an athlete may compete in: same gender + age group (blank = home)
  const categoriesFor = (a) => {
    const agId = computeAgeGroupId(a.birthdate, ageGroups);
    return weightCategories.filter(cat =>
      (!a.gender || cat.gender === a.gender) &&
      (cat.age_group_id == null || agId == null || cat.age_group_id === agId)
    );
  };
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user?.club_id) return;
    Promise.all([
      getTournaments().then(r => setTournaments(r.data)),
      getClub(user.club_id).then(r => setClubAthletes(r.data.athletes || [])),
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getAgeGroups().then(r => setAgeGroups(r.data)),
    ])
      .catch(console.error)
      .finally(() => setPageLoading(false));
  }, [user?.club_id]);

  const toggleAthlete = (id) => {
    setSelectedAthletes(prev =>
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (selectedAthletes.length === clubAthletes.length) {
      setSelectedAthletes([]);
    } else {
      setSelectedAthletes(clubAthletes.map(a => a.id));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTournament || selectedAthletes.length === 0) {
      setError('Select a tournament and at least one athlete');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const athletes = selectedAthletes.map(aid => ({
        athlete_id: aid,
        competing_weight_category_id: competingByAthlete[aid] || null,
      }));
      await submitParticipationRequests(Number(selectedTournament), athletes);
      setSuccess(`${selectedAthletes.length} athlete(s) submitted for tournament. Staff will review.`);
      setSelectedAthletes([]);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit');
    } finally {
      setLoading(false);
    }
  };

  if (!user?.club_id) {
    return <div className="container mt-5"><div className="alert alert-warning">You must be assigned to a club first.</div></div>;
  }

  if (pageLoading) return <div className="container mt-5"><div className="spinner-border" /></div>;

  return (
    <div className="container mt-4">
      <h3 className="mb-1">Request Tournament Registration</h3>
      <p className="text-muted mb-4">Select athletes from your club and submit them to a tournament for staff approval.</p>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="row mb-4">
          <div className="col-md-6">
            <label className="form-label">Select Tournament</label>
            <select className="form-select" value={selectedTournament} onChange={e => setSelectedTournament(e.target.value)} required>
              <option value="">Choose a tournament…</option>
              {tournaments.map(t => (
                <option key={t.id} value={t.id}>{t.name} — {t.date ? new Date(t.date).toLocaleDateString() : 'TBD'}</option>
              ))}
            </select>
          </div>
          <div className="col-md-6 d-flex align-items-end">
            <span className="text-muted">
              {clubAthletes.length} athlete{clubAthletes.length !== 1 ? 's' : ''} in your club
            </span>
          </div>
        </div>

        {clubAthletes.length === 0 ? (
          <div className="alert alert-info">No athletes in your club yet.</div>
        ) : (
          <>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <label className="form-label mb-0 fw-bold">
                Select Athletes ({selectedAthletes.length} selected)
              </label>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={toggleAll}>
                {selectedAthletes.length === clubAthletes.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="table-responsive mb-4" style={{ maxHeight: 400, overflowY: 'auto' }}>
              <table className="table table-hover table-sm align-middle">
                <thead className="table-light sticky-top">
                  <tr>
                    <th style={{ width: 40 }}>✓</th>
                    <th>Name</th>
                    <th>Gender</th>
                    <th>Weight</th>
                    <th>Compete as</th>
                    <th>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {clubAthletes.map(a => (
                    <tr key={a.id} className={selectedAthletes.includes(a.id) ? 'table-primary' : ''}
                        onClick={() => toggleAthlete(a.id)} style={{ cursor: 'pointer' }}>
                      <td>
                        <input type="checkbox" className="form-check-input"
                               checked={selectedAthletes.includes(a.id)} onChange={() => {}} />
                      </td>
                      <td>{a.first_name} {a.last_name}</td>
                      <td>{a.gender}</td>
                      <td>{a.weight_category}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <select className="form-select form-select-sm" style={{ minWidth: 140 }}
                                value={competingByAthlete[a.id] || ''}
                                onChange={e => setCompetingByAthlete(prev => ({ ...prev, [a.id]: e.target.value }))}>
                          <option value="">Home category</option>
                          {categoriesFor(a).map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg)</option>
                          ))}
                        </select>
                      </td>
                      <td>{a.ranking_points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <button type="submit" className="btn btn-primary" disabled={loading || selectedAthletes.length === 0}>
          {loading ? 'Submitting…' : `Submit ${selectedAthletes.length} Athlete(s) for Review`}
        </button>
      </form>
    </div>
  );
}

export default RequestTournamentRegistration;
