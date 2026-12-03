import { checkPage } from '../lib/pages.js';
import { sendPage } from '../lib/http.js';

export default async function handler(req, res) {
  sendPage(res, await checkPage());
}
