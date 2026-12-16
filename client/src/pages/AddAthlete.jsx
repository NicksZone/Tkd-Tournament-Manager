import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { addAthlete, getAllWeightCategories, getClubs, getAgeGroups } from '../services/api';
import { useForm } from '../hooks/useForm';

function computeAgeGroup(birthdate, ageGroups) {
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

const INITIAL = { first_name: '', last_name: '', gender: '', weight_category_id: '', club_id: '', birthdate: '', country: '', national_id: '' };

const AddAthlete = () => {
  const { form, setForm, handleChange } = useForm(INITIAL);
  const [weightCategories, setWeightCategories] = useState([]);
  const [ageGroups, setAgeGroups] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getClubs().then(r => setClubs(r.data)),
      getAgeGroups().then(r => setAgeGroups(r.data))
    ]).catch(console.error);
  }, []);

  const computedAgeGroup = useMemo(() => computeAgeGroup(form.birthdate, ageGroups), [form.birthdate, ageGroups]);

  const filteredCategories = useMemo(() => {
    return weightCategories.filter(cat => {
      const agMatch = computedAgeGroup ? cat.age_group_id == null || cat.age_group_id === computedAgeGroup.id : true;
      const gMatch = form.gender ? cat.gender === form.gender : true;
      return agMatch && gMatch;
    });
  }, [weightCategories, computedAgeGroup, form.gender]);

  useEffect(() => {
    setForm(prev => ({ ...prev, weight_category_id: '' }));
  }, [computedAgeGroup?.id, form.gender, setForm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError(null); setSuccess(null);
    try {
      await addAthlete({ ...form, weight_category_id: form.weight_category_id ? Number(form.weight_category_id) : null, club_id: form.club_id ? Number(form.club_id) : null });
      setSuccess('Athlete added successfully!');
      setTimeout(() => navigate('/athletes'), 2000);
    } catch (err) {
      setError('Failed to add athlete');
    } finally { setLoading(false); }
  };

  return (
    <div className="container mt-5">
      <h2 className="mb-4">Add Athlete</h2>
      <form onSubmit={handleSubmit}>
        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label">First Name</label>
            <input type="text" className="form-control" name="first_name" value={form.first_name} onChange={handleChange} required />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label">Last Name</label>
            <input type="text" className="form-control" name="last_name" value={form.last_name} onChange={handleChange} required />
          </div>
        </div>

        <div className="row">
          <div className="col-md-4 mb-3">
            <label className="form-label">Gender</label>
            <select className="form-select" name="gender" value={form.gender} onChange={handleChange} required>
              <option value="">Select Gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div className="col-md-4 mb-3">
            <label className="form-label">Birthdate</label>
            <input type="date" className="form-control" name="birthdate" value={form.birthdate} onChange={handleChange} required />
          </div>
          <div className="col-md-4 mb-3">
            <label className="form-label">Age Group</label>
            <input
              type="text"
              className="form-control"
              value={computedAgeGroup ? `${computedAgeGroup.name} (${computedAgeGroup.min_age}–${computedAgeGroup.max_age})` : 'Enter birthdate first'}
              disabled
            />
          </div>
        </div>

        <div className="mb-3">
          <label className="form-label">Weight Category</label>
          <select className="form-select" name="weight_category_id" value={form.weight_category_id} onChange={handleChange} required>
            <option value="">
              {!form.birthdate || !form.gender
                ? 'Select gender and birthdate first'
                : filteredCategories.length === 0
                  ? 'No categories for this age group & gender'
                  : 'Select Weight Category'}
            </option>
            {filteredCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.weight} kg) — {cat.age_groups?.name || 'Any age'}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label">Club</label>
          <select className="form-select" name="club_id" value={form.club_id} onChange={handleChange}>
            <option value="">No Club</option>
            {clubs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}{club.location ? ` (${club.location})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label">Country</label>
          <input type="text" className="form-control" name="country" value={form.country} onChange={handleChange} required />
        </div>

        <div className="mb-3">
          <label className="form-label">National ID</label>
          <input type="text" className="form-control" name="national_id" value={form.national_id} onChange={handleChange} placeholder="Government-issued ID number" />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Adding...' : 'Add Athlete'}
        </button>
      </form>
      {error && <div className="alert alert-danger mt-3">{error}</div>}
      {success && <div className="alert alert-success mt-3">{success}</div>}
    </div>
  );
};

export default AddAthlete;