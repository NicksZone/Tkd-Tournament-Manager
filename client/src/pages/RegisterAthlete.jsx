import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitRegistration, getAllWeightCategories, getAgeGroups } from '../services/api';
import { useAuth } from '../context/AuthContext';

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

function RegisterAthlete() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    first_name: '', last_name: '', gender: '', weight_category_id: '', birthdate: '', country: '', national_id: ''
  });
  const [weightCategories, setWeightCategories] = useState([]);
  const [ageGroups, setAgeGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([
      getAllWeightCategories().then(r => setWeightCategories(r.data)),
      getAgeGroups().then(r => setAgeGroups(r.data)),
    ]).catch(console.error);
  }, []);

  const computedAgeGroup = useMemo(
    () => computeAgeGroup(form.birthdate, ageGroups),
    [form.birthdate, ageGroups]
  );

  const filteredCategories = useMemo(() => {
    return weightCategories.filter(cat => {
      const agMatch = computedAgeGroup
        ? cat.age_group_id == null || cat.age_group_id === computedAgeGroup.id
        : true;
      const genderMatch = form.gender ? cat.gender === form.gender : true;
      return agMatch && genderMatch;
    });
  }, [weightCategories, computedAgeGroup, form.gender]);

  useEffect(() => {
    setForm(prev => ({ ...prev, weight_category_id: '' }));
  }, [computedAgeGroup?.id, form.gender]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await submitRegistration({
        ...form,
        weight_category_id: form.weight_category_id ? Number(form.weight_category_id) : null,
      });
      setSuccess('Athlete submitted for review. Staff will approve shortly.');
      setTimeout(() => navigate('/'), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit registration');
    } finally {
      setLoading(false);
    }
  };

  if (!user?.club_id) {
    return (
      <div className="container mt-5">
        <div className="alert alert-warning">
          You must be assigned to a club before you can register athletes.
          Contact a staff member.
        </div>
      </div>
    );
  }

  return (
    <div className="container mt-4">
      <h3 className="mb-3">Register Athlete for {user.username}'s Club</h3>
      <p className="text-muted">Submission will be reviewed by staff before the athlete appears publicly.</p>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label">First Name *</label>
            <input name="first_name" className="form-control" value={form.first_name} onChange={handleChange} required />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label">Last Name *</label>
            <input name="last_name" className="form-control" value={form.last_name} onChange={handleChange} required />
          </div>
        </div>
        <div className="row">
          <div className="col-md-4 mb-3">
            <label className="form-label">Gender</label>
            <select name="gender" className="form-select" value={form.gender} onChange={handleChange}>
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div className="col-md-4 mb-3">
            <label className="form-label">Birthdate</label>
            <input type="date" name="birthdate" className="form-control" value={form.birthdate} onChange={handleChange} />
          </div>
          <div className="col-md-4 mb-3">
            <label className="form-label">Age Group</label>
            <input className="form-control" value={computedAgeGroup ? `${computedAgeGroup.name}` : '—'} disabled />
          </div>
        </div>
        <div className="mb-3">
          <label className="form-label">Weight Category</label>
          <select name="weight_category_id" className="form-select" value={form.weight_category_id} onChange={handleChange}>
            <option value="">Select</option>
            {filteredCategories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight} kg)</option>
            ))}
          </select>
        </div>
        <div className="mb-3">
          <label className="form-label">Country</label>
          <input name="country" className="form-control" value={form.country} onChange={handleChange} />
        </div>
        <div className="mb-3">
          <label className="form-label">National ID</label>
          <input name="national_id" className="form-control" value={form.national_id} onChange={handleChange} placeholder="Government-issued ID number" />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Submitting…' : 'Submit for Review'}
        </button>
      </form>
    </div>
  );
}

export default RegisterAthlete;
