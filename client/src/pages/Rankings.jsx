import { useEffect, useState, useMemo } from 'react';
import { getAthletes, getAllWeightCategories, getAgeGroups } from '../services/api';

const Rankings = () => {
  const [athletes, setAthletes] = useState([]);
  const [weightCategories, setWeightCategories] = useState([]);
  const [ageGroups, setAgeGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter state
  const [filters, setFilters] = useState({
    age_group_id: '',
    gender: '',
    weight_category_id: '',
  });

  useEffect(() => {
    Promise.all([
      getAthletes().then(r => setAthletes(r.data)),
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getAgeGroups().then(r => setAgeGroups(r.data)),
    ])
      .catch(err => { setError('Failed to load data'); console.error(err); })
      .finally(() => setLoading(false));
  }, []);

  // Derived filtered options
  const filteredWeightCategories = useMemo(() => {
    return weightCategories.filter(cat => {
      const agMatch = filters.age_group_id
        ? cat.age_group_id == null || String(cat.age_group_id) === filters.age_group_id
        : true;
      const genderMatch = filters.gender
        ? cat.gender === filters.gender
        : true;
      return agMatch && genderMatch;
    });
  }, [weightCategories, filters.age_group_id, filters.gender]);

  // Reset downstream filters when upstream changes
  const setFilter = (key, value) => {
    setFilters(prev => {
      const next = { ...prev, [key]: value };
      if (key === 'age_group_id') next.weight_category_id = '';
      if (key === 'gender') next.weight_category_id = '';
      return next;
    });
  };

  // A ranking is per DIVISION, not per athlete: an athlete ranked in both
  // Senior -57 and U21 -57 is two separate ranking entries with their own points.
  // So explode each athlete into one row per category they hold points in.
  const rankingRows = useMemo(() => {
    const ageNameById = new Map(ageGroups.map(ag => [String(ag.id), ag.name]));
    const rows = [];
    for (const a of athletes) {
      const catPoints = (a.athlete_category_points || []).filter(cp => (cp.points || 0) > 0);
      if (catPoints.length) {
        for (const cp of catPoints) {
          rows.push({
            athlete: a,
            weight_category_id: cp.weight_category_id,
            category_name: cp.category_name,
            category_weight: cp.category_weight,
            age_group_name: cp.age_group_name,
            points: cp.points || 0,
          });
        }
      } else {
        // Unranked: still list them once, under their home category, with 0.
        rows.push({
          athlete: a,
          weight_category_id: a.weight_category_id,
          category_name: a.weight_categories?.name || null,
          category_weight: a.weight_categories?.weight || null,
          age_group_name: a.weight_categories?.age_groups?.name || a.computed_age_group_name || null,
          points: 0,
        });
      }
    }

    const wantedAge = filters.age_group_id ? ageNameById.get(filters.age_group_id) : null;
    return rows
      .filter(r => {
        // Age group comes from the RANKING's category, not the athlete's birthdate.
        if (wantedAge && r.age_group_name !== wantedAge) return false;
        if (filters.gender && r.athlete.gender !== filters.gender) return false;
        if (filters.weight_category_id && String(r.weight_category_id) !== filters.weight_category_id) return false;
        return true;
      })
      .sort((a, b) => b.points - a.points);
  }, [athletes, ageGroups, filters]);

  if (loading) return <div className="container mt-5"><div className="text-center"><div className="spinner-border" role="status" /></div></div>;
  if (error) return <div className="container mt-5"><div className="alert alert-danger">{error}</div></div>;

  return (
    <div className="container mt-5">
      <h2 className="mb-4">Athlete Rankings</h2>

      {/* Filters */}
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label">Age Group</label>
              <select
                className="form-select"
                value={filters.age_group_id}
                onChange={e => setFilter('age_group_id', e.target.value)}
              >
                <option value="">All Age Groups</option>
                {ageGroups.map(ag => (
                  <option key={ag.id} value={ag.id}>{ag.name}</option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Gender</label>
              <select
                className="form-select"
                value={filters.gender}
                onChange={e => setFilter('gender', e.target.value)}
              >
                <option value="">All Genders</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Weight Category</label>
              <select
                className="form-select"
                value={filters.weight_category_id}
                onChange={e => setFilter('weight_category_id', e.target.value)}
              >
                <option value="">All Weights</option>
                {filteredWeightCategories.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.weight} kg)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Results count */}
      <p className="text-muted mb-3">
        {rankingRows.length} ranking entr{rankingRows.length !== 1 ? 'ies' : 'y'} found
        {!filters.weight_category_id && !filters.age_group_id && (
          <span className="ms-1">· an athlete ranked in several divisions appears once per division</span>
        )}
      </p>

      {/* Table */}
      <div className="table-responsive">
        <table className="table table-striped table-hover">
          <thead className="table-dark">
            <tr>
              <th>Rank</th>
              <th>Name</th>
              <th>Gender</th>
              <th>Age Group</th>
              <th>Weight</th>
              <th>Club</th>
              <th>Country</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            {rankingRows.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center text-muted py-4">
                  No ranking entries match the selected filters
                </td>
              </tr>
            ) : (
              rankingRows.map((row, index) => (
                <tr key={`${row.athlete.id}-${row.weight_category_id ?? 'none'}`}>
                  <td>{index + 1}</td>
                  <td>{row.athlete.first_name} {row.athlete.last_name}</td>
                  <td>{row.athlete.gender}</td>
                  <td>{row.age_group_name || '—'}</td>
                  <td>{row.category_name || '—'}{row.category_weight ? ` (${row.category_weight} kg)` : ''}</td>
                  <td>{row.athlete.clubs?.name || '—'}</td>
                  <td>{row.athlete.country}</td>
                  <td><strong>{row.points}</strong></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Rankings;