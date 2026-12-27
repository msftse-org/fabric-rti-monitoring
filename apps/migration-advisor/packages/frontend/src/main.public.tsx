import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import './styles.css';
import './conventions.css';
import { PublicSite } from './PublicSite';
import './public-site.css';
import './public-planner.css';
import './public-otel.css';
import './brief.css';
import { PlannerApp } from './PlannerApp';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><PlannerApp publicSite={PublicSite}/></React.StrictMode>,
);
