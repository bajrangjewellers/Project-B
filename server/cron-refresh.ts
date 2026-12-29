/**
 * Standalone CLI script for Hostinger Cron Job.
 *
 * Schedule after official IBJA AM (~12:30 IST) and PM (~18:30 IST) publications.
 * Example (IST = UTC + 5:30):
 *   12:40 IST = 07:10 UTC  ->  10 7 * * 1-5
 *   18:40 IST = 13:10 UTC  ->  10 13 * * 1-5
 *
 * Command:
 *   cd /path/to/app && npm run cron:rates
 */

import { config } from './config.js';
import { closeDatabase, initDatabase } from './db.js';
import { refreshLiveSpotRates, refreshRatesFromIbja } from './services/rates.js';

async function main(): Promise<void> {
  await initDatabase();
  const result = config.ibja.configured
    ? await refreshRatesFromIbja('cron-cli')
    : await refreshLiveSpotRates('cron-cli', { force: true });
  console.log(`[CRON] status=${result.status} saved=${result.recordsSaved} msg=${result.message}`);
  await closeDatabase();
  process.exit(result.status === 'error' ? 1 : 0);
}

main().catch((err) => {
  console.error('[CRON] Fatal error:', err);
  process.exit(1);
});
