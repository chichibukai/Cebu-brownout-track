import { resultsPage } from '../lib/pages.js';
import { sendPage } from '../lib/http.js';

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  sendPage(res, await resultsPage(url.searchParams));
}
