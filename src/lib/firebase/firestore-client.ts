
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { app } from './client';
import type { RaceInfo } from '@/ai/flows/extract-data-from-images';

const db = getFirestore(app);

// Simple test data for client-side saving
const testRace: RaceInfo = {
    race_date: '2025-02-02',
    racecourse_name: 'Client Test Course',
    race_number: 'CTR',
    race_name: 'Client Test Race',
    track_type: '芝',
    distance: '1600m',
    position: { x: 10, y: 10 },
    horses: [
        { horse_number: '1', horse_name: 'Client Horse 1', score: '110' },
        { horse_number: '2', horse_name: 'Client Horse 2', score: '95' },
    ],
};


export async function saveTestRaceFromClient(): Promise<void> {
  try {
    const raceId = `${testRace.race_date}-${testRace.racecourse_name}-${testRace.race_number}`;
    const raceRef = doc(db, 'races', raceId);
    
    // Ensure horses are plain objects
    const raceData = {
        ...testRace,
        horses: testRace.horses.map(horse => ({...horse}))
    };

    await setDoc(raceRef, raceData);
    console.log(`Test race "${raceId}" has been saved to Firestore from the client.`);
  } catch (error) {
    console.error("Error saving test race from client:", error);
    throw error;
  }
}
