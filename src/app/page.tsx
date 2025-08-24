"use client";

import { useState } from "react";
import { type RaceData } from "@/lib/types";
import FileUploadForm from "@/components/file-upload-form";
import RaceDataTable from "@/components/race-data-table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import KeibaAceLogo from "@/components/keiba-ace-logo";

export default function Home() {
  const [raceData, setRaceData] = useState<RaceData[]>([]);
  const [lastUpload, setLastUpload] = useState<string | null>(null);

  const handleDataExtracted = (data: RaceData[], fileName: string) => {
    setRaceData(data);
    setLastUpload(fileName);
  };

  return (
    <main className="container mx-auto px-4 py-8 md:py-12">
      <header className="mb-8 flex flex-col items-center text-center">
        <KeibaAceLogo />
        <p className="mt-2 text-muted-foreground">
          競馬予想のPDFをアップロードして、データを分析しましょう。
        </p>
      </header>
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>1. PDFをアップロード</CardTitle>
              <CardDescription>
                競馬予想のPDFファイルを選択してください。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUploadForm onDataExtracted={handleDataExtracted} />
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-3">
          <Card className="shadow-lg min-h-[400px]">
            <CardHeader>
              <CardTitle>2. 抽出データ</CardTitle>
              <CardDescription>
                {lastUpload
                  ? `"${lastUpload}" から抽出されたデータ。`
                  : "アップロードされたデータはここに表示されます。"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RaceDataTable data={raceData} />
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
