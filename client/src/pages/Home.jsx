import { Link } from 'react-router-dom';
import { getTournaments } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import TournamentCard from '../components/TournamentCard';

const Home = () => {
  const { data: tournaments, loading } = useFetch(getTournaments, []);
  const recent = (tournaments || []).slice(0, 3);

  return (
    <div className="container mt-5">
      <div className="row align-items-end mb-5">
        <div className="col-lg-8">
          <h1 className="h2 mb-2">Athlete Tournament System</h1>
          <p className="text-muted mb-0">
            Taekwondo tournaments from registration and weigh-in to seeded brackets and season rankings.
          </p>
        </div>
        <div className="col-lg-4 text-lg-end mt-3 mt-lg-0">
          <Link to="/tournaments" className="btn btn-primary me-2">Tournaments</Link>
          <Link to="/rankings" className="btn btn-outline-secondary">Rankings</Link>
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-baseline">
        <div className="section-label">Recent tournaments</div>
        {tournaments?.length > 3 && <Link to="/tournaments" className="small">View all</Link>}
      </div>

      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-secondary" role="status" /></div>
      ) : recent.length ? (
        <div className="row">
          {recent.map(t => <TournamentCard key={t.id} tournament={t} />)}
        </div>
      ) : (
        <p className="text-muted">No tournaments yet.</p>
      )}
    </div>
  );
};

export default Home;
