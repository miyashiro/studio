
'use server';

/**
 * @fileOverview A flow for crawling and extracting horse racing data from netkeiba.com.
 *
 * - crawlNetkeiba - A function that crawls a netkeiba race URL and extracts structured data.
 * - CrawlNetkeibaInput - The input type for the crawlNetkeiba function.
 * - CrawlNetkeibaOutput - The return type for the crawlNetkeiba function, which is compatible with RaceInfo.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { RaceInfoSchema, type RaceInfo } from './extract-data-from-images'; // Reuse the existing schema

// Input schema for the crawling flow
const CrawlNetkeibaInputSchema = z.object({
  url: z.string().url().describe('The URL of the netkeiba race card page to crawl.'),
});
export type CrawlNetkeibaInput = z.infer<typeof CrawlNetkeibaInputSchema>;

// The output will be a single RaceInfo object.
// Let's make the output schema an array to be consistent with the PDF extraction output.
const CrawlNetkeibaOutputSchema = z.object({
    races: z.array(RaceInfoSchema)
});
export type CrawlNetkeibaOutput = z.infer<typeof CrawlNetkeibaOutputSchema>;


// The main exported function that will be called by server actions.
export async function crawlNetkeiba(input: CrawlNetkeibaInput): Promise<CrawlNetkeibaOutput> {
  return crawlNetkeibaFlow(input);
}


// The Genkit flow implementation
const crawlNetkeibaFlow = ai.defineFlow(
  {
    name: 'crawlNetkeibaFlow',
    inputSchema: CrawlNetkeibaInputSchema,
    outputSchema: CrawlNetkeibaOutputSchema,
  },
  async ({ url }) => {
    try {
        console.log(`Crawling URL: ${url}`);
        const { data: html } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });
        const $ = cheerio.load(html);

        const race: RaceInfo = {
            racecourse_name: 'N/A',
            race_number: 'N/A',
            race_name: 'N/A',
            track_type: 'N/A',
            distance: 'N/A',
            horses: [],
            position: { x: 0, y: 0 } // Position is not applicable for crawling
        };

        // Extract race title and details
        const raceTitle = $('.RaceName').text().trim();
        const raceData01 = $('.RaceData01').text().trim();
        const raceData02 = $('.RaceData02').text().trim();

        // Extract Race Name and Number
        const raceNumberMatch = raceData01.match(/(\d+)R/);
        race.race_number = raceNumberMatch ? `${raceNumberMatch[1]}R` : 'N/A';
        race.race_name = raceTitle;
        
        // Extract Course and Distance from RaceData01
        const courseMatch = raceData01.match(/(芝|ダ|障)\s*(\d+)m/);
        if (courseMatch) {
            race.track_type = courseMatch[1] === '障' ? '障害' : courseMatch[1];
            race.distance = `${courseMatch[2]}m`;
        }

        // Extract Race Date and Course Name from RaceData02
        const raceDateMatch = raceData02.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        if (raceDateMatch) {
            race.race_date = `${raceDateMatch[1]}-${raceDateMatch[2].padStart(2, '0')}-${raceDateMatch[3].padStart(2, '0')}`;
        }
        const courseNameMatch = raceData02.match(/\d回(.*?)\d日目/);
        race.racecourse_name = courseNameMatch ? courseNameMatch[1] : 'N/A';

        // Extract horse data
        $('.HorseList .Horse_Info').each((i, el) => {
             const horseName = $(el).find('.HorseName').text().trim();
             const horseNumber = $(el).closest('tr').find('td').eq(1).text().trim();
            
             if (horseName && horseNumber) {
                 race.horses.push({
                     horse_number: horseNumber,
                     horse_name: horseName,
                 });
             }
        });

        console.log(`Crawled and parsed ${race.horses.length} horses for race ${race.race_name}.`);

        return { races: [race] };

    } catch (error) {
      console.error('Error during crawling or parsing:', error);
      if (axios.isAxiosError(error)) {
          throw new Error(`Failed to fetch the URL: ${error.message}`);
      }
      throw new Error(`An error occurred during the crawling process.`);
    }
  }
);
