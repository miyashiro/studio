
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
    const kaisaiDate = `${year}${month.padStart(2, '0')}${day.padStart(2, '0')}`;
    const url = `https://race.sp.netkeiba.com/?pid=race_list&kaisai_date=${kaisaiDate}`;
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
        
        const courseTabs = $('.jyo_tab li[id]');

        if (courseTabs.length > 0) {
            // Logic for pages with multiple race courses in tabs
            for (const tab of courseTabs) {
              const courseId = $(tab).attr('id')?.replace('cd', '');
              const courseName = $(tab).find('a').text().trim();
              
              if (courseId && courseName) {
                const coursePageUrl = `https://race.sp.netkeiba.com/?pid=race_list&kaisai_date=${kaisaiDate}&jyo_cd=${courseId}`;
                console.log(`Fetching races for ${courseName} from ${coursePageUrl}`);
                
                 const { data: courseHtmlBuffer } = await axios.get(coursePageUrl, {
                    headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 13_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Mobile/15E148 Safari/604.1' },
                    responseType: 'arraybuffer'
                });
                const courseHtml = decoder.decode(courseHtmlBuffer);
                const $$ = cheerio.load(courseHtml);

                const raceLinks: string[] = [];
                // Find the race list for the specific course, which might not be the first one
                $$(`.RaceList_SlideBoxItem`).each((idx, slideItem) => {
                  const itemHtml = $$(slideItem).html();
                  const raceInfo = $$(`.RaceList_SlideBoxItem:eq(${idx}) .RaceInformation .RaceInformation_Item`).text();

                  // Heuristic to check if this slide item belongs to the current course
                  // This is brittle, depends on the course name being in the race info.
                  // A better way would be to check the ajax response, but for now this might work.
                  // The initial HTML contains all slide items, but only one is visible. When we fetch the course-specific URL, it's the same.
                  // The JS on the page then shows the correct one. Here, we parse the correct one based on the course name.
                  if (itemHtml && itemHtml.includes(courseName)) {
                     $$(slideItem).find('.RaceList_Main_Box a').each((_, raceLink) => {
                       const href = $$(raceLink).attr('href');
                       if (href) {
                           const absoluteUrl = new URL(href, 'https://race.sp.netkeiba.com/').toString();
                           // Ensure we get the entry page, not the result page.
                           const shutubaUrl = absoluteUrl.includes('shutuba') ? absoluteUrl : absoluteUrl.replace('race_result', 'race_shutuba').replace(/&?rf=race_list/g, '');
                           if (!raceLinks.includes(shutubaUrl)) {
                               raceLinks.push(shutubaUrl);
                           }
                       }
                    });
                  }
                });

                const uniqueLinks = [...new Set(raceLinks)];
                if(uniqueLinks.length > 0) {
                    raceCourses.push({
                        name: courseName,
                        raceCount: uniqueLinks.length,
                        raceLinks: uniqueLinks
                    });
                }
              }
            }
        } else {
          // Fallback for pages with a single race course and no tabs
           const courseName = $('.RaceList_DateTitle .JyoName').text().trim();
            if (courseName) {
                const raceLinks: string[] = [];
                $('.RaceList_Main_Box a').each((j, raceLink) => {
                    const href = $(raceLink).attr('href');
                    if (href) {
                        const absoluteUrl = new URL(href, 'https://race.sp.netkeiba.com/').toString();
                        const shutubaUrl = absoluteUrl.includes('shutuba') ? absoluteUrl : absoluteUrl.replace('race_result', 'race_shutuba').replace(/&?rf=race_list/g, '');
                        if (!raceLinks.includes(shutubaUrl)) {
                            raceLinks.push(shutubaUrl);
                        }
                    }
                });
                
                const uniqueLinks = [...new Set(raceLinks)];
                if(uniqueLinks.length > 0) {
                    raceCourses.push({
                        name: courseName,
                        raceCount: uniqueLinks.length,
                        raceLinks: uniqueLinks
                    });
                }
            } else {
                console.log("Could not find course name on the page (no tabs and no title).");
            }
        }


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
