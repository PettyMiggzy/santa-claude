// The Nice List: join it, read it, and each number's page (/list/47) and card (&og=1)
import { handleNice } from '../server/nice.js';

export default {
  fetch(request) {
    return handleNice(request, process.env);
  },
};
