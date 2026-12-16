import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createBracket } from 'services/api';

const CreateBracket = () => {
  // Route is /admin/tournament/:id/create-bracket
  const { id: tournamentId } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    gender: '',
    mat: '',
    weight_category: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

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
      await createBracket(tournamentId, formData);

      setSuccess('Bracket created successfully!');

      setTimeout(() => {
        navigate(`/tournament/${tournamentId}`);
      }, 1500);

    } catch (err) {
      console.error(err);
      setError('Failed to create bracket');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <h2 className="mb-4">Create Bracket</h2>

      <form onSubmit={handleSubmit}>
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

        {/* Weight Category */}
        <div className="mb-3">
          <label className="form-label">Weight Category</label>
          <input
            type="text"
            className="form-control"
            name="weight_category"
            value={formData.weight_category}
            onChange={handleChange}
            placeholder="e.g. 70kg"
            required
          />
        </div>

        {/* Mat */}
        <div className="mb-3">
          <label className="form-label">Mat</label>
          <input
            type="text"
            className="form-control"
            name="mat"
            value={formData.mat}
            onChange={handleChange}
            placeholder="e.g. Mat 1"
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={loading}
        >
          {loading ? 'Creating...' : 'Create Bracket'}
        </button>
      </form>

      {error && <div className="alert alert-danger mt-3">{error}</div>}
      {success && <div className="alert alert-success mt-3">{success}</div>}
    </div>
  );
};

export default CreateBracket;