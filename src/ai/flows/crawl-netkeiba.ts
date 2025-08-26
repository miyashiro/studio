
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
import type { RaceInfo, HorseInfo } from './extract-data-from-images'; // Only import types

// Re-define schemas here to avoid importing objects from a 'use server' file.
const HorseInfoSchema = z.object({
    score: z.string().describe("The horse's score, like '50.5' or '-'.").optional(),
    diff: z.string().describe("The score difference, like '(+4)' or '-'.").optional(),
    horse_number: z.string().describe("The horse's number, like '1' or '13'.").optional(),
    evaluation: z.string().describe("The evaluation symbol, like '△'. Can be one of ◎, ◯, ▲, △, ★, ✕, ☆, ○, ×.").optional(),
    horse_name: z.string().describe("The horse's name, like 'ローンウルフ'.").optional(),
    raw_horse_text: z.string().describe("The raw, unparsed text extracted for the horse.").optional(),
});

const RaceInfoSchema = z.object({
    race_date: z.string().describe("The date of the race, like '2024-07-28'.").optional(),
    racecourse_name: z.string().describe("The racecourse name, like '新潟'."),
    race_number: z.string().describe("The race number, like '1R'."),
    race_name: z.string().describe("The race name, like '障害未勝利'."),
    track_type: z.string().describe("The track type, like '障害', 'ダート', or '芝'."),
    distance: z.string().describe("The race distance, like '2850m' or '1200m'."),
    raw_header_text: z.string().describe("The raw, unparsed text extracted from the race header.").optional(),
    position: z.object({
        x: z.number().describe("The x-coordinate of the top-left corner of the race information text block, based on the rendered page view where the top-left of the page is {x:0, y:0}."),
        y: z.number().describe("The y-coordinate of the top-left corner of the race information text block, based on the rendered page view where the top-left of the page is {x:0, y:0}.")
    }).describe("The top-left position of the race header text block.").optional(), // Make optional as it doesn't exist for crawling
    horses: z.array(HorseInfoSchema).describe("An array of all horse objects belonging to this race.")
});


// Input schema for the crawling flow
const CrawlNetkeibaInputSchema = z.object({
  urls: z.array(z.string().url()).describe('An array of URLs of the netkeiba race card pages to crawl.'),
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

const crawlSingleUrl = async (url: string): Promise<RaceInfo> => {
    console.log(`Crawling URL: ${url}`);
    const { data: htmlBuffer } = await axios.get(url.replace('result','shutuba'), {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        },
        responseType: 'arraybuffer'
    });

    const decoder = new TextDecoder('euc-jp');
    const html = decoder.decode(htmlBuffer);

    const $ = cheerio.load(html);

    const race: RaceInfo = {
        racecourse_name: 'N/A',
        race_number: 'N/A',
        race_name: 'N/A',
        track_type: 'N/A',
        distance: 'N/A',
        horses: [],
        // position is not applicable for crawling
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
    $('.HorseList .Horse_Info_Tr').each((i, el) => {
         const horseName = $(el).find('.HorseName').text().trim();
         const horseNumber = $(el).find('.Umaban').text().trim();
        
         if (horseName && horseNumber) {
             const horse: HorseInfo = {
                 horse_number: horseNumber,
                 horse_name: horseName,
             };
             race.horses.push(horse);
         }
    });

    console.log(`Crawled and parsed ${race.horses.length} horses for race ${race.race_name}.`);

    return race;
}

// The Genkit flow implementation
const crawlNetkeibaFlow = ai.defineFlow(
  {
    name: 'crawlNetkeibaFlow',
    inputSchema: CrawlNetkeibaInputSchema,
    outputSchema: CrawlNetkeibaOutputSchema,
  },
  async ({ urls }) => {
    try {
        const promises = urls.map(url => crawlSingleUrl(url));
        const results = await Promise.all(promises);
        
        // Sort results by race number
        results.sort((a, b) => {
            const numA = a.race_number ? parseInt(a.race_number.replace('R', ''), 10) : 0;
            const numB = b.race_number ? parseInt(b.race_number.replace('R', ''), 10) : 0;
            return numA - numB;
        });

        return { races: results };

    } catch (error) {
      console.error('Error during crawling or parsing:', error);
      if (axios.isAxiosError(error)) {
          throw new Error(`Failed to fetch the URL: ${error.message}`);
      }
      throw new Error(`An error occurred during the crawling process.`);
    }
  }
);
