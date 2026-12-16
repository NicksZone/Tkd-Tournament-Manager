import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getAthletes, updateAthlete, deleteAthlete, getAllWeightCategories, getClubs, getAgeGroups } from '../services/api';
import { useSearch } from '../hooks/useSearch';

function computeAgeGroupId(birthdate, ageGroups) {
  if (!birthdate || !ageGroups?.length) return null;
  const today = new Date();
  const birth = new Date(birthdate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  for (const g of ageGroups) {
    if (age >= (g.min_age ?? 0) && age <= (g.max_age ?? 999)) return g;
  }
  return null;
}

function ManageAthletes() {
  const [athletes, setAthletes] = useState([]);
  const [weightCategories, setWeightCategories] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [ageGroups, setAgeGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  // Filters
  const [filterGender, setFilterGender] = useState('');
  const [filterClub, setFilterClub] = useState('');
  const [filterWeightCat, setFilterWeightCat] = useState('');

  const fetchData = () => {
    Promise.all([
      getAthletes().then(r => setAthletes(r.data)),
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getClubs().then(r => setClubs(r.data)),
      getAgeGroups().then(r => setAgeGroups(r.data)),
    ]).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const { search, setSearch, filtered } = useSearch(athletes, ['first_name', 'last_name']);

  // Apply additional dropdown filters on top of search
  const displayAthletes = useMemo(() => {
    return filtered.filter(a => {
      if (filterGender && a.gender !== filterGender) return false;
      if (filterClub && String(a.club_id) !== filterClub) return false;
      if (filterWeightCat && String(a.weight_category_id) !== filterWeightCat) return false;
      return true;
    });
  }, [filtered, filterGender, filterClub, filterWeightCat]);

  const startEdit = (a) => {
    setEditingId(a.id);
    setEditForm({
      first_name: a.first_name || '',
      last_name: a.last_name || '',
      gender: a.gender || '',
      weight_category_id: a.weight_category_id || '',
      club_id: a.club_id || '',
      birthdate: a.birthdate || '',
      country: a.country || '',
      national_id: a.national_id || '',
    });
  };

  const handleChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  };

  const saveEdit = async () => {
    try {
      await updateAthlete(editingId, {
        ...editForm,
        weight_category_id: editForm.weight_category_id ? Number(editForm.weight_category_id) : null,
        club_id: editForm.club_id ? Number(editForm.club_id) : null,
      });
      setEditingId(null);
      fetchData();
    } catch { alert('Failed'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this athlete permanently?')) return;
    try { await deleteAthlete(id); fetchData(); }
    catch { alert('Failed'); }
  };

  // Get filtered categories for an athlete
  const getCategoriesFor = (birthdate, gender) => {
    const ag = computeAgeGroupId(birthdate, ageGroups);
    return weightCategories.filter(cat => {
      const agMatch = ag ? (cat.age_group_id == null || cat.age_group_id === ag.id) : true;
      const gMatch = gender ? cat.gender === gender : true;
      return agMatch && gMatch;
    });
  };

  if (loading) return <div className="container mt-4"><div className="spinner-border" /></div>;

  return (
    <div className="container mt-4">
      <h3 className="mb-3">Manage Athletes</h3>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <Link to="/admin/add-athlete" className="btn btn-primary btn-sm">+ Add New Athlete</Link>
        <span className="text-muted small">{displayAthletes.length} of {athletes.length}</span>
      </div>

      {/* Filter bar */}
      <div className="row g-2 mb-3">
        <div className="col-md-3">
          <input type="text" className="form-control form-control-sm" placeholder="Search name" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="col-md-2">
          <select className="form-select form-select-sm" value={filterGender} onChange={e => setFilterGender(e.target.value)}>
            <option value="">All genders</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
        <div className="col-md-3">
          <select className="form-select form-select-sm" value={filterClub} onChange={e => setFilterClub(e.target.value)}>
            <option value="">All clubs</option>
            {clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <select className="form-select form-select-sm" value={filterWeightCat} onChange={e => setFilterWeightCat(e.target.value)}>
            <option value="">All weight categories</option>
            {weightCategories.map(c => <option key={c.id} value={c.id}>{c.name} ({c.weight} kg)</option>)}
          </select>
        </div>
        <div className="col-md-1">
          {(search || filterGender || filterClub || filterWeightCat) && (
            <button className="btn btn-outline-secondary btn-sm w-100" onClick={() => { setSearch(''); setFilterGender(''); setFilterClub(''); setFilterWeightCat(''); }}>✕</button>
          )}
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-hover table-sm align-middle">
          <thead className="table-light">
            <tr>
              <th>Name</th>
              <th>Gender</th>
              <th>Weight Cat</th>
              <th>Club</th>
              <th>Country</th>
              <th>ID</th>
              <th>Points</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayAthletes.length === 0 ? (
              <tr><td colSpan="8" className="text-center text-muted py-3">No athletes match filters</td></tr>
            ) : (
              displayAthletes.map(a => {
              const cats = getCategoriesFor(a.birthdate, a.gender);
              return editingId === a.id ? (
                <tr key={a.id}>
                  <td>
                    <input className="form-control form-control-sm" name="first_name" value={editForm.first_name} onChange={handleChange} style={{width:90}} />
                    <input className="form-control form-control-sm mt-1" name="last_name" value={editForm.last_name} onChange={handleChange} style={{width:90}} />
                  </td>
                  <td>
                    <select className="form-select form-select-sm" name="gender" value={editForm.gender} onChange={handleChange} style={{width:90}}>
                      <option value="">—</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </td>
                  <td>
                    <select className="form-select form-select-sm" name="weight_category_id" value={editForm.weight_category_id} onChange={handleChange} style={{width:130}}>
                      <option value="">—</option>
                      {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <select className="form-select form-select-sm" name="club_id" value={editForm.club_id} onChange={handleChange} style={{width:120}}>
                      <option value="">—</option>
                      {clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </td>
                  <td><input className="form-control form-control-sm" name="country" value={editForm.country} onChange={handleChange} style={{width:80}} /></td>
                  <td><input className="form-control form-control-sm" name="national_id" value={editForm.national_id || ''} onChange={handleChange} style={{width:100}} /></td>
                  <td>{a.athlete_category_points?.[0]?.points || a.ranking_points || 0}</td>
                  <td className="text-end">
                    <button className="btn btn-success btn-sm me-1" onClick={saveEdit}>Save</button>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                  </td>
                </tr>
              ) : (
                <tr key={a.id}>
                  <td><Link to={`/athletes/${a.id}`}>{a.first_name} {a.last_name}</Link></td>
                  <td>{a.gender}</td>
                  <td>{a.weight_categories?.name || '—'}</td>
                  <td>{a.clubs?.name || '—'}</td>
                  <td>{a.country}</td>
                  <td className="text-muted small">{a.national_id || '—'}</td>
                  <td>{a.athlete_category_points?.[0]?.points || a.ranking_points || 0}</td>
                  <td className="text-end">
                    <button className="btn btn-outline-primary btn-sm me-1" onClick={() => startEdit(a)}>Edit</button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(a.id)}>✕</button>
                  </td>
                </tr>
              );
            }))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ManageAthletes;
