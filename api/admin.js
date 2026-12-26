import { endpoint } from '../server/http.js';
import { handleAdmin } from '../server/admin.js';

export const POST = endpoint(handleAdmin);
