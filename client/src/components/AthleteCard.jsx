import { Link } from 'react-router-dom';

const AthleteCard = ({ athlete }) => {
  const category = athlete.weight_categories;
  const points = athlete.athlete_category_points?.[0]?.points || athlete.ranking_points || 0;
  const meta = [
    athlete.gender && athlete.gender[0].toUpperCase() + athlete.gender.slice(1),
    athlete.computed_age_group_name,
    athlete.country,
  ].filter(Boolean).join(' · ');

  return (
    <div className="col-lg-4 col-sm-6 mb-4">
      <Link to={`/athletes/${athlete.id}`} className="card-link-plain">
        <div className="card h-100">
          <div className="card-body d-flex flex-column">
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <h5 className="card-title mb-1">{athlete.first_name} {athlete.last_name}</h5>
                <div className="small text-muted">{meta || '—'}</div>
              </div>
              <div className="text-end ms-3">
                <div className="fw-semibold">{points}</div>
                <div className="small text-muted">pts</div>
              </div>
            </div>
            <dl className="row small mb-0 mt-3">
              <dt className="col-4 fw-normal text-muted">Weight</dt>
              <dd className="col-8 mb-1">
                {category?.name || '—'}{category?.weight ? ` (${category.weight} kg)` : ''}
              </dd>
              <dt className="col-4 fw-normal text-muted">Club</dt>
              <dd className="col-8 mb-0">{athlete.clubs?.name || '—'}</dd>
            </dl>
          </div>
        </div>
      </Link>
    </div>
  );
};

export default AthleteCard;
