import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getAthlete, updateAthlete, deleteAthlete, getAllWeightCategories, getClubs } from '../services/api';
import { useAuth } from '../context/AuthContext';

const AthleteProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isStaff } = useAuth();
  const [athlete, setAthlete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [weightCategories, setWeightCategories] = useState([]);
  const [clubs, setClubs] = useState([]);

  const fetchAthlete = useCallback(async () => {
    try {
      const response = await getAthlete(id);
      setAthlete(response.data);
    } catch (err) {
      setError('Failed to fetch athlete');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchAthlete(); }, [fetchAthlete]);

  const startEditing = () => {
    Promise.all([
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getClubs().then(r => setClubs(r.data)),
    ]).catch(console.error);
    setEditing(true);
  };

  const handleChange = (e) => {
    setAthlete(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateAthlete(id, {
        first_name: athlete.first_name,
        last_name: athlete.last_name,
        gender: athlete.gender,
        weight_category_id: athlete.weight_category_id ? Number(athlete.weight_category_id) : null,
        club_id: athlete.club_id ? Number(athlete.club_id) : null,
        birthdate: athlete.birthdate,
        country: athlete.country,
        national_id: athlete.national_id || null,
      });
      setEditing(false);
      fetchAthlete(); // refresh with computed fields
    } catch (err) {
      alert('Failed to update athlete');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Permanently delete this athlete? This cannot be undone.')) return;
    try { await deleteAthlete(id); navigate('/athletes'); }
    catch { alert('Failed to delete'); }
  };

  if (loading) return <div className="container mt-5"><div className="text-center">Loading...</div></div>;
  if (error) return <div className="container mt-5"><div className="alert alert-danger">{error}</div></div>;
  if (!athlete) return <div className="container mt-5"><div className="alert alert-warning">Athlete not found</div></div>;

  return (
    <div className="container mt-5">
      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <h3 className="mb-0">{athlete.first_name} {athlete.last_name}</h3>
          {isStaff && !editing && (
            <>
              <button className="btn btn-outline-primary btn-sm me-2" onClick={startEditing}>Edit</button>
              <button className="btn btn-outline-danger btn-sm" onClick={handleDelete}>Delete</button>
            </>
          )}
        </div>
        <div className="card-body">
          {editing ? (
            <>
              <div className="row mb-3">
                <div className="col-md-6">
                  <label className="form-label">First Name</label>
                  <input name="first_name" className="form-control" value={athlete.first_name || ''} onChange={handleChange} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Last Name</label>
                  <input name="last_name" className="form-control" value={athlete.last_name || ''} onChange={handleChange} />
                </div>
              </div>
              <div className="row mb-3">
                <div className="col-md-4">
                  <label className="form-label">Gender</label>
                  <select name="gender" className="form-select" value={athlete.gender || ''} onChange={handleChange}>
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Weight Category</label>
                  <select name="weight_category_id" className="form-select" value={athlete.weight_category_id || ''} onChange={handleChange}>
                    <option value="">Select</option>
                    {weightCategories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg)</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Club</label>
                  <select name="club_id" className="form-select" value={athlete.club_id || ''} onChange={handleChange}>
                    <option value="">No Club</option>
                    {clubs.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="row mb-3">
                <div className="col-md-6">
                  <label className="form-label">Birthdate</label>
                  <input type="date" name="birthdate" className="form-control" value={athlete.birthdate || ''} onChange={handleChange} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Country</label>
                  <input name="country" className="form-control" value={athlete.country || ''} onChange={handleChange} />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label">National ID</label>
                <input name="national_id" className="form-control" value={athlete.national_id || ''} onChange={handleChange} placeholder="Government-issued ID number" />
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
                <button className="btn btn-outline-secondary" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </>
          ) : (
            <>
              <p><strong>Gender:</strong> {athlete.gender}</p>
              <p><strong>Age Group:</strong> {athlete.computed_age_group_name || '—'}</p>
              <p><strong>Weight Category:</strong> {athlete.weight_categories?.name || '—'} ({athlete.weight_categories?.weight} kg)</p>
              <p><strong>Club:</strong> {athlete.clubs?.name || '—'}</p>
              <p><strong>Country:</strong> {athlete.country}</p>
              <p><strong>Birthdate:</strong> {athlete.birthdate ? new Date(athlete.birthdate).toLocaleDateString() : '—'}</p>
              <p><strong>Ranking Points:</strong> {athlete.athlete_category_points?.[0]?.points || athlete.ranking_points || 0}</p>
              {athlete.athlete_category_points?.filter(cp => cp.points > 0).length > 0 && (
                <div className="mt-3">
                  <strong>Points by Category:</strong>
                  <table className="table table-sm table-borderless mt-1 mb-0" style={{maxWidth:400}}>
                    <thead>
                      <tr className="text-muted small">
                        <th>Category</th><th>Weight</th><th>Age Group</th><th className="text-end">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {athlete.athlete_category_points
                        .filter(cp => cp.points > 0)
                        .sort((a, b) => b.points - a.points)
                        .map((cp, i) => (
                          <tr key={i}>
                            <td>{cp.category_name || '—'}</td>
                            <td>{cp.category_weight ? `${cp.category_weight} kg` : '—'}</td>
                            <td>{cp.age_group_name || '—'}</td>
                            <td className="text-end fw-bold">{cp.points}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AthleteProfile;