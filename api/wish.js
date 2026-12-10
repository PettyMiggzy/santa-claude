// Santa's Workshop: POST /api/wish (make a wish, pay for extra builds, count a play), GET /api/wish?id= | ?quota=1
import { waitUntil } from '@vercel/functions';
import { handleWish } from '../server/workshop.js';

export default {
  fetch(request) {
    return handleWish(request, process.env, { waitUntil });
  },
};
