"use server";

import { type RaceData } from "@/lib/types";

// Mock data to simulate PDF extraction results
const mockData: RaceData[] = [
  { id: 1, raceName: "皐月賞", date: "2024-04-14", course: "中山", horseNumber: 8, horseName: "ジャンタルマンタル", jockey: "川田将雅", prediction: "本命" },
  { id: 2, raceName: "皐月賞", date: "2024-04-14", course: "中山", horseNumber: 10, horseName: "レガレイラ", jockey: "北村宏司", prediction: "対抗" },
  { id: 3, raceName: "皐月賞", date: "2024-04-14", course: "中山", horseNumber: 13, horseName: "ジャスティンミラノ", jockey: "戸崎圭太", prediction: "単穴" },
  { id: 4, raceName: "皐月賞", date: "2024-04-14", course: "中山", horseNumber: 9, horseName: "アーバンシック", jockey: "横山武史", prediction: "連下" },
  { id: 5, raceName: "天皇賞（春）", date: "2024-04-28", course: "京都", horseNumber: 12, horseName: "ドゥレッツァ", jockey: "戸崎圭太", prediction: "本命" },
  { id: 6, raceName: "天皇賞（春）", date: "2024-04-28", course: "京都", horseNumber: 7, horseName: "テーオーロイヤル", jockey: "菱田裕二", prediction: "対抗" },
  { id: 7, raceName: "天皇賞（春）", date: "2024-04-28", course: "京都", horseNumber: 14, horseName: "サリエラ", jockey: "武豊", prediction: "単穴" },
  { id: 8, raceName: "オークス", date: "2024-05-19", course: "東京", horseNumber: 7, horseName: "ステレンボッシュ", jockey: "戸崎圭太", prediction: "本命" },
  { id: 9, raceName: "オークス", date: "2024-05-19", course: "東京", horseNumber: 14, horseName: "ライトバック", jockey: "坂井瑠星", prediction: "対抗" },
  { id: 10, raceName: "オークス", date: "2024-05-19", course: "東京", horseNumber: 2, horseName: "クイーンズウォーク", jockey: "川田将雅", prediction: "連下" },
];

export async function extractAndStructureData(formData: FormData): Promise<{
  success: boolean;
  data?: RaceData[];
  error?: string;
  fileName?: string;
}> {
  const file = formData.get("pdfFile") as File;

  if (!file || file.size === 0) {
    return { success: false, error: "ファイルが選択されていません。" };
  }

  if (file.type !== "application/pdf") {
    return { success: false, error: "PDFファイルを選択してください。" };
  }

  // Simulate backend processing delay (e.g., calling an API, processing the file)
  await new Promise(resolve => setTimeout(resolve, 2000));

  // In a real application, you would use a library like pdf-parse
  // on the server to extract text and then structure it.
  // Here, we just return mock data.
  
  // Simulate a potential error
  if (file.name.includes("error")) {
    return { success: false, error: "PDFの解析中にエラーが発生しました。" };
  }

  return { success: true, data: mockData, fileName: file.name };
}
