
'use server';

/**
 * @fileOverview A flow for getting a list of race courses and their race links for a specific date.
 *
 * - getRaceCoursesByDate - A function that scrapes netkeiba for a given date.
 * - GetRaceCoursesByDateInput - The input type for the function.
 * - GetRaceCoursesByDateOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import axios from 'axios';
import * as cheerio from 'cheerio';

const RaceCourseSchema = z.object({
  name: z.string().describe("The name of the race course, e.g., '東京'."),
  raceCount: z.number().describe("The number of races at this course for the day."),
  raceLinks: z.array(z.string().url()).describe("An array of URLs to each individual race page."),
});

const GetRaceCoursesByDateInputSchema = z.object({
  year: z.string().describe('The year (YYYY).'),
  month: z.string().describe('The month (1-12).'),
  day: z.string().describe('The day (1-31).'),
});

const GetRaceCoursesByDateOutputSchema = z.object({
  courses: z.array(RaceCourseSchema).describe("An array of race courses holding races on the specified date."),
  htmlContent: z.string().optional().describe("The raw HTML content of the crawled page for debugging."),
  fetchedUrl: z.string().url().optional().describe("The exact URL that was crawled."),
});

export type RaceCourse = z.infer<typeof RaceCourseSchema>;
export type GetRaceCoursesByDateInput = z.infer<typeof GetRaceCoursesByDateInputSchema>;
export type GetRaceCoursesByDateOutput = z.infer<typeof GetRaceCoursesByDateOutputSchema>;


export async function getRaceCoursesByDate(input: GetRaceCoursesByDateInput): Promise<GetRaceCoursesByDateOutput> {
  return getRaceCoursesByDateFlow(input);
}


const getRaceCoursesByDateFlow = ai.defineFlow(
  {
    name: 'getRaceCoursesByDateFlow',
    inputSchema: GetRaceCoursesByDateInputSchema,
    outputSchema: GetRaceCoursesByDateOutputSchema,
  },
  async ({ year, month, day }) => {
    const url = `https://race.netkeiba.com/top/race_list.html?kaisai_date=${year}${month.padStart(2,'0')}${day.padStart(2,'0')}`;
    try {
        console.log(`Getting race courses from: ${url}`);
        
        const { data: htmlBuffer } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            responseType: 'arraybuffer'
        });
        
        const decoder = new TextDecoder('euc-jp');
        const decodedHtml = decoder.decode(htmlBuffer);

        const $ = cheerio.load(decodedHtml);
        const raceCourses: RaceCourse[] = [];

        $('.RaceList_Box').each((i, el) => {
            const courseNameText = $(el).find('.RaceList_DateTitle').text().trim();
            const courseNameMatch = courseNameText.match(/(\d+回)?(.*?)(\d+日目)?/);
            const courseName = courseNameMatch ? courseNameMatch[2]?.trim() : 'N/A';
            if (!courseName) return;

            const raceLinks: string[] = [];
            $(el).find('.RaceList_Item02 a').each((j, raceLink) => {
                const href = $(raceLink).attr('href');
                if (href && href.includes('/race/shutuba.html?race_id=')) {
                    // The href is relative, so we need to make it absolute.
                    const absoluteUrl = new URL(href, 'https://race.netkeiba.com/').href;
                    raceLinks.push(absoluteUrl);
                }
            });
            
            if(raceLinks.length > 0) {
                raceCourses.push({
                    name: courseName,
                    raceCount: raceLinks.length,
                    raceLinks: raceLinks
                });
            }
        });
        
        console.log(`Found ${raceCourses.length} race courses for the specified date.`);
        return { courses: raceCourses, htmlContent: decodedHtml, fetchedUrl: url };

    } catch (error) {
      console.error('Error during course fetching or parsing:', error);
      if (axios.isAxiosError(error)) {
          throw new Error(`Failed to fetch the URL: ${error.message}`);
      }
      throw new Error(`An error occurred during the course fetching process.`);
    }
  }
);
