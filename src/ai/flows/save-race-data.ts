
'use server';
/**
 * @fileOverview A flow to save extracted race data to Firestore.
 *
 * - saveRaceData - A function that saves race data to the database.
 * - SaveRaceDataInput - The input type for the saveRaceData function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { RaceInfoSchema } from './extract-data-from-images';
import { saveRaces } from '@/lib/firebase/firestore';

const SaveRaceDataInputSchema = z.object({
  races: z.array(RaceInfoSchema),
});

export type SaveRaceDataInput = z.infer<typeof SaveRaceDataInputSchema>;

export async function saveRaceData(input: SaveRaceDataInput): Promise<void> {
  return saveRaceDataFlow(input);
}

const saveRaceDataFlow = ai.defineFlow(
  {
    name: 'saveRaceDataFlow',
    inputSchema: SaveRaceDataInputSchema,
    outputSchema: z.void(),
  },
  async ({ races }) => {
    await saveRaces(races);
  }
);
