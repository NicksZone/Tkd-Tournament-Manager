import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/tournaments', label: 'Tournaments' },
  { to: '/athletes', label: 'Athletes' },
  { to: '/rankings', label: 'Rankings' },
  { to: '/clubs', label: 'Clubs' },
];

const Navbar = () => {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Bootstrap's JS isn't loaded, so the mobile menu is toggled with state.
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => { setOpen(false); }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark app-navbar">
      <div className="container">
        <Link className="navbar-brand" to="/">Athlete Tournament System</Link>
        <button
          className="navbar-toggler"
          type="button"
          aria-controls="navbarNav"
          aria-expanded={open}
          aria-label="Toggle navigation"
          onClick={() => setOpen(o => !o)}
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className={`collapse navbar-collapse${open ? ' show' : ''}`} id="navbarNav">
          <ul className="navbar-nav me-auto">
            {links.map(l => (
              <li className="nav-item" key={l.to}>
                <NavLink className="nav-link" to={l.to}>{l.label}</NavLink>
              </li>
            ))}
          </ul>
          <ul className="navbar-nav align-items-lg-center">
            {isAuthenticated ? (
              <>
                {user?.role === 'staff' && (
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/admin">Admin</NavLink>
                  </li>
                )}
                {user?.role === 'coach' && (
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/coach">Coach Panel</NavLink>
                  </li>
                )}
                <li className="nav-item ms-lg-3 me-lg-3 my-2 my-lg-0">
                  <span className="navbar-text text-light small">
                    {user?.username}
                    <span className="text-white-50 ms-1">· {user?.role}</span>
                  </span>
                </li>
                <li className="nav-item">
                  <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
                    Log out
                  </button>
                </li>
              </>
            ) : (
              <li className="nav-item">
                <NavLink className="nav-link" to="/login">Staff login</NavLink>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
