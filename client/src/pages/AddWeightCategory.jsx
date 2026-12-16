import { useState, useEffect } from 'react';
import { addWeightCategory, getAgeGroups } from '../services/api';

const CreateWeightCategory = () => {
  const [formData, setFormData] = useState({
    name: '',
    gender: '',
    weight: '',
    age_group_id: ''
  });

  const [ageGroups, setAgeGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    getAgeGroups()
      .then(r => setAgeGroups(r.data))
      .catch(console.error);
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await addWeightCategory({
        ...formData,
        weight: parseFloat(formData.weight),
        age_group_id: formData.age_group_id ? Number(formData.age_group_id) : null
      });

      setSuccess('Weight category created successfully!');

    } catch (err) {
      console.error(err);
      setError('Failed to create weight category');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <h2 className="mb-4">Create Weight Category</h2>

      <form onSubmit={handleSubmit}>

        {/* Age Group */}
        <div className="mb-3">
          <label className="form-label">Age Group</label>
          <select
            className="form-select"
            name="age_group_id"
            value={formData.age_group_id}
            onChange={handleChange}
          >
            <option value="">Select age group</option>
            {ageGroups.map((ag) => (
              <option key={ag.id} value={ag.id}>
                {ag.name}{ag.min_age ? ` (${ag.min_age}–${ag.max_age})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Gender */}
        <div className="mb-3">
          <label className="form-label">Gender</label>
          <select
            className="form-select"
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            required
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>

        {/* Name (U60, U66 etc.) */}
        <div className="mb-3">
          <label className="form-label">Category Name</label>
          <input
            type="text"
            className="form-control"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="e.g. -60kg"
            required
          />
        </div>

        {/* Weight */}
        <div className="mb-3">
          <label className="form-label">Weight (kg)</label>
          <input
            type="number"
            className="form-control"
            name="weight"
            value={formData.weight}
            onChange={handleChange}
            placeholder="e.g. 60"
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={loading}
        >
          {loading ? 'Creating...' : 'Create Category'}
        </button>
      </form>

      {error && <div className="alert alert-danger mt-3">{error}</div>}
      {success && <div className="alert alert-success mt-3">{success}</div>}
    </div>
  );
};

export default CreateWeightCategory;