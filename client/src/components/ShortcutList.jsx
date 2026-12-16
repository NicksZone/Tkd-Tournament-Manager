import { Link } from 'react-router-dom';

// A titled card of navigation rows: title, one-line description, chevron.
const ShortcutList = ({ title, items }) => (
  <div className="card h-100">
    {title && <div className="card-header section-label mb-0 py-2">{title}</div>}
    <div className="list-group list-group-flush">
      {items.map(item => (
        <Link
          key={item.to}
          to={item.to}
          className="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3"
        >
          <span>
            <span className="d-block fw-medium">{item.title}</span>
            <span className="small text-muted">{item.desc}</span>
          </span>
          <span className="text-muted ms-3" aria-hidden="true">›</span>
        </Link>
      ))}
    </div>
  </div>
);

export default ShortcutList;
