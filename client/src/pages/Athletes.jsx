import AthleteCard from '../components/AthleteCard';
import { getAthletes } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useSearch } from '../hooks/useSearch';

const Athletes = () => {
  const { data: athletes, loading, error } = useFetch(getAthletes, []);
  const { search, setSearch, filtered, count, total } = useSearch(athletes || [], ['first_name', 'last_name']);

  if (loading) return <div className="text-center mt-5"><div className="spinner-border text-secondary" role="status" /></div>;
  if (error) return <div className="container mt-5"><div className="alert alert-danger">{error}</div></div>;

  return (
    <div className="container mt-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">Athletes</h2>
        <span className="text-muted small">{count} of {total}</span>
      </div>
      <div className="input-group mb-4" style={{ maxWidth: 420 }}>
        <input type="search" className="form-control" placeholder="Search by name" aria-label="Search athletes" value={search} onChange={e => setSearch(e.target.value)} />
        {search && <button className="btn btn-outline-secondary" onClick={() => setSearch('')}>Clear</button>}
      </div>
      {filtered.length === 0 ? (
        <p className="text-muted text-center py-4">No athletes match "{search}"</p>
      ) : (
        <div className="row">
          {filtered.map(athlete => (
            <AthleteCard key={athlete.id} athlete={athlete} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Athletes;