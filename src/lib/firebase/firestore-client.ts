
import { getFirestore, doc, setDoc, writeBatch } from 'firebase/firestore';
import { app } from './client';
import type { RaceInfo } from '@/ai/flows/extract-data-from-images';

const db = getFirestore(app);

/**
 * Saves multiple race data records to Firestore from the client.
 * @param races - An array of RaceInfo objects to save.
 */
export async function saveRacesToDb(races: RaceInfo[]): Promise<void> {
  if (!races || races.length === 0) {
    console.log("No races to save.");
    return;
  }

  try {
    const batch = writeBatch(db);

    races.forEach(race => {
      // Create a robust and unique ID for each race
      const raceId = `${race.race_date}-${race.racecourse_name}-${race.race_number}`;
      const raceRef = doc(db, 'races', raceId);

      // Ensure horses are plain objects
      const raceData = {
          ...race,
          horses: race.horses.map(horse => ({...horse}))
      };

      batch.set(raceRef, raceData);
    });

    await batch.commit();
    console.log(`${races.length} races have been saved to Firestore from the client.`);
  } catch (error) {
    console.error("Error saving races from client:", error);
    throw error;
  }
}
