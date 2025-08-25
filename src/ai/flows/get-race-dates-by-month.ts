
'use server';

/**
 * @fileOverview A flow for scraping available race dates for a given month from netkeiba.
 *
 * - getRaceDatesByMonth - A function that scrapes netkeiba for a given year and month.
 * - GetRaceDatesByMonthInput - The input type for the function.
 * - GetRaceDatesByMonthOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import axios from 'axios';
import * as cheerio from 'cheerio';

const GetRaceDatesByMonthInputSchema = z.object({
  year: z.string().describe('The year (YYYY).'),
  month: z.string().describe('The month (1-12).'),
});

const GetRaceDatesByMonthOutputSchema = z.object({
  days: z.array(z.string()).describe("An array of day numbers that have races."),
  htmlContent: z.string().optional().describe("The raw HTML content of the crawled page for debugging."),
});

export type GetRaceDatesByMonthInput = z.infer<typeof GetRaceDatesByMonthInputSchema>;
export type GetRaceDatesByMonthOutput = z.infer<typeof GetRaceDatesByMonthOutputSchema>;


export async function getRaceDatesByMonth(input: GetRaceDatesByMonthInput): Promise<GetRaceDatesByMonthOutput> {
  return getRaceDatesByMonthFlow(input);
}


const getRaceDatesByMonthFlow = ai.defineFlow(
  {
    name: 'getRaceDatesByMonthFlow',
    inputSchema: GetRaceDatesByMonthInputSchema,
    outputSchema: GetRaceDatesByMonthOutputSchema,
  },
  async ({ year, month }) => {
    try {
        const url = `https://race.netkeiba.com/race/track_list.html?year=${year}&month=${month}`;
        console.log(`Getting race dates from: ${url}`);
        
        const { data: html } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Accept-Charset': 'EUC-JP;q=0.9,UTF-8;q=0.8,*;q=0.7'
            },
            responseType: 'arraybuffer',
        });
        
        // EUC-JP is the character encoding for netkeiba.com
        const decoder = new TextDecoder('euc-jp');
        const decodedHtml = decoder.decode(html);

        const $ = cheerio.load(decodedHtml);
        const availableDays: string[] = [];
        
        // Find all anchor tags within the calendar that have an href
        $('.Race_Calendar_Main a[href]').each((i, el) => {
            const href = $(el).attr('href');
            if (href) {
                try {
                    // Extract the kaisai_date from the URL
                    const urlParams = new URLSearchParams(href.split('?')[1]);
                    const kaisaiDate = urlParams.get('kaisai_date');
                    if (kaisaiDate) {
                        // The date is in YYYYMMDD format, extract the day part (last 2 chars)
                        const day = kaisaiDate.substring(6, 8);
                        if (day && !availableDays.includes(day)) {
                            availableDays.push(day);
                        }
                    }
                } catch (e) {
                    console.error("Could not parse URL params from href: ", href, e);
                }
            }
        });

        console.log(`Found ${availableDays.length} available race days for ${year}-${month}.`);
        // Use Set to ensure uniqueness just in case, then convert back to array
        return { days: [...new Set(availableDays)], htmlContent: decodedHtml };

    } catch (error) {
      console.error('Error during date fetching or parsing:', error);
      if (axios.isAxiosError(error)) {
          throw new Error(`Failed to fetch the URL: ${error.message}`);
      }
      throw new Error(`An error occurred during the date fetching process.`);
    }
  }
);

