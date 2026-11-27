/**
 * Frontend configuration.
 * The API base URL is detected automatically so the same files work whether the
 * pages are served by Express (http://localhost:5000) or by VS Code Live Server
 * (http://localhost:5500).
 */
const params = new URLSearchParams(window.location.search);
const override = window.__CLF_API_ORIGIN__ || params.get('api');

function detectApiOrigin() {
  if (override) return String(override).replace(/\/$/, '');

  const { protocol, hostname, port } = window.location;

  // Opened directly from the file system
  if (protocol === 'file:') return 'http://localhost:5000';

  // Served by the Express server itself -> same origin
  if (['5000', '3000', '8080', ''].includes(port)) return '';

  // Served by another dev server (Live Server) -> talk to the backend on :5000
  return `${protocol}//${hostname}:5000`;
}

export const API_ORIGIN = detectApiOrigin();
export const API_BASE = `${API_ORIGIN}/api`;

export const CATEGORIES = [
  'Electronics',
  'Mobile Phones',
  'Wallets',
  'ID Cards',
  'Books and Notes',
  'Bags',
  'Clothing',
  'Accessories',
  'Keys',
  'Other',
];

/** Common campus locations used as suggestions in the report forms. */
export const CAMPUS_LOCATIONS = [
  'Central Library',
  'Main Canteen',
  'Lecture Hall Block A',
  'Lecture Hall Block B',
  'Computer Lab 1',
  'Computer Lab 2',
  'Sports Complex',
  'Sports Complex Ground',
  'Examination Hall',
  'Hostel Block A',
  'Hostel Block B',
  'Hostel Block C',
  'Parking Area',
  'Bus Bay near Main Gate',
  'Main Gate',
  'Admin Block',
  'Auditorium',
];

export const BUILD = {
  version: '1.0.0',
  label: 'Campus Lost & Found v1.0.0',
};
