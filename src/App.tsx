import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'
import Assess from './pages/Assess'
import Report from './pages/Report'
import Progress from './pages/Progress'
import ProfilePage from './pages/ProfilePage'
import Scouting from './pages/Scouting'
import Method from './pages/Method'
import Academy from './pages/Academy'

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#131f36" />
      <path d="M14 20h36v26H14z" fill="none" stroke="#22d3a6" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="32" cy="33" r="6" fill="#f5b83d" />
    </svg>
  )
}

export default function App() {
  const { pathname } = useLocation()
  // Braces matter: newer Chromium returns a Promise from scrollTo, which React would treat as a cleanup function.
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <nav className="nav">
        <div className="container nav-inner">
          <Link to="/" className="brand"><Logo /><span>Keeper<b>IQ</b></span></Link>
          <div className="nav-links">
            <NavLink to="/app" end>Dashboard</NavLink>
            <NavLink to="/app/assess">New assessment</NavLink>
            <NavLink to="/academy">Academy</NavLink>
            <NavLink to="/app/progress">Analytics</NavLink>
            <NavLink to="/app/profile">Profile</NavLink>
            <NavLink to="/scouting">Scouting</NavLink>
            <NavLink to="/method">Method</NavLink>
          </div>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<Dashboard />} />
        <Route path="/app/assess" element={<Assess />} />
        <Route path="/app/report/:id" element={<Report />} />
        <Route path="/app/progress" element={<Progress />} />
        <Route path="/app/profile" element={<ProfilePage />} />
        <Route path="/academy" element={<Academy />} />
        <Route path="/scouting" element={<Scouting />} />
        <Route path="/method" element={<Method />} />
        <Route path="*" element={<div className="container page empty"><h2>Page not found</h2><Link className="btn" to="/">Go home</Link></div>} />
      </Routes>
      <footer className="footer">
        <div className="container row" style={{ justifyContent: 'space-between' }}>
          <span>© {new Date().getFullYear()} KeeperIQ · Train. Analyse. Improve. Get Discovered.</span>
          <span>Videos are analysed on your device and never uploaded without your consent.</span>
        </div>
      </footer>
    </>
  )
}
