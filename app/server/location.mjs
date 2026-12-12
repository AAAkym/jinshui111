import { homedir } from 'node:os';
import { resolve } from 'node:path';

// Avoid placing the ledger (including VAPID keys) in a served Vite directory.
export function dataDir(mode) {
  if(process.env.MARKET_DATA_DIR)return resolve(process.env.MARKET_DATA_DIR);
  return resolve(process.env.XDG_STATE_HOME||resolve(homedir(),'.local/state'),'jinshui111',mode);
}
