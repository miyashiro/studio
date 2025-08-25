
import { config } from 'dotenv';
config();

import '@/ai/flows/extract-data-from-images.ts';
import '@/ai/flows/analyze-key-stats.ts';
import '@/ai/flows/crawl-netkeiba.ts';
