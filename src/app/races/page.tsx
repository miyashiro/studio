'use client';

import { useState, useEffect } from 'react';
import { getRacesFromDb } from '@/lib/firebase/firestore-client';
import { DataTable } from '@/components/data-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Horse } from '@/components/icons';
import type { RaceInfo } from '@/ai/flows/extract-data-from-images';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function RacesPage() {
  const [races, setRaces] = useState<RaceInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRaces = async () => {
      try {
        setLoading(true);
        setError(null);
        const fetchedRaces = await getRacesFromDb();
        setRaces(fetchedRaces);
      } catch (e) {
        const errorMessage = e instanceof Error ? e.message : String(e);
        setError(`データの取得中にエラーが発生しました: ${errorMessage}`);
      } finally {
        setLoading(false);
      }
    };

    fetchRaces();
  }, []);

  return (
    <main className="flex min-h-screen w-full flex-col items-center bg-background p-4 pt-10 sm:p-8 md:p-12">
      <div className="w-full max-w-6xl space-y-8">
        <header className="text-center">
          <Horse className="mx-auto h-16 w-16 text-primary" />
          <h1 className="mt-4 font-headline text-4xl font-bold tracking-tighter sm:text-5xl">
            保存済みレースデータ
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground md:text-lg">
            データベースに保存されている全てのレースデータを確認できます。
          </p>
           <Button asChild variant="outline" className="mt-4">
              <Link href="/">
                <ArrowLeft className="mr-2 h-4 w-4" />
                メインページに戻る
              </Link>
            </Button>
        </header>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>エラー</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>レース一覧</CardTitle>
            <CardDescription>
              {loading ? 'データを読み込んでいます...' : `${races.length}件のレースが見つかりました。`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : races.length > 0 ? (
              <DataTable data={races} />
            ) : (
              <p className="p-4 text-center text-muted-foreground">保存されているデータはありません。</p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
