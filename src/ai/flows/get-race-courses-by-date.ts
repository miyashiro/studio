
'use server';

/**
 * @fileOverview A flow for getting a list of race courses and their race links for a specific date from the smartphone site.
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
    const url = `https://race.sp.netkeiba.com/?pid=race_list&kaisai_date=${year}${month.padStart(2,'0')}${day.padStart(2,'0')}`;
    try {
        console.log(`Getting race courses from SP site: ${url}`);
        
        const { data: htmlBuffer } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 13_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Mobile/15E148 Safari/604.1'
            },
            responseType: 'arraybuffer'
        });
        
        const decoder = new TextDecoder('euc-jp');
        const decodedHtml = decoder.decode(htmlBuffer);

        const $ = cheerio.load(decodedHtml);
        const raceCourses: RaceCourse[] = [];
        
        // The SP site lists all races for a single course on one page.
        // We will find all course boxes and process them.
        $('.RaceList_Box').each((i, el) => {
            const courseName = $(el).find('.JyoName').text().trim();
            if (!courseName) return;

            const raceLinks: string[] = [];
            // Find all list items inside the course box
            $(el).find('li a').each((j, raceLink) => {
                const href = $(raceLink).attr('href');
                // We are looking for the "shutuba" (entry list) link specifically
                 if (href && href.includes('/race/shutuba.html?race_id=')) {
                    // The href is relative, so we need to make it absolute for the SP site.
                    const absoluteUrl = new URL(href, 'https://sp.netkeiba.com/').href;
                    raceLinks.push(absoluteUrl);
                }
            });
            
            // If we found links, add the course to our list
            if(raceLinks.length > 0) {
                 // Remove duplicates
                const uniqueLinks = [...new Set(raceLinks)];
                raceCourses.push({
                    name: courseName,
                    raceCount: uniqueLinks.length,
                    raceLinks: uniqueLinks
                });
            }
        });

        console.log(`Found ${raceCourses.length} race courses for the specified date from SP site.`);
        return { courses: raceCourses, htmlContent: decodedHtml, fetchedUrl: url };

    } catch (error) {
      console.error(`Error during course fetching or parsing from SP site URL: ${url}`, error);
      if (axios.isAxiosError(error)) {
          throw new Error(`Failed to fetch the URL: ${error.message} at ${url}`);
      }
      throw new Error(`An error occurred during the course fetching process for URL: ${url}`);
    }
  }
);
