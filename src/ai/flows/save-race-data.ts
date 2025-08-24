
'use server';
/**
 * @fileOverview A flow to save extracted race data to Firestore.
 *
 * - saveRaceData - A function that saves race data to the database.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { saveRaces } from '@/lib/firebase/firestore';
import type { RaceInfo } from '@/ai/flows/extract-data-from-images';

// Simple test data
const testRaces: RaceInfo[] = [
    {
        race_date: '2025-01-01',
        racecourse_name: 'Test Course',
        race_number: '1R',
        race_name: 'Test Race',
        track_type: '芝',
        distance: '2000m',
        position: { x: 0, y: 0 },
        horses: [
            { horse_number: '1', horse_name: 'Test Horse 1', score: '100' },
            { horse_number: '2', horse_name: 'Test Horse 2', score: '90' },
        ],
    },
];

export async function saveRaceData(): Promise<void> {
  return saveRaceDataFlow();
}

const saveRaceDataFlow = ai.defineFlow(
  {
    name: 'saveRaceDataFlow',
    inputSchema: z.void(),
    outputSchema: z.void(),
  },
  async () => {
    await saveRaces(testRaces);
  }
);
