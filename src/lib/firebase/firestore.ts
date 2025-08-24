
import { getFirestore, collection, writeBatch, doc } from 'firebase/firestore';
import { app } from './server';
import type { RaceInfo } from '@/ai/flows/extract-data-from-images';

const db = getFirestore(app);

export async function saveRaces(races: RaceInfo[]): Promise<void> {
  const batch = writeBatch(db);

  races.forEach((race) => {
    // Create a unique ID for the race if it doesn't have one
    const raceId = `${race.race_date}-${race.racecourse_name}-${race.race_number}`;
    const raceRef = doc(db, 'races', raceId);
    
    const raceData = {
        ...race,
        // Ensure horses are converted to plain objects if they are class instances
        horses: race.horses.map(horse => ({...horse}))
    };

    batch.set(raceRef, raceData);
  });

  await batch.commit();
  console.log(`${races.length} races have been saved to Firestore.`);
}
