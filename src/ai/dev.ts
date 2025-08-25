
import { config } from 'dotenv';
config();

import '@/ai/flows/extract-data-from-images.ts';
import '@/ai/flows/analyze-key-stats.ts';
import '@/ai/flows/crawl-netkeiba.ts';
import '@/ai/flows/get-race-courses-by-date.ts';
import '@/ai/flows/get-race-dates-by-month.ts';
