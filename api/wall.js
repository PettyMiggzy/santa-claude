// The Workshop Wall: GET /api/wall?sort=new|top
import { handleWall } from '../server/workshop.js';

export default {
  fetch(request) {
    return handleWall(request, process.env);
  },
};
