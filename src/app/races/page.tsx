
'use client';

import { useState, useEffect, useMemo } from 'react';
import { getRacesFromDb } from '@/lib/firebase/firestore-client';
import { DataTable } from '@/components/data-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Horse } from '@/components/icons';
import type { RaceInfo, HorseInfo } from '@/ai/flows/extract-data-from-images';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, ArrowLeft, ArrowUpDown } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useIsMobile } from '@/hooks/use-mobile';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

// Function to calculate color based on score, moved from data-table
const getScoreColor = (score: number, minScore: number, maxScore: number): { backgroundColor: string; color: string } => {
    if (isNaN(score) || minScore === maxScore) {
        return { backgroundColor: 'transparent', color: 'inherit' };
    }
    
    // Normalize score to a 0-1 range
    const normalizedScore = (score - minScore) / (maxScore - minScore);
    
    // Adjust HSL values for a gradient from white to red.
    // Hue is 0 (red).
    // Saturation increases from 0% to 100%.
    // Lightness decreases from 100% (white) to 70% (a shade of red).
    const saturation = normalizedScore * 100;
    const lightness = 100 - (normalizedScore * 30); // Makes the red more prominent
    
    const backgroundColor = `hsl(0, ${saturation}%, ${lightness}%)`;
    // Use black text for lighter backgrounds, white for darker ones.
    const textColor = lightness < 85 ? 'white' : 'black';

    return { backgroundColor, color: textColor };
};


const RaceCard = ({ race }: { race: RaceInfo }) => {
  const [isOpen, setIsOpen] = useState(false);
  type SortKey = 'horse_number' | 'score' | 'diff';
  type SortDirection = 'asc' | 'desc';
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection } | null>({ key: 'horse_number', direction: 'asc'});

  const { maxScore, minScore } = useMemo(() => {
        if (!race.horses) return { maxScore: null, minScore: null };
        const validScores = race.horses
            .map(h => parseFloat(h.score!))
            .filter(s => !isNaN(s) && s !== null);
        
        if (validScores.length === 0) return { maxScore: null, minScore: null };

        const max = Math.max(...validScores);
        const min = Math.min(...validScores);
        return { maxScore: max, minScore: min };
    }, [race.horses]);

  const sortedHorses = useMemo(() => {
    if (!race.horses) return [];
    let sortableData = [...race.horses];
    if (sortConfig !== null) {
        sortableData.sort((a, b) => {
            const aVal = a[sortConfig.key];
            const bVal = b[sortConfig.key];
            let aNum: number, bNum: number;

            if (sortConfig.key === 'diff') {
                 aNum = aVal ? parseFloat(aVal.replace(/[()]/g, '')) : -Infinity;
                 bNum = bVal ? parseFloat(bVal.replace(/[()]/g, '')) : -Infinity;
            } else {
                 aNum = aVal && aVal !== '-' ? parseFloat(aVal) : -Infinity;
                 bNum = bVal && bVal !== '-' ? parseFloat(bVal) : -Infinity;
            }

            if (aNum < bNum) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aNum > bNum) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }
    return sortableData;
  }, [race.horses, sortConfig]);

  const requestSort = (key: SortKey) => {
    let direction: SortDirection = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
        direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIndicator = (key: SortKey) => {
      if (!sortConfig || sortConfig.key !== key) {
          return <ArrowUpDown className="ml-1 h-3 w-3" />;
      }
      return sortConfig.direction === 'asc' ? <ArrowUpDown className="ml-1 h-3 w-3 text-primary" /> : <ArrowUpDown className="ml-1 h-3 w-3 text-primary" />;
  };

  const sortableColumns: {key: SortKey, label: string}[] = [
      { key: 'horse_number', label: '馬番'},
      { key: 'score', label: 'スコア'},
      { key: 'diff', label: '差'},
  ];

  return (
    <Card className="mb-4">
      <CardHeader onClick={() => setIsOpen(!isOpen)} className="cursor-pointer">
        <CardTitle className="text-lg">{race.race_number}: {race.race_name}</CardTitle>
        <CardDescription>{race.racecourse_name} / {race.track_type} {race.distance} / {race.race_date}</CardDescription>
      </CardHeader>
      {isOpen && (
        <CardContent>
          {race.horses && race.horses.length > 0 ? (
            <div>
              <div className="flex justify-end gap-2 mb-2">
                {sortableColumns.map(col => (
                    <Button key={col.key} variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); requestSort(col.key); }}>
                        {col.label}
                        {getSortIndicator(col.key)}
                    </Button>
                ))}
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>馬番</TableHead>
                    <TableHead>馬名</TableHead>
                    <TableHead>評価</TableHead>
                    <TableHead>スコア</TableHead>
                    <TableHead>差</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedHorses.map((horse, index) => {
                    const currentScore = horse.score ? parseFloat(horse.score) : NaN;
                    const scoreStyle = (maxScore !== null && minScore !== null) 
                        ? getScoreColor(currentScore, minScore, maxScore)
                        : {};

                    return (
                        <TableRow key={`${horse.horse_number}-${index}`}>
                          <TableCell>{horse.horse_number}</TableCell>
                          <TableCell>{horse.horse_name}</TableCell>
                          <TableCell>
                            {horse.evaluation && <Badge variant="secondary">{horse.evaluation}</Badge>}
                          </TableCell>
                          <TableCell style={scoreStyle}>{horse.score}</TableCell>
                          <TableCell>{horse.diff}</TableCell>
                        </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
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
