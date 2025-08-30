'use client';

import { useState, useEffect, useMemo } from 'react';
import { getRacesFromDb } from '@/lib/firebase/firestore-client';
import { DataTable } from '@/components/data-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Horse } from '@/components/icons';
import type { RaceInfo, HorseInfo } from '@/ai/flows/extract-data-from-images';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useIsMobile } from '@/hooks/use-mobile';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const RaceCard = ({ race }: { race: RaceInfo }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Card className="mb-4">
      <CardHeader onClick={() => setIsOpen(!isOpen)} className="cursor-pointer">
        <CardTitle className="text-lg">{race.race_number}: {race.race_name}</CardTitle>
        <CardDescription>{race.racecourse_name} / {race.track_type} {race.distance} / {race.race_date}</CardDescription>
      </CardHeader>
      {isOpen && (
        <CardContent>
          {race.horses && race.horses.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>馬番</TableHead>
                  <TableHead>馬名</TableHead>
                  <TableHead>評価</TableHead>
                  <TableHead>スコア</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {race.horses.map((horse, index) => (
                  <TableRow key={index}>
                    <TableCell>{horse.horse_number}</TableCell>
                    <TableCell>{horse.horse_name}</TableCell>
                    <TableCell>
                      {horse.evaluation && <Badge variant="secondary">{horse.evaluation}</Badge>}
                    </TableCell>
                    <TableCell>{horse.score}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">出走馬情報がありません。</p>
          )}
        </CardContent>
      )}
    </Card>
  );
};


export default function RacesPage() {
  const [races, setRaces] = useState<RaceInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [racecourseFilter, setRacecourseFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const isMobile = useIsMobile();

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

  const filteredRaces = useMemo(() => {
    return races.filter(race => {
      const courseMatch = !racecourseFilter || (race.racecourse_name && race.racecourse_name.toLowerCase().includes(racecourseFilter.toLowerCase()));
      const dateMatch = !dateFilter || (race.race_date && race.race_date.includes(dateFilter));
      return courseMatch && dateMatch;
    });
  }, [races, racecourseFilter, dateFilter]);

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
              {loading ? 'データを読み込んでいます...' : `${filteredRaces.length}件のレースが見つかりました。`}
            </CardDescription>
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <Input
                    placeholder="競馬場名で絞り込み..."
                    value={racecourseFilter}
                    onChange={(e) => setRacecourseFilter(e.target.value)}
                    className="w-full sm:w-1/2"
                />
                <Input
                    placeholder="開催日 (YYYY-MM-DD) で絞り込み..."
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full sm:w-1/2"
                />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : filteredRaces.length > 0 ? (
                isMobile ? (
                    <div>
                        {filteredRaces.map((race, index) => (
                           <RaceCard key={`${race.race_date}-${race.race_number}-${index}`} race={race} />
                        ))}
                    </div>
                ) : (
                    <DataTable data={filteredRaces} />
                )
            ) : (
              <p className="p-4 text-center text-muted-foreground">表示するデータはありません。</p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
