import { useState, useEffect } from 'react';
import { getTournaments, getAthletes, addAthleteToTournament, getAllWeightCategories, getClubs } from '../services/api';

function BulkAddToTournament() {
  const [tournaments, setTournaments] = useState([]);
  const [athletes, setAthletes] = useState([]);
  const [weightCategories, setWeightCategories] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [selectedTournament, setSelectedTournament] = useState('');
  const [selectedAthletes, setSelectedAthletes] = useState([]);
  const [competingByAthlete, setCompetingByAthlete] = useState({}); // athleteId -> weight_category_id
  const [filters, setFilters] = useState({ gender: '', weight_category_id: '', club_id: '' });

  // Weight categories an athlete may compete in: same gender + age group (blank = home)
  const categoriesFor = (a) => weightCategories.filter(cat =>
    (!a.gender || cat.gender === a.gender) &&
    (cat.age_group_id == null || a.computed_age_group_id == null || cat.age_group_id === a.computed_age_group_id)
  );
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([
      getTournaments().then(r => setTournaments(r.data)),
      getAthletes().then(r => setAthletes(r.data)),
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getClubs().then(r => setClubs(r.data)),
    ]).catch(console.error).finally(() => setPageLoading(false));
  }, []);

  const filteredAthletes = athletes.filter(a => {
    if (filters.gender && a.gender !== filters.gender) return false;
    if (filters.weight_category_id && String(a.weight_category_id) !== filters.weight_category_id) return false;
    if (filters.club_id && String(a.club_id) !== filters.club_id) return false;
    return true;
  });

  const toggleAthlete = (id) => {
    setSelectedAthletes(prev => prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]);
  };

  const toggleAll = () => {
    if (selectedAthletes.length === filteredAthletes.length) setSelectedAthletes([]);
    else setSelectedAthletes(filteredAthletes.map(a => a.id));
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
      await Promise.all(selectedAthletes.map(athleteId =>
        addAthleteToTournament(Number(selectedTournament), athleteId, competingByAthlete[athleteId] || null)
      ));
      setSuccess(`${selectedAthletes.length} athlete(s) added to tournament.`);
      setSelectedAthletes([]);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add athletes');
    } finally {
      setLoading(false);
    }
  };

  if (pageLoading) return <div className="container mt-5"><div className="spinner-border" /></div>;

  return (
    <div className="container mt-4">
      <h3 className="mb-1">Bulk Add Athletes to Tournament</h3>
      <p className="text-muted mb-4">Directly add athletes — no approval required.</p>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="row mb-3">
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
            <span className="text-muted">{filteredAthletes.length} athlete(s) shown · {selectedAthletes.length} selected</span>
          </div>
        </div>

        {/* Filters */}
        <div className="row g-2 mb-3">
          <div className="col-md-3">
            <select className="form-select form-select-sm" value={filters.gender} onChange={e => setFilters(p => ({...p, gender: e.target.value}))}>
              <option value="">All Genders</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div className="col-md-4">
            <select className="form-select form-select-sm" value={filters.weight_category_id} onChange={e => setFilters(p => ({...p, weight_category_id: e.target.value}))}>
              <option value="">All Weights</option>
              {weightCategories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg)</option>
              ))}
            </select>
          </div>
          <div className="col-md-3">
            <select className="form-select form-select-sm" value={filters.club_id} onChange={e => setFilters(p => ({...p, club_id: e.target.value}))}>
              <option value="">All Clubs</option>
              {clubs.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-center mb-2">
          <label className="form-label mb-0 fw-bold">Select Athletes ({selectedAthletes.length} selected)</label>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={toggleAll}>
            {selectedAthletes.length === filteredAthletes.length ? 'Deselect All' : 'Select All'}
          </button>
        </div>
        <div className="table-responsive mb-4 border rounded" style={{ maxHeight: 400, overflowY: 'auto' }}>
          <table className="table table-hover table-sm align-middle mb-0">
            <thead className="table-light sticky-top">
              <tr>
                <th style={{ width: 40 }}>✓</th>
                <th>Name</th>
                <th>Gender</th>
                <th>Weight</th>
                <th>Compete as</th>
                <th>Club</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {filteredAthletes.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted py-3">No athletes match filters</td></tr>
              ) : filteredAthletes.map(a => (
                <tr key={a.id} className={selectedAthletes.includes(a.id) ? 'table-primary' : ''}
                    onClick={() => toggleAthlete(a.id)} style={{ cursor: 'pointer' }}>
                  <td><input type="checkbox" className="form-check-input" checked={selectedAthletes.includes(a.id)} onChange={() => {}} /></td>
                  <td>{a.first_name} {a.last_name}</td>
                  <td>{a.gender}</td>
                  <td>{a.weight_categories?.name || '—'}</td>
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
                  <td>{a.clubs?.name || '—'}</td>
                  <td>{a.ranking_points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button type="submit" className="btn btn-success" disabled={loading || selectedAthletes.length === 0}>
          {loading ? 'Adding…' : `Add ${selectedAthletes.length} Athlete(s) to Tournament`}
        </button>
      </form>
    </div>
  );
}

export default BulkAddToTournament;
