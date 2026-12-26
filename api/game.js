import { endpoint } from '../server/http.js';
import { handleGame } from '../server/game.js';

export const POST = endpoint(handleGame);
