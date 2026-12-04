import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { AppProvider } from './lib/store.jsx';
import Home from './pages/Home.jsx';
import { FilmPage, FilmsPage, PrebookPage, PromosPage } from './pages/Films.jsx';
import { PlayPage, TitlePage } from './pages/Play.jsx';
import LegacyPage from './pages/Gallery.jsx';
import CinemaGallery from './pages/CinemaGallery.jsx';
import { AccountPage, AuthPage } from './pages/Account.jsx';
import AdminPage from './pages/Admin.jsx';
import '@fontsource/big-shoulders-display/700';
import '@fontsource/big-shoulders-display/800';
import '@fontsource/big-shoulders-display/900';
import '@fontsource/familjen-grotesk/400';
import '@fontsource/familjen-grotesk/500';
import '@fontsource/familjen-grotesk/600';
import './styles/global.css';

const NotFound = () => (
  <div className="page-top section wrap">
    <h1 className="page-title">Reel missing</h1>
    <p>This page does not exist. It may have moved.</p>
    <Link to="/" className="btn btn--bulb">Go to the home page</Link>
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="films" element={<FilmsPage />} />
            <Route path="films/:slug" element={<FilmPage />} />
            <Route path="prebook" element={<PrebookPage />} />
            <Route path="promos" element={<PromosPage />} />
            <Route path="play" element={<PlayPage />} />
            <Route path="play/:slug" element={<TitlePage />} />
            <Route path="legacy" element={<LegacyPage />} />
            <Route path="gallery" element={<CinemaGallery />} />
            <Route path="signin" element={<AuthPage mode="login" />} />
            <Route path="register" element={<AuthPage mode="register" />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>
);
