import { endpoint } from '../server/http.js';
import { handleAuth } from '../server/accounts.js';

export const POST = endpoint(handleAuth);
