
'use server';

import { analyzeKeyStats } from '@/ai/flows/analyze-key-stats';
import { crawlNetkeiba } from '@/ai/flows/crawl-netkeiba';
import { getRaceCoursesByDate } from '@/ai/flows/get-race-courses-by-date';
import { getRaceDatesByMonth } from '@/ai/flows/get-race-dates-by-month';

import type { ExtractDataOutput } from '@/ai/flows/extract-data-from-images';
import type { AnalyzeKeyStatsOutput } from '@/ai/flows/analyze-key-stats';
import type { GetRaceCoursesByDateOutput } from '@/ai/flows/get-race-courses-by-date';
import type { GetRaceDatesByMonthOutput } from '@/ai/flows/get-race-dates-by-month';


export async function testAction(): Promise<{ message: string }> {
    console.log("testAction called");
    return { message: "サーバーアクションは正常に動作しています！" };
}

export async function handleCrawlRaces(urls: string[]): Promise<{ data: ExtractDataOutput | null, error: string | null }> {
    if (!urls || urls.length === 0) {
        return { data: null, error: "URLが入力されていません。" };
    }

    try {
        const result = await crawlNetkeiba({ urls });
        return { data: result, error: null };
    } catch (e) {
        console.error('handleCrawlRaces Error:', e);
        const errorMessage = e instanceof Error ? e.message : String(e);
        return { data: null, error: `クローリング中にエラーが発生しました: ${errorMessage}` };
    }
}

export async function handleGetRaceDates(date: { year: string, month: string }): Promise<{ data: GetRaceDatesByMonthOutput | null, error: string | null }> {
    if (!date.year || !date.month) {
        return { data: null, error: "年と月を入力してください。" };
    }
    try {
        const result = await getRaceDatesByMonth(date);
        return { data: result, error: null };
    } catch (e) {
        console.error('handleGetRaceDates Error:', e);
        const errorMessage = e instanceof Error ? e.message : String(e);
        return { data: null, error: `開催日の取得中にエラーが発生しました: ${errorMessage}` };
    }
}


export async function handleGetCourses(date: { year: string, month: string, day: string }): Promise<{ data: GetRaceCoursesByDateOutput | null, error: string | null }> {
    if (!date.year || !date.month || !date.day) {
        return { data: null, error: "年月日をすべて入力してください。" };
    }

    try {
        const result = await getRaceCoursesByDate(date);
        return { data: result, error: null };
    } catch (e) {
        console.error('handleGetCourses Error:', e);
        const errorMessage = e instanceof Error ? e.message : String(e);
        return { data: null, error: `開催情報の取得中にエラーが発生しました: ${errorMessage}` };
    }
}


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
