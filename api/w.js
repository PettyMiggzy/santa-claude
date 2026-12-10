// A build's page (/w/<id> is rewritten here), its sandboxed toy (&raw=1) and its share image (&og=1)
import { handleBuildPage } from '../server/wpage.js';

export default {
  fetch(request) {
    return handleBuildPage(request, process.env);
  },
};
