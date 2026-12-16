import { Link } from 'react-router-dom';

const STATUS = {
  upcoming: { label: 'Upcoming', cls: 'bg-primary-subtle text-primary-emphasis' },
  active: { label: 'In progress', cls: 'bg-success-subtle text-success-emphasis' },
  completed: { label: 'Archived', cls: 'bg-secondary-subtle text-secondary-emphasis' },
};

export const StatusBadge = ({ status }) => {
  const s = STATUS[status];
  return s ? <span className={`badge ${s.cls}`}>{s.label}</span> : null;
};

export const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Date TBA';

const TournamentCard = ({ tournament }) => (
  <div className="col-md-6 col-lg-4 mb-4">
    <Link to={`/tournament/${tournament.id}`} className="card-link-plain">
      <div className="card h-100">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="small text-muted">{formatDate(tournament.date)}</span>
            <StatusBadge status={tournament.status} />
          </div>
          <h5 className="card-title mb-1">{tournament.name}</h5>
          {tournament.location && <div className="small text-muted mb-2">{tournament.location}</div>}
          {tournament.description && (
            <p className="card-text small mb-0 line-clamp-2">{tournament.description}</p>
          )}
        </div>
      </div>
    </Link>
  </div>
);

export default TournamentCard;
