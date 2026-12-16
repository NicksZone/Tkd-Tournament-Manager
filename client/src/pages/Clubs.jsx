import { Link } from "react-router-dom";
import { getClubs } from "../services/api";
import { useFetch } from "../hooks/useFetch";
import { useSearch } from "../hooks/useSearch";

function Clubs() {
  const { data: clubs, loading } = useFetch(getClubs, []);
  const { search, setSearch, filtered, count, total } = useSearch(clubs || [], ['name', 'location']);

  if (loading) {
    return (
      <div className="d-flex justify-content-center mt-5">
        <div className="spinner-border text-secondary" role="status" />
      </div>
    );
  }

  return (
    <div className="container mt-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">Clubs</h2>
        <span className="text-muted small">{count} of {total}</span>
      </div>
      <div className="input-group mb-4" style={{ maxWidth: 420 }}>
        <input type="search" className="form-control" placeholder="Search by name or location" aria-label="Search clubs" value={search} onChange={e => setSearch(e.target.value)} />
        {search && <button className="btn btn-outline-secondary" onClick={() => setSearch('')}>Clear</button>}
      </div>
      {filtered.length === 0 ? (
        <p className="text-muted text-center py-4">No clubs match "{search}"</p>
      ) : (
        <div className="row">
          {filtered.map((club) => (
            <div key={club.id} className="col-md-6 col-lg-4 mb-4">
              <div className="card h-100">
                {club.logo_url && (
                  <img src={club.logo_url} className="card-img-top" alt={club.name} style={{ height: 160, objectFit: "cover" }} />
                )}
                <div className="card-body">
                  <h5 className="card-title">{club.name}</h5>
                  {club.location && <p className="text-muted small mb-1">{club.location}</p>}
                  {club.description && <p className="card-text small">{club.description}</p>}
                </div>
                <div className="card-footer bg-white border-top-0">
                  <Link to={`/clubs/${club.id}`} className="btn btn-outline-primary btn-sm">View Club</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Clubs;
