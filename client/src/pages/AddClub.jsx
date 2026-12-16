import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { createClub, getFreeCoaches, assignCoach } from "../services/api";
import { useForm } from "../hooks/useForm";

function AddClub() {
  const navigate = useNavigate();
  const { form, handleChange } = useForm({ name: "", description: "", location: "", logo_url: "" });
  const [selectedCoaches, setSelectedCoaches] = useState([]);
  const [freeCoaches, setFreeCoaches] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getFreeCoaches()
      .then(r => setFreeCoaches(r.data))
      .catch(console.error);
  }, []);

  const toggleCoach = (coachId) => {
    setSelectedCoaches(prev =>
      prev.includes(coachId) ? prev.filter(id => id !== coachId) : [...prev, coachId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // 1) Create club
      const res = await createClub(form);
      const clubId = res.data.id;

      // 2) Assign selected coaches to new club
      await Promise.all(
        selectedCoaches.map(coachId => assignCoach(coachId, clubId))
      );

      navigate("/clubs");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create club");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-4">
      <div className="row justify-content-center">
        <div className="col-md-6">
          <div className="card shadow-sm">
            <div className="card-body p-4">
              <h3 className="mb-4">Register New Club</h3>
              {error && <div className="alert alert-danger">{error}</div>}
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label">Name *</label>
                  <input name="name" className="form-control" value={form.name} onChange={handleChange} required />
                </div>
                <div className="mb-3">
                  <label className="form-label">Location</label>
                  <input name="location" className="form-control" value={form.location} onChange={handleChange} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Description</label>
                  <textarea name="description" className="form-control" rows="3" value={form.description} onChange={handleChange} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Logo URL</label>
                  <input name="logo_url" className="form-control" value={form.logo_url} onChange={handleChange} placeholder="https://..." />
                </div>

                {/* Free coaches */}
                {freeCoaches.length > 0 && (
                  <div className="mb-3">
                    <label className="form-label">Assign Coaches</label>
                    <div className="border rounded p-2" style={{ maxHeight: 150, overflowY: "auto" }}>
                      {freeCoaches.map(c => (
                        <div key={c.id} className="form-check">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id={`coach-${c.id}`}
                            checked={selectedCoaches.includes(c.id)}
                            onChange={() => toggleCoach(c.id)}
                          />
                          <label className="form-check-label" htmlFor={`coach-${c.id}`}>
                            {c.username}
                          </label>
                        </div>
                      ))}
                    </div>
                    <small className="text-muted">Select free coaches to assign to this club</small>
                  </div>
                )}

                <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                  {loading ? "Creating…" : "Create Club"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AddClub;
