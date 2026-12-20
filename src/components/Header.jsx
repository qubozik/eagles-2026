import { NavLink } from 'react-router';
import TeamLogo from './TeamLogo';

const EAGLES_LOGO = 'https://a.espncdn.com/i/teamlogos/nfl/500/phi.png';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/schedule', label: 'Schedule' },
  { to: '/roster', label: 'Roster' },
  { to: '/stats', label: 'Stats' },
  { to: '/news', label: 'News' },
  { to: '/injuries', label: 'Injuries' },
];

export default function Header() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <NavLink
          to="/"
          end
          className="brand"
          aria-label="Eagles 2026 Season Overview home"
        >
          <TeamLogo
            logo={EAGLES_LOGO}
            abbreviation="PHI"
            name="Philadelphia Eagles"
            size={40}
          />
          <span className="brand__text">
            <span className="brand__title">Eagles 2026</span>
            <span className="brand__subtitle">Season Overview</span>
          </span>
        </NavLink>

        <nav aria-label="Primary">
          <ul className="nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `nav-link${isActive ? ' nav-link--active' : ''}`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
