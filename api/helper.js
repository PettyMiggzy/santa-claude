// Santa's #1 Helper: the live AI host's shared room
import { handleHelper } from '../server/helper.js';

export default {
  fetch(request) {
    return handleHelper(request, process.env);
  },
};
