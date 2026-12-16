import { getTournaments } from '../services/api';
import TournamentCard from '../components/TournamentCard';
import { useFetch } from '../hooks/useFetch';

const Tournaments = () => {
  const { data: tournaments, loading, error } = useFetch(getTournaments, []);

  if (loading) return <div className="text-center mt-5"><div className="spinner-border text-secondary" role="status" /></div>;
  if (error) return <div className="container mt-5"><div className="alert alert-danger">{error}</div></div>;

  return (
    <div className="container mt-5">
      <div className="d-flex justify-content-between align-items-baseline mb-4">
        <h2 className="mb-0">Tournaments</h2>
        <span className="text-muted small">{tournaments?.length || 0} total</span>
      </div>
      {tournaments?.length ? (
        <div className="row">
          {tournaments.map((tournament) => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))}
        </div>
      ) : (
        <p className="text-muted">No tournaments yet.</p>
      )}
    </div>
  );
};

export default Tournaments;
