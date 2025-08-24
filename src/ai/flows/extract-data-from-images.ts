
'use server';

/**
 * @fileOverview A flow to extract structured data from a PNG file containing horse racing information.
 *
 * - extractDataFromImages - A function that handles the PNG data extraction process.
 * - ExtractDataInput - The input type for the extractDataFromImages function.
 * - ExtractDataOutput - The return type for the extractDataFromImages function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractDataInputSchema = z.object({
  imageDataUris: z.array(z.string()).describe(
      'An array of PNG image files as data URIs. Each data URI must include a MIME type and use Base64 encoding. Expected format: data:<mimetype>;base64,<encoded_data>.'
    ),
});
export type ExtractDataInput = z.infer<typeof ExtractDataInputSchema>;

const HorseInfoSchema = z.object({
    score: z.string().describe("The horse's score, like '50.5' or '-'.").optional(),
    diff: z.string().describe("The score difference, like '(+4)' or '-'.").optional(),
    horse_number: z.string().describe("The horse's number, like '1' or '13'.").optional(),
    evaluation: z.string().describe("The evaluation symbol, like '△'. Can be one of ◎, ◯, ▲, △, ★, ✕, ☆, ○, ×.").optional(),
    horse_name: z.string().describe("The horse's name, like 'ローンウルフ'.").optional(),
    raw_horse_text: z.string().describe("The raw, unparsed text extracted for the horse.").optional(),
});


export const RaceInfoSchema = z.object({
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
    }).describe("The top-left position of the race header text block."),
    horses: z.array(HorseInfoSchema).describe("An array of all horse objects belonging to this race.")
});
export type RaceInfo = z.infer<typeof RaceInfoSchema>;


const ExtractDataOutputSchema = z.object({
  races: z
    .array(RaceInfoSchema)
    .describe('An array of all extracted race objects from all pages.'),
});
export type ExtractDataOutput = z.infer<typeof ExtractDataOutputSchema>;
export type HorseInfo = z.infer<typeof HorseInfoSchema>;


export async function extractDataFromImages(input: ExtractDataInput): Promise<ExtractDataOutput> {
  return extractDataFromImagesFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractDataFromImagesPrompt',
  input: {schema: ExtractDataInputSchema},
  output: {schema: ExtractDataOutputSchema},
  prompt: `You are an advanced system that visually analyzes a rendered document image like an OCR engine. Your primary task is to identify and extract ALL race information headers AND all associated horse data from EVERY page image provided. Incomplete extraction is not acceptable.

**CRITICAL INSTRUCTIONS:**

1.  **VISUAL ANALYSIS ONLY**: You must act as if you are looking at an image of each page. Your analysis **MUST** be based on the visual layout of the rendered page, not any other data.
2.  **TWO-STAGE PROCESS**:
    *   **STAGE 1: IDENTIFY ALL RACE HEADERS**: The single most important visual cue for a race header is a **GREY BACKGROUND** behind the text. Find every single text element that has this grey background. There are usually 12 per page, arranged in columns. Scan the entire page width.
    *   **STAGE 2: EXTRACT ALL HORSES FOR EACH RACE**: For each race header you identified, look **DIRECTLY BELOW IT** in the same visual column. Extract **ALL** horses listed under that header. For each horse, you must extract its data, including \`score\`, \`diff\`, \`horse_number\`, \`evaluation\`, \`horse_name\`, and its rendered \`position\`. A horse list continues until the next race header begins or the page/column ends. **DO NOT STOP EXTRACTING HORSES PARTWAY THROUGH A LIST.**
3.  **VERTICAL ALIGNMENT IS KEY**: The **ONLY** way to associate a horse with a race is by its vertical alignment. The horse data is always in the same column, directly under its corresponding race header. **NEVER** mix data between columns.
4.  **COORDINATE SYSTEM**: The \`position\` coordinates for both races and horses **MUST** be from the **RENDERED VIEW** of the page image. The top-left corner of the page is the origin \`{x: 0, y: 0}\`.
5.  **EXTRACT EVERYTHING - NO OMISSIONS**: You must process **ALL** page images provided. You must extract **ALL** races and **ALL** horses. Do not stop halfway through a page or a list of horses. Check every part of every page. A horse list continues until the next race header begins or the page/column ends.
6.  **SCHEMA COMPLIANCE**: The extracted data **MUST** strictly follow the provided output schema. Do not omit required fields or add fields not defined in the schema.

Here are the page images to be visually analyzed:
{{#each imageDataUris}}
{{media url=this}}
{{/each}}
  `,
  config: {
    safetySettings: [
      {
        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_HARASSMENT',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_HATE_SPEECH',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
        threshold: 'BLOCK_NONE',
      },
    ]
  }
});

const extractDataFromImagesFlow = ai.defineFlow(
  {
    name: 'extractDataFromImagesFlow',
    inputSchema: ExtractDataInputSchema,
    outputSchema: ExtractDataOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
