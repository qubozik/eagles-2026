import { Link, Route, Routes } from 'react-router';
import Footer from './components/Footer';
import Header from './components/Header';
import SectionHeading from './components/SectionHeading';
import Home from './pages/Home';
import Schedule from './pages/Schedule';

function NotFound() {
  return (
    <div className="container page not-found">
      <SectionHeading
        as="h1"
        title="Page not found"
        subtitle="That page doesn't exist. Use the navigation above to get back to the season overview."
      />
      <Link className="button" to="/">
        Back to Home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Header />
      <main id="main-content" className="site-main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
