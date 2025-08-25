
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
                // Add Accept-Charset to hint the server for correct encoding
                'Accept-Charset': 'UTF-8,euc-jp;q=0.9,*;q=0.7'
            },
             // Let axios handle response decoding based on content-type header
            responseType: 'arraybuffer',
            transformResponse: (data) => {
              // iconv-lite is often used for this, but let's try a simpler approach first
              // Since netkeiba uses EUC-JP, we need to decode it.
              // A simple browser-side TextDecoder might not be available server-side.
              // Let's rely on axios's ability to handle this.
              // Forcing UTF-8 decoding if axios fails.
              const buffer = Buffer.from(data, 'binary');
              try {
                // Try decoding as EUC-JP first
                const decoder = new TextDecoder('euc-jp');
                return decoder.decode(buffer);
              } catch(e) {
                // Fallback to UTF-8
                 return buffer.toString('utf8');
              }
            }
        });

        const $ = cheerio.load(html);
        const availableDays: string[] = [];
        
        // The selector should target the links within the calendar that represent a race day.
        $('a.kaisai_Date, a.Today_On').each((i, el) => {
            const href = $(el).attr('href');
            if (href) {
                try {
                    const urlParams = new URLSearchParams(href.split('?')[1]);
                    const kaisaiDate = urlParams.get('kaisai_date');
                    if (kaisaiDate) {
                        const day = kaisaiDate.substring(6, 8);
                        if (!availableDays.includes(day)) {
                            availableDays.push(day);
                        }
                    }
                } catch (e) {
                    console.error("Could not parse URL params from href: ", href, e);
                }
            } else {
                 // For Today_On, there might not be an href, but the text content is the day
                 const dayText = $(el).text().trim();
                 if (dayText && /^\d+$/.test(dayText) && !availableDays.includes(dayText)) {
                     availableDays.push(dayText);
                 }
            }
        });

        console.log(`Found ${availableDays.length} available race days for ${year}-${month}.`);
        return { days: [...new Set(availableDays)], htmlContent: html }; // Use Set to ensure uniqueness

    } catch (error) {
      console.error('Error during date fetching or parsing:', error);
      if (axios.isAxiosError(error)) {
          throw new Error(`Failed to fetch the URL: ${error.message}`);
      }
      throw new Error(`An error occurred during the date fetching process.`);
    }
  }
);
