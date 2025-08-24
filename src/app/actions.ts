
'use server';

// This flow is no longer used for primary data extraction.
// import { extractDataFromImages } from '@/ai/flows/extract-data-from-images';
import { analyzeKeyStats } from '@/ai/flows/analyze-key-stats';
// This type can still be used as it defines the data structure.
import type { ExtractDataOutput, RaceInfo } from '@/ai/flows/extract-data-from-images';
import type { AnalyzeKeyStatsOutput } from '@/ai/flows/analyze-key-stats';
import { saveRaceData } from '@/ai/flows/save-race-data';


export async function testAction(): Promise<{ message: string }> {
    console.log("testAction called");
    return { message: "サーバーアクションは正常に動作しています！" };
}


// This server action is no longer needed as extraction happens on the client.
/*
export async function handlePdfUpload(imageUris: string[]): Promise<{ data: ExtractDataOutput | null, error: string | null }> {
    if (!imageUris || imageUris.length === 0) {
        return { data: null, error: "画像データがありません。" };
    }

    try {
        // The `extractDataFromImages` flow is deprecated.
        const result = await extractDataFromImages({ imageDataUris: imageUris });
        return { data: result, error: null };
    } catch (e) {
        console.error('handlePdfUpload Error:', e);
        const errorMessage = e instanceof Error ? e.message : String(e);
        return { data: null, error: `画像データ抽出中にエラーが発生しました: ${errorMessage}` };
    }
}
*/

export async function getAnalysis(extractedData: string): Promise<{ data: AnalyzeKeyStatsOutput | null, error: string | null }> {
    if (!extractedData) {
        return { data: null, error: "分析対象のデータがありません。" };
    }
    try {
        const result = await analyzeKeyStats({ extractedData });
        return { data: result, error: null };
    } catch (e) {
        console.error('getAnalysis Error:', e);
        const errorMessage = e instanceof Error ? e.message : String(e);
        return { data: null, error: `データ分析中にエラーが発生しました: ${errorMessage}` };
    }
}

export async function saveRacesToDb(races: RaceInfo[]): Promise<{ success: boolean; error: string | null }> {
  if (!races || races.length === 0) {
    return { success: false, error: '保存するデータがありません。' };
  }

  try {
    await saveRaceData({ races });
    return { success: true, error: null };
  } catch (e) {
    console.error('saveRacesToDb Error:', e);
    const errorMessage = e instanceof Error ? e.message : String(e);
    return { success: false, error: `データベース保存中にエラーが発生しました: ${errorMessage}` };
  }
}
