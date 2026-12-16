import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getTournament, updateTournament } from "../services/api";

const TournamentConfig = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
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

  useEffect(() => {
    const fetchTournament = async () => {
      try {
        const response = await getTournament(id);
        setTournament(response.data);
        setFormData({
          name: response.data.name || '',
          location: response.data.location || '',
          date: response.data.date ? response.data.date.split('T')[0] : '',
          description: response.data.description || '',
          first_place_points: response.data.first_place_points || 100,
          second_place_points: response.data.second_place_points || 60,
          third_place_points: response.data.third_place_points || 30,
          participation_points: response.data.participation_points || 10,
          win_points_per_round: response.data.win_points_per_round || 5,
          mats_count: response.data.mats_count || 1
        });
      } catch (err) {
        setError('Failed to fetch tournament');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTournament();
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await updateTournament(id, formData);
      alert('Tournament updated successfully!');
      navigate(`/tournament/${id}`);
    } catch (err) {
      setError('Failed to update tournament');
      console.error(err);
    }
  };

  if (loading) return <div className="text-center mt-5">Loading...</div>;
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!tournament) return <div className="alert alert-warning">Tournament not found</div>;

  return (
    <div className="container mt-4">
      <h2>Configure Tournament</h2>
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label htmlFor="name" className="form-label">Name</label>
          <input
            type="text"
            className="form-control"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>
        <div className="mb-3">
          <label htmlFor="location" className="form-label">Location</label>
          <input
            type="text"
            className="form-control"
            id="location"
            name="location"
            value={formData.location}
            onChange={handleChange}
          />
        </div>
        <div className="mb-3">
          <label htmlFor="date" className="form-label">Date</label>
          <input
            type="date"
            className="form-control"
            id="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            required
          />
        </div>
        <div className="mb-3">
          <label htmlFor="description" className="form-label">Description</label>
          <textarea
            className="form-control"
            id="description"
            name="description"
            rows="3"
            value={formData.description}
            onChange={handleChange}
          />
        </div>
        <h4>Points Configuration</h4>
        <div className="row">
          <div className="col-md-6 mb-3">
            <label htmlFor="first_place_points" className="form-label">1st Place Points</label>
            <input
              type="number"
              className="form-control"
              id="first_place_points"
              name="first_place_points"
              value={formData.first_place_points}
              onChange={handleChange}
              min="0"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label htmlFor="second_place_points" className="form-label">2nd Place Points</label>
            <input
              type="number"
              className="form-control"
              id="second_place_points"
              name="second_place_points"
              value={formData.second_place_points}
              onChange={handleChange}
              min="0"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label htmlFor="third_place_points" className="form-label">3rd Place Points</label>
            <input
              type="number"
              className="form-control"
              id="third_place_points"
              name="third_place_points"
              value={formData.third_place_points}
              onChange={handleChange}
              min="0"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label htmlFor="participation_points" className="form-label">Participation Points</label>
            <input
              type="number"
              className="form-control"
              id="participation_points"
              name="participation_points"
              value={formData.participation_points}
              onChange={handleChange}
              min="0"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label htmlFor="win_points_per_round" className="form-label">Win Points Per Round</label>
            <input
              type="number"
              className="form-control"
              id="win_points_per_round"
              name="win_points_per_round"
              value={formData.win_points_per_round}
              onChange={handleChange}
              min="0"
            />
          </div>
        </div>
        <div className="mb-3">
          <label htmlFor="mats_count" className="form-label">Number of Mats</label>
          <input type="number" className="form-control" id="mats_count" name="mats_count" value={formData.mats_count} onChange={handleChange} min="1" />
        </div>
        <button type="submit" className="btn btn-primary">Update Tournament</button>
        <button type="button" className="btn btn-secondary ms-2" onClick={() => navigate(`/tournament/${id}`)}>Cancel</button>
      </form>
    </div>
  );
};

export default TournamentConfig;