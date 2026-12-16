import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createTournament } from 'services/api';

const CreateTournament = () => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    date: '',
    description: '',
    first_place_points: 100,
    second_place_points: 60,
    third_place_points: 30,
    participation_points: 10,
    win_points_per_round: 5,
    mats_count: 1
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await createTournament(formData);
      setSuccess('Tournament created successfully!');
      setTimeout(() => navigate('/tournaments'), 2000);
    } catch (err) {
      setError('Failed to create tournament');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <h2 className="mb-4">Create Tournament</h2>
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label htmlFor="name" className="form-label">Name</label>
          <input type="text" className="form-control" id="name" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="mb-3">
          <label htmlFor="location" className="form-label">Location</label>
          <input type="text" className="form-control" id="location" name="location" value={formData.location} onChange={handleChange} required />
        </div>
        <div className="mb-3">
          <label htmlFor="date" className="form-label">Date</label>
          <input type="date" className="form-control" id="date" name="date" value={formData.date} onChange={handleChange} required />
        </div>
        <div className="mb-3">
          <label htmlFor="description" className="form-label">Description</label>
          <textarea className="form-control" id="description" name="description" value={formData.description} onChange={handleChange} rows="3"></textarea>
        </div>
        <div className="row">
          <div className="col-md-6 mb-3">
            <label htmlFor="first_place_points" className="form-label">First Place Points</label>
            <input type="number" className="form-control" id="first_place_points" name="first_place_points" value={formData.first_place_points} onChange={handleChange} />
          </div>
          <div className="col-md-6 mb-3">
            <label htmlFor="second_place_points" className="form-label">Second Place Points</label>
            <input type="number" className="form-control" id="second_place_points" name="second_place_points" value={formData.second_place_points} onChange={handleChange} />
          </div>
        </div>
        <div className="row">
          <div className="col-md-4 mb-3">
            <label htmlFor="third_place_points" className="form-label">Third Place Points</label>
            <input type="number" className="form-control" id="third_place_points" name="third_place_points" value={formData.third_place_points} onChange={handleChange} />
          </div>
          <div className="col-md-4 mb-3">
            <label htmlFor="participation_points" className="form-label">Participation Points</label>
            <input type="number" className="form-control" id="participation_points" name="participation_points" value={formData.participation_points} onChange={handleChange} />
          </div>
          <div className="col-md-4 mb-3">
            <label htmlFor="win_points_per_round" className="form-label">Win Points Per Round</label>
            <input type="number" className="form-control" id="win_points_per_round" name="win_points_per_round" value={formData.win_points_per_round} onChange={handleChange} />
          </div>
        </div>
        <div className="mb-3">
          <label htmlFor="mats_count" className="form-label">Number of Mats</label>
          <input type="number" className="form-control" id="mats_count" name="mats_count" value={formData.mats_count} onChange={handleChange} min="1" />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Creating...' : 'Create Tournament'}
        </button>
      </form>
      {error && <div className="alert alert-danger mt-3">{error}</div>}
      {success && <div className="alert alert-success mt-3">{success}</div>}
    </div>
  );
};

export default CreateTournament;