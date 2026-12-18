import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { brand, githubUrl, languages } from '../../content';
import { alternatePath, marketHrefFor, pathFor } from '../routing';
import { AccountMenu } from './AccountMenu';
import { Icon } from './Icon';
import { ThemeSegment } from './ThemeSegment';

const navOrder = ['home', 'documents', 'news', 'market', 'download'];

function NavigationLinks({ lang, className, onClick }) {
  const { nav } = languages[lang];
  const external = { market: marketHrefFor(lang) };
  return navOrder.map((key) =>
    external[key] ? (
      <a className={className} href={external[key]} key={key} onClick={onClick} rel="noreferrer" target="_blank">
        {nav[key]}
      </a>
    ) : (
      <NavLink
        key={key}
        className={({ isActive }) => `${className}${isActive ? ' is-active' : ''}`}
        end={key === 'home'}
        onClick={onClick}
        to={pathFor(lang, key)}
      >
        {nav[key]}
      </NavLink>
    ),
  );
}

export function Header({ lang, pageKey, theme, auth }) {
  const copy = languages[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <header className="site-header">
      <NavLink className="brand" to={pathFor(lang, 'home')}>
        <img className="brand-logo" src={brand.logo} alt="" />
        <span>{brand.name}</span>
      </NavLink>

      <nav className="site-nav" aria-label="Primary navigation">
        <NavigationLinks lang={lang} className="nav-link" />
      </nav>

      <div className="header-actions">
        <ThemeSegment lang={lang} mode={theme.mode} setMode={theme.setMode} />
        <NavLink className="language-switch" to={alternatePath(lang, pageKey)}>
          {copy.switchLabel}
        </NavLink>
        <AccountMenu auth={auth} lang={lang} />
        <button
          className="menu-button"
          type="button"
          aria-controls="mobile-menu"
          aria-expanded={menuOpen}
          aria-label="Toggle menu"
          onClick={() => setMenuOpen((value) => !value)}
        >
          <Icon type={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>

      <div className={`mobile-nav${menuOpen ? ' is-open' : ''}`} id="mobile-menu" hidden={!menuOpen}>
        <NavigationLinks lang={lang} className="mobile-link" onClick={() => setMenuOpen(false)} />
        {auth.user ? (
          <>
            <a
              className="mobile-link"
              href={pathFor(lang, 'profile')}
              rel="noopener noreferrer"
              target="_blank"
            >
              {copy.shared.openProfile}
            </a>
            <button className="mobile-link mobile-action" type="button" onClick={auth.logout}>
              {copy.shared.logout}
            </button>
            {auth.error ? <p className="mobile-menu-error">{auth.error}</p> : null}
          </>
        ) : (
          <NavLink className="mobile-link" to={pathFor(lang, 'login')}>
            {copy.nav.login}
          </NavLink>
        )}
        <a className="mobile-link" href={githubUrl} rel="noreferrer" target="_blank">
          {copy.nav.github}
        </a>
        <NavLink className="mobile-link" to={alternatePath(lang, pageKey)}>
          {copy.switchLabel}
        </NavLink>
        <ThemeSegment compact lang={lang} mode={theme.mode} setMode={theme.setMode} />
      </div>
    </header>
  );
}
