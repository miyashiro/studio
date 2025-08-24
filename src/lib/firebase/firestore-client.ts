
import { getFirestore, doc, writeBatch, collection, getDocs, orderBy, query } from 'firebase/firestore';
import { app } from './client';
import type { RaceInfo } from '@/ai/flows/extract-data-from-images';

const db = getFirestore(app);


/**
 * Recursively removes properties with undefined values from an object.
 * @param obj - The object to clean.
 * @returns A new object with undefined properties removed.
 */
function removeUndefined(obj: any): any {
  if (Array.isArray(obj)) {
    return obj.map(item => removeUndefined(item));
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.entries(obj).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = removeUndefined(value);
      }
      return acc;
    }, {} as {[key: string]: any});
  }
  return obj;
}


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

      // Clean the data to remove any undefined fields before saving
      const cleanRaceData = removeUndefined(race);

      batch.set(raceRef, cleanRaceData);
    });

    await batch.commit();
    console.log(`${races.length} races have been saved to Firestore from the client.`);
  } catch (error) {
    console.error("Error saving races from client:", error);
    throw error;
  }
}


/**
 * Fetches all race data records from Firestore from the client.
 * @returns A promise that resolves to an array of RaceInfo objects.
 */
export async function getRacesFromDb(): Promise<RaceInfo[]> {
  try {
    const racesCol = collection(db, 'races');
    // The query was too complex, requiring a composite index.
    // Simplifying to a single orderBy to avoid the need for a manual index creation.
    const q = query(racesCol, orderBy('race_date', 'desc'));
    const raceSnapshot = await getDocs(q);
    const raceList = raceSnapshot.docs.map(doc => doc.data() as RaceInfo);
    console.log(`Fetched ${raceList.length} races from Firestore.`);
    return raceList;
  } catch (error) {
    console.error("Error fetching races from client:", error);
    throw error;
  }
}
