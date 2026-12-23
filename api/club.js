// Vercel serverless function: POST /api/club (see server/club.js)
import { handleClub } from '../server/club.js';

export default {
  fetch(request) {
    return handleClub(request, process.env);
  },
};
