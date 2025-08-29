
'use client';

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import { getAnalysis, handleCrawlRaces, handleGetCourses, handleGetRaceDates } from './actions';
import { saveRacesToDb } from '@/lib/firebase/firestore-client'; // Import client-side save function
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Horse } from '@/components/icons';
import { DataTable } from '@/components/data-table';
import { UploadCloud, FileText, Wand2, Loader2, AlertCircle, ToggleLeft, ToggleRight, BrainCircuit, Image as ImageIcon, Database, Eye, Globe, Search, CalendarDays, ListOrdered, CalendarCheck, Code, Star, Link2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { ExtractDataOutput, RaceInfo, HorseInfo } from '@/ai/flows/extract-data-from-images';
import * as pdfjs from 'pdfjs-dist';
import type { PDFPageProxy, TextItem, TextContent, PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import Link from 'next/link';
import type { RaceCourse } from '@/ai/flows/get-race-courses-by-date';
import type { RaceDayInfo } from '@/ai/flows/get-race-dates-by-month';
import { Badge } from '@/components/ui/badge';

type Analysis = {
  analysis: string;
} | null;


const isWithinBox = (item: TextItem, box: { x: number; y: number; width: number; height: number; }, viewport: {width: number, height: number, scale: number}) => {
    const itemX1 = item.transform[4] * viewport.scale;
    const itemY1 = viewport.height - (item.transform[5] * viewport.scale);
    const itemX2 = itemX1 + (item.width * viewport.scale);
    const itemY2 = itemY1 - (item.height * viewport.scale);

    const boxX1 = box.x;
    const boxY1 = box.y;
    const boxX2 = box.x + box.width;
    const boxY2 = box.y + box.height;

    return (
        itemX1 < boxX2 &&
        itemX2 > boxX1 &&
        itemY2 < boxY1 && // Item bottom is above box top
        itemY1 > boxY2   // Item top is below box bottom
    );
};


const extractStructuredDataFromPdf = async (file: File, raceDate: string | null): Promise<{ data: ExtractDataOutput, imageUris: string[] }> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument(arrayBuffer).promise;
    const numPages = pdf.numPages;
    let allRaces: RaceInfo[] = [];
    const imageUris: string[] = [];
    
    // Loop through all pages except the last one
    for (let i = 1; i <= numPages - 1; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        
        if (!context) throw new Error('Failed to get canvas context');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        await page.render({ canvasContext: context, viewport: viewport }).promise;
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        const isGray = (r: number, g: number, b: number, a: number) => {
            const targetR = 217; const targetG = 217; const targetB = 217;
            const tolerance = 10;
            return ( a > 250 && Math.abs(r - targetR) <= tolerance && Math.abs(g - targetG) <= tolerance && Math.abs(b - targetB) <= tolerance );
        };
        
        // Plot all gray pixels for debugging
        context.fillStyle = 'red';
        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                const index = (y * canvas.width + x) * 4;
                if (isGray(data[index], data[index + 1], data[index + 2], data[index + 3])) {
                   context.fillRect(x, y, 1, 1);
                }
            }
        }

        const headerBoxes: { x: number, y: number, width: number, height: number }[] = [];
        const visited = new Array(canvas.height).fill(0).map(() => new Array(canvas.width).fill(false));
        
        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                if (visited[y][x]) continue;
                
                const index = (y * canvas.width + x) * 4;
                if (isGray(data[index], data[index + 1], data[index + 2], data[index + 3])) {
                    const queue: [number, number][] = [[x, y]];
                    visited[y][x] = true;
                    let minX = x, minY = y, maxX = x, maxY = y;
                    
                    let count = 0;
                    while (count < queue.length) {
                        const [cx, cy] = queue[count++]!;
                        
                        [[0,1], [0,-1], [1,0], [-1,0]].forEach(([dx, dy]) => {
                            const nx = cx + dx, ny = cy + dy;
                            if (nx >= 0 && nx < canvas.width && ny >= 0 && ny < canvas.height && !visited[ny][nx]) {
                                const nIndex = (ny * canvas.width + nx) * 4;
                                if (isGray(data[nIndex], data[nIndex+1], data[nIndex+2], data[nIndex+3])) {
                                    visited[ny][nx] = true;
                                    minX = Math.min(minX, nx);
                                    minY = Math.min(minY, ny);
                                    maxX = Math.max(maxX, ny);
                                    maxY = Math.max(maxY, ny);
                                    queue.push([nx, ny]);
                                }
                            }
                        });
                    }

                    const width = maxX - minX;
                    const height = maxY - minY;
                    if (width * height > 300) { 
                        headerBoxes.push({ x: minX, y: minY, width, height });
                    }
                }
            }
        }

        headerBoxes.sort((a,b) => a.y - b.y || a.x - b.x);
        
        const drawnHorizontals: number[] = [];
        const drawnVerticals: number[] = [];
        
        headerBoxes.forEach(box => {
            context.strokeStyle = 'red';
            context.lineWidth = 1;
            context.strokeRect(box.x, box.y, box.width, box.height);

            const horizontalY = box.y - 5;
            if (!drawnHorizontals.some(y => Math.abs(y - horizontalY) < 10)) {
                context.beginPath();
                context.moveTo(0, horizontalY);
                context.lineTo(canvas.width, horizontalY);
                context.strokeStyle = 'rgba(255, 0, 255, 0.5)';
                context.stroke();
                drawnHorizontals.push(horizontalY);
            }

            const verticalX = box.x - 5;
            if (!drawnVerticals.some(x => Math.abs(x - verticalX) < 10)) {
                context.beginPath();
                context.moveTo(verticalX, 0);
                context.lineTo(verticalX, canvas.height);
                context.strokeStyle = 'rgba(0, 255, 255, 0.5)';
                context.stroke();
                drawnVerticals.push(verticalX);
            }
        });


        const textContent = await page.getTextContent();
        const textItems = textContent.items as TextItem[];
        let pageRaces: RaceInfo[] = [];

        for (const headerBox of headerBoxes) {
             const headerTextItems = textItems.filter(item => {
                 const itemBox = {
                    x: item.transform[4],
                    y: item.transform[5],
                    width: item.width,
                    height: item.height,
                 };
                 const headerBoxInPdfCoords = {
                    x: headerBox.x / viewport.scale,
                    y: (viewport.height - headerBox.y - headerBox.height) / viewport.scale,
                    width: headerBox.width / viewport.scale,
                    height: headerBox.height / viewport.scale,
                 };

                // Check for overlap
                return (
                    itemBox.x < headerBoxInPdfCoords.x + headerBoxInPdfCoords.width &&
                    itemBox.x + itemBox.width > headerBoxInPdfCoords.x &&
                    itemBox.y < headerBoxInPdfCoords.y + headerBoxInPdfCoords.height &&
                    itemBox.y + itemBox.height > headerBoxInPdfCoords.y
                );
             });

             headerTextItems.sort((a,b) => a.transform[4] - b.transform[4]); // sort by X
             const headerText = headerTextItems.map(item => item.str).join(' ');
             
             const race: RaceInfo = {
                race_date: raceDate || undefined,
                raw_header_text: headerText,
                racecourse_name: 'N/A',
                race_number: 'N/A',
                race_name: 'N/A',
                track_type: 'N/A',
                distance: 'N/A',
                position: { x: headerBox.x, y: headerBox.y },
                horses: []
             };
             
             const raceInfoRegex = /^(.*?)\s*(\d+R)\s*(.*?)\s*(障害|ダート|芝)\s*(.+)$/;
             const matches = headerText.match(raceInfoRegex);

             if (matches) {
                race.racecourse_name = matches[1]?.trim() || 'N/A';
                race.race_number = matches[2]?.trim() || 'N/A';
                race.race_name = matches[3]?.trim().replace(/\*$/, '').trim() || 'N/A';
                race.track_type = matches[4]?.trim() || 'N/A';
                race.distance = (matches[5]?.trim().replace(/\D/g, '') || '') + 'm';
             } else if (headerText.trim()) {
                 const parts = headerText.split(/\s+/).filter(Boolean);
                 if(parts.length > 2) {
                     race.racecourse_name = parts[0] || 'N/A';
                     race.race_number = parts[1] || 'N/A';
                     race.race_name = parts.slice(2, parts.length - 2).join(' ') || 'N/A';
                     const lastPart = parts[parts.length - 1];
                     const secondLastPart = parts[parts.length-2];
                     const trackAndDist = `${secondLastPart}${lastPart}`;
                     race.track_type = trackAndDist?.replace(/[\d.,m]/g, '') || 'N/A';
                     race.distance = trackAndDist?.replace(/\D/g, '') + 'm' || 'N/A';
                 }
             }

             pageRaces.push(race);
        }
        
        pageRaces.sort((a, b) => {
            const yDiff = a.position.y - b.position.y;
            if (Math.abs(yDiff) > 20) return yDiff;
            return a.position.x - b.position.x;
        });

        // Extract horses for each race
        for (let j = 0; j < pageRaces.length; j++) {
            const currentRace = pageRaces[j];
            if (!currentRace) continue;
            
            const headerBox = headerBoxes.find(box => box.x === currentRace.position.x && box.y === currentRace.position.y)!;
            if (!headerBox) continue;

            const columnRaces = pageRaces.filter(r => Math.abs(r.position.x - currentRace.position.x) < 20);
            const nextRaceInColumn = columnRaces.find(r => r.position.y > currentRace.position.y);

            const horseAreaYStart = headerBox.y + headerBox.height;
            const horseAreaYEnd = nextRaceInColumn ? nextRaceInColumn.position.y : canvas.height;
            
            const horseAreaInCanvasCoords = {
                x: headerBox.x,
                y: horseAreaYStart,
                width: headerBox.width,
                height: horseAreaYEnd - horseAreaYStart,
            };
            
            const horseAreaInPdfCoords = {
                x: horseAreaInCanvasCoords.x / viewport.scale,
                y: (viewport.height - horseAreaInCanvasCoords.y - horseAreaInCanvasCoords.height) / viewport.scale,
                width: horseAreaInCanvasCoords.width / viewport.scale,
                height: horseAreaInCanvasCoords.height / viewport.scale,
            };

            context.strokeStyle = 'blue';
            context.lineWidth = 1;
            context.strokeRect(horseAreaInCanvasCoords.x, horseAreaInCanvasCoords.y, horseAreaInCanvasCoords.width, horseAreaInCanvasCoords.height);

            const horseTextItems = textItems.filter(item => {
                 const itemBox = {
                    x: item.transform[4],
                    y: item.transform[5],
                    width: item.width,
                    height: item.height,
                 };
                return (
                    itemBox.x < horseAreaInPdfCoords.x + horseAreaInPdfCoords.width &&
                    itemBox.x + itemBox.width > horseAreaInPdfCoords.x &&
                    itemBox.y < horseAreaInPdfCoords.y + horseAreaInPdfCoords.height &&
                    itemBox.y + itemBox.height > horseAreaInPdfCoords.y
                );
            });
            
            const lines: { [key: number]: TextItem[] } = {};
            horseTextItems.forEach(item => {
                const itemY = item.transform[5];
                const lineKey = Math.round(itemY / 5) * 5; // Group by ~5 pdf units vertical distance
                if (!lines[lineKey]) lines[lineKey] = [];
                lines[lineKey].push(item);
            });

            Object.values(lines).forEach(lineItems => {
                lineItems.sort((a,b) => a.transform[4] - b.transform[4]);
                const lineText = lineItems.map(item => item.str).join(' ');
                if (lineText.trim()) {
                    const horse: HorseInfo = {
                       raw_horse_text: lineText,
                    };
                    
                    const horseRegex = /([\d.-]+)\s*(?:\((.*?)\))?\s*(\d+)\s*([◎◯▲△★✕☆○×])?\s*(.*)/;
                    const horseMatch = lineText.match(horseRegex);

                    if (horseMatch) {
                        horse.score = horseMatch[1]?.trim() || undefined;
                        horse.diff = horseMatch[2]?.trim() ? `(${horseMatch[2].trim()})` : undefined;
                        horse.horse_number = horseMatch[3]?.trim() || undefined;
                        horse.evaluation = horseMatch[4]?.trim() || undefined;
                        horse.horse_name = horseMatch[5]?.trim() || undefined;
                    } else {
                        // Fallback for lines that don't match score and diff
                        const fallbackRegex = /(\d+)\s*([◎◯▲△★✕☆○×])?\s*(.*)/;
                        const fallbackMatch = lineText.match(fallbackRegex);
                        if (fallbackMatch) {
                            horse.horse_number = fallbackMatch[1]?.trim() || undefined;
                            horse.evaluation = fallbackMatch[2]?.trim() || undefined;
                            horse.horse_name = fallbackMatch[3]?.trim() || undefined;
                        }
                    }

                    if (horse.horse_name) {
                       horse.horse_name = horse.horse_name.replace(/・/g, '');
                    }

                    currentRace.horses.push(horse);
                }
            });
            
            if (currentRace.horses) {
                currentRace.horses.sort((a, b) => {
                    const numA = a.horse_number ? parseInt(a.horse_number, 10) : 0;
                    const numB = b.horse_number ? parseInt(b.horse_number, 10) : 0;
                    return numA - numB;
                });
            }
        }

        allRaces.push(...pageRaces);
        imageUris.push(canvas.toDataURL('image/png'));
    }

    allRaces.sort((a, b) => {
        const numA = a.race_number ? parseInt(a.race_number.replace('R', ''), 10) : 0;
        const numB = b.race_number ? parseInt(b.race_number.replace('R', ''), 10) : 0;
        return numA - numB;
    });

    return { data: { races: allRaces }, imageUris };
};


export default function Home() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isProcessingDates, setIsProcessingDates] = useState(false);
  const [isProcessingCourses, setIsProcessingCourses] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractDataOutput | null>(null);
  const [analysis, setAnalysis] = useState<Analysis>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [raceDate, setRaceDate] = useState<string | null>(null);
  
  const [crawlYear, setCrawlYear] = useState<string>(new Date().getFullYear().toString());
  const [crawlMonth, setCrawlMonth] = useState<string>((new Date().getMonth() + 1).toString());
  const [crawlDay, setCrawlDay] = useState<string>('');
  const [availableDates, setAvailableDates] = useState<RaceDayInfo[] | null>(null);
  const [raceCourses, setRaceCourses] = useState<RaceCourse[] | null>(null);
  const [debugHtml, setDebugHtml] = useState<string | null>(null);
  const [debugUrl, setDebugUrl] = useState<string | null>(null);


  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const resetState = useCallback((resetFile = true) => {
      setError(null);
      setExtractedData(null);
      setAnalysis(null);
      setImageUris([]);
      setRaceCourses(null);
      setAvailableDates(null);
      setCrawlDay('');
      setDebugHtml(null);
      setDebugUrl(null);
      if (resetFile) {
        setFileName(null);
        setSelectedFile(null);
        if(fileInputRef.current) fileInputRef.current.value = '';
      }
  }, []);

  const resetCrawlState = useCallback(() => {
      setError(null);
      setExtractedData(null);
      setAnalysis(null);
      setImageUris([]);
      setRaceCourses(null);
      setCrawlDay('');
      setDebugHtml(null);
      setDebugUrl(null);
  }, []);

  const fetchAvailableDays = useCallback(async (year: string, month: string) => {
    if (!year || !month) return;
    setIsProcessingDates(true);
    resetCrawlState();

    const result = await handleGetRaceDates({ year, month });
    if (result.error) {
      setError(result.error);
      toast({ variant: 'destructive', title: '開催日取得エラー', description: result.error });
    } else {
      setAvailableDates(result.data?.dates || []);
      setDebugHtml(result.data?.htmlContent || null);
    }
    setIsProcessingDates(false);
  }, [toast, resetCrawlState]);
  
  useEffect(() => {
    fetchAvailableDays(crawlYear, crawlMonth);
  }, [crawlYear, crawlMonth, fetchAvailableDays]);


  useEffect(() => {
    if (typeof window !== 'undefined') {
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;
    }
  }, []);


  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setFileName(file.name);
      setSelectedFile(file);
      resetState(false);

      const dateMatch = file.name.match(/^(\d{8})/);
      if (dateMatch && dateMatch[1]) {
          const yyyymmdd = dateMatch[1];
          const year = yyyymmdd.substring(0, 4);
          const month = yyyymmdd.substring(4, 6);
          const day = yyyymmdd.substring(6, 8);
          setRaceDate(`${year}-${month}-${day}`);
      } else {
          setRaceDate(null);
      }
    }
  };

  const handlePdfSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedFile) {
      setError('ファイルを選択してください。');
      toast({ variant: 'destructive', title: 'エラー', description: 'ファイルが選択されていません。' });
      return;
    }

    setIsProcessing(true);
    resetState(false);

    try {
        const { data, imageUris: generatedUris } = await extractStructuredDataFromPdf(selectedFile, raceDate);
        
        setImageUris(generatedUris);
        
        if (!data || data.races.length === 0) {
          setError("データが抽出できませんでした。PDFのフォーマットが異なる可能性があります。");
          toast({ variant: 'destructive', title: '抽出エラー', description: "データが抽出できませんでした。" });
        } else {
          setExtractedData(data);
          toast({ title: '抽出成功', description: 'PDFからデータを直接抽出しました。' });
        }
    } catch(e) {
        const errorMessage = e instanceof Error ? e.message : String(e);
        setError(`クライアントサイドでの抽出エラー: ${errorMessage}`);
        toast({ variant: 'destructive', title: '抽出エラー', description: errorMessage });
    } finally {
        setIsProcessing(false);
    }
  };
  
  const handleGetCoursesSubmit = async () => {
    if (!crawlDay) {
        toast({ variant: 'destructive', title: 'エラー', description: '開催日を選択してください。' });
        return;
    }
    setIsProcessingCourses(true);
    setRaceCourses(null);
    setExtractedData(null);
    setAnalysis(null);
    setError(null);
    setDebugHtml(null);
    setDebugUrl(null);

    const result = await handleGetCourses({ year: crawlYear, month: crawlMonth, day: crawlDay });

    if(result.error) {
        setError(result.error);
        toast({ variant: 'destructive', title: '開催情報取得エラー', description: result.error });
    } else if (result.data) {
        setRaceCourses(result.data.courses);
        setDebugHtml(result.data.htmlContent || null);
        setDebugUrl(result.data.fetchedUrl || null);
        if (result.data.courses.length > 0) {
            toast({ title: '開催情報取得成功', description: `${result.data.courses.length}件の競馬場が見つかりました。` });
        } else {
            toast({ title: '開催情報なし', description: '指定された日付に開催されるレースはありませんでした。' });
        }
    }

    setIsProcessingCourses(false);
  }

  const handleCrawlSubmit = async (raceLinks: string[]) => {
    if (!raceLinks || raceLinks.length === 0) {
      setError('クローリング対象のURLがありません。');
      toast({ variant: 'destructive', title: 'エラー', description: 'URLがありません。' });
      return;
    }
    
    setIsProcessing(true);
    setExtractedData(null);
    setAnalysis(null);
    setError(null);
    
    const result = await handleCrawlRaces(raceLinks);

    if (result.error) {
        setError(result.error);
        toast({ variant: 'destructive', title: 'クローリングエラー', description: result.error });
    } else {
        setExtractedData(result.data);
        toast({ title: 'クローリング成功', description: 'netkeibaからデータを取得しました。' });
    }

    setIsProcessing(false);
  };
  
  const handleAnalysisClick = async () => {
    if (!extractedData?.races) {
      setError('分析対象の抽出データがありません。');
      toast({
        variant: 'destructive',
        title: 'エラー',
        description: '分析対象の抽出データがありません。',
      });
      return;
    }

    setIsAnalyzing(true);
    setAnalysis(null);
    setError(null);

    try {
      const result = await getAnalysis(JSON.stringify(extractedData.races));
      if (result.error) {
        setError(result.error);
        toast({
          variant: 'destructive',
          title: '分析エラー',
          description: result.error,
        });
      } else {
        setAnalysis(result.data);
        toast({
          title: '分析完了',
          description: 'AIによるデータ分析が完了しました。',
        });
      }
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      setError(`クライアントエラー: ${errorMessage}`);
      toast({
        variant: 'destructive',
        title: 'クライアントエラー',
        description: errorMessage,
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveToDbClick = async () => {
    if (!extractedData?.races) {
        toast({
            variant: 'destructive',
            title: 'エラー',
            description: '保存するデータがありません。',
        });
        return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await saveRacesToDb(extractedData.races);
      toast({
        title: '保存完了',
        description: `${extractedData.races.length}件のレースデータをデータベースに保存しました。`,
      });
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      setError(`データベース保存中にエラーが発生しました: ${errorMessage}`);
      toast({
        variant: 'destructive',
        title: 'クライアントエラー',
        description: `データベース保存中にエラーが発生しました: ${errorMessage}`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const structuredData = useMemo(() => {
    if (!extractedData?.races) return null;
    return extractedData.races.map(race => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { position, ...raceInfo } = race;
      if (race.position) {
          return {
              ...raceInfo,
              position: `x: ${Math.round(race.position.x)}, y: ${Math.round(race.position.y)}`,
          };
      }
      return raceInfo;
    });
  }, [extractedData]);

  const rawTextData = useMemo(() => {
    if (!extractedData) return "";
    try {
      return JSON.stringify(extractedData, null, 2);
    } catch {
      return "Could not stringify extracted data.";
    }
  }, [extractedData]);

  const iframeSrcDoc = useMemo(() => {
      if (!debugHtml) return undefined;
      // Add meta tag to prevent garbled text in iframe
      return `<meta charset="EUC-JP">${debugHtml}`;
  }, [debugHtml]);

  return (
    <main className="flex min-h-screen w-full flex-col items-center bg-background p-4 pt-10 sm:p-8 md:p-12">
      <div className="w-full max-w-4xl space-y-8">
        <header className="text-center">
          <Horse className="mx-auto h-16 w-16 text-primary" />
          <h1 className="mt-4 font-headline text-4xl font-bold tracking-tighter sm:text-5xl">
            競馬アナライザー
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground md:text-lg">
            PDFの競馬新聞をアップロード、またはnetkeibaから直接データを取得して、AIによるレース分析を瞬時に取得。
          </p>
          <Button asChild variant="ghost" className="mt-2">
            <Link href="/races">
              <Eye className="mr-2 h-4 w-4" />
              保存済みデータを表示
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
            <Tabs defaultValue="pdf" className="w-full" onValueChange={() => resetState()}>
                <CardHeader>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="pdf"><UploadCloud className="mr-2"/>PDFから入力</TabsTrigger>
                      <TabsTrigger value="crawl"><Globe className="mr-2"/>Netkeibaからクローリング</TabsTrigger>
                    </TabsList>
                </CardHeader>
              <TabsContent value="pdf">
                <form onSubmit={handlePdfSubmit}>
                  <CardContent>
                    <CardDescription className="mb-4 text-center">お持ちの競馬新聞PDFファイルを選択してください。</CardDescription>
                    <div
                      className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border p-10 text-center hover:border-primary/50"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <UploadCloud className="h-12 w-12 text-muted-foreground" />
                      <p className="mt-4 font-semibold">クリックしてアップロード、またはドラッグ＆ドロップ</p>
                      <p className="text-sm text-muted-foreground">PDF形式のみ対応</p>
                      <Input
                        ref={fileInputRef}
                        type="file"
                        name="pdf"
                        className="hidden"
                        accept="application/pdf"
                        onChange={handleFileChange}
                      />
                    </div>
                    {fileName && (
                      <div className="mt-4 flex items-center justify-center rounded-md border bg-secondary/50 p-3 text-sm">
                        <FileText className="mr-2 h-5 w-5 text-primary" />
                        <span className="font-medium">{fileName}</span>
                        {raceDate && <span className="ml-4 font-mono text-xs text-muted-foreground">({raceDate})</span>}
                      </div>
                    )}
                  </CardContent>
                  <CardFooter>
                    <Button type="submit" className="w-full" disabled={isProcessing || !fileName}>
                      {isProcessing ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Wand2 className="mr-2 h-4 w-4" />
                      )}
                      {isProcessing ? 'データを抽出中...' : 'データを抽出'}
                    </Button>
                  </CardFooter>
                </form>
              </TabsContent>
               <TabsContent value="crawl">
                 <CardContent className="space-y-4">
                    <CardDescription className="text-center">開催年月日を指定して、レース情報を取得します。</CardDescription>
                    
                    {/* Year and Month Selection */}
                    <div className="space-y-2">
                        <p className="font-medium text-sm">1. 開催年月を選択</p>
                        <div className="flex flex-col sm:flex-row gap-2">
                           <Input 
                                type="number"
                                placeholder="年"
                                value={crawlYear}
                                onChange={(e) => {
                                  setCrawlYear(e.target.value);
                                }}
                            />
                             <Input 
                                type="number"
                                placeholder="月"
                                value={crawlMonth}
                                onChange={(e) => {
                                  setCrawlMonth(e.target.value);
                                }}
                            />
                        </div>
                    </div>
                    
                    {/* Day Selection */}
                    <div className="space-y-2">
                      <p className="font-medium text-sm">2. 開催日を選択</p>
                        {isProcessingDates ? (
                            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>開催日を読み込み中...</span>
                            </div>
                        ) : availableDates && availableDates.length > 0 ? (
                           <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                              {availableDates.map(dateInfo => (
                                <Button 
                                  key={dateInfo.day}
                                  variant={crawlDay === dateInfo.day ? 'default' : 'outline'}
                                  onClick={() => {
                                    setRaceCourses(null);
                                    setDebugHtml(null);
                                    setDebugUrl(null);
                                    setCrawlDay(dateInfo.day);
                                  }}
                                  className="h-auto py-2 flex flex-col items-start text-left"
                                >
                                  <span className="font-bold text-lg">{dateInfo.day}</span>
                                  <div className="text-xs text-muted-foreground">{dateInfo.courses.join(', ')}</div>
                                  {dateInfo.gradedRaces.length > 0 && (
                                     <div className="mt-1 flex flex-wrap gap-1">
                                        {dateInfo.gradedRaces.map(race => (
                                           <Badge key={race} variant="secondary" className="text-xs px-1.5 py-0.5 bg-yellow-200 text-yellow-800">
                                               <Star className="mr-1 h-3 w-3"/>
                                               {race}
                                           </Badge>
                                        ))}
                                     </div>
                                  )}
                                </Button>
                              ))}
                           </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-2">選択された月には開催がありません。</p>
                        )}
                    </div>
                 </CardContent>
                 <CardFooter>
                   <Button onClick={handleGetCoursesSubmit} className="w-full" disabled={!crawlDay || isProcessingCourses || isProcessing}>
                     {isProcessingCourses ? (
                       <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                     ) : (
                       <Search className="mr-2 h-4 w-4" />
                     )}
                     {isProcessingCourses ? '検索中...' : '開催日のレースを検索'}
                   </Button>
                 </CardFooter>
               </TabsContent>
            </Tabs>
        </Card>
        
        { (isProcessing || isProcessingCourses || isProcessingDates) && !raceCourses && !extractedData && !debugHtml && (
            <Card>
                <CardContent className="p-6">
                    <div className="flex items-center space-x-4">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        <div>
                            <p className="font-semibold">データを処理しています...</p>
                            <p className="text-sm text-muted-foreground">これには少し時間がかかる場合があります。</p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        )}

        { debugHtml && (
             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center"><Code className="mr-2 h-5 w-5"/>デバッグ用HTMLプレビュー</CardTitle>
                    <CardDescription>クローリングで取得したページのHTMLソースです。開催日のリンクが正しく取得できているか確認してください。</CardDescription>
                     {debugUrl && (
                        <div className="flex items-center gap-2 pt-2 text-sm text-muted-foreground">
                            <Link2 className="h-4 w-4" />
                            <span className="font-mono">{debugUrl}</span>
                        </div>
                     )}
                </CardHeader>
                <CardContent>
                    <iframe srcDoc={iframeSrcDoc} className="w-full h-96 border rounded-md"/>
                </CardContent>
            </Card>
        )}
        
        { raceCourses && !isProcessing && (
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center"><CalendarCheck className="mr-2 h-5 w-5"/>開催競馬場一覧</CardTitle>
                    <CardDescription>{crawlYear}年{crawlMonth}月{crawlDay}日に開催される競馬場の一覧です。</CardDescription>
                </CardHeader>
                <CardContent>
                    {raceCourses.length > 0 ? (
                        <ul className="space-y-3">
                           {raceCourses.map((course) => (
                               <li key={course.name} className="flex flex-col sm:flex-row items-center justify-between p-3 bg-secondary/50 rounded-md">
                                   <div className="flex items-center">
                                       <CalendarDays className="mr-3 h-5 w-5 text-primary" />
                                       <span className="font-bold">{course.name}</span>
                                       <span className="ml-4 text-sm text-muted-foreground">({course.raceCount} レース)</span>
                                   </div>
                                   <Button 
                                    className="mt-2 sm:mt-0 w-full sm:w-auto"
                                    onClick={() => handleCrawlSubmit(course.raceLinks)}
                                    disabled={isProcessing}
                                   >
                                        <ListOrdered className="mr-2 h-4 w-4" />
                                        この競馬場の全レースを取得
                                   </Button>
                               </li>
                           ))}
                        </ul>
                    ) : (
                         <p className="p-4 text-center text-muted-foreground">指定された日付に開催されるレースはありませんでした。</p>
                    )}
                </CardContent>
            </Card>
        )}


        {imageUris.length > 0 && !isProcessing && (
            <Card>
                <CardHeader>
                    <CardTitle>解析対象ページのプレビュー</CardTitle>
                    <CardDescription>アップロードされたPDFの各ページです。デバッグ用の補助線が表示されています。</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center">
                    <Carousel className="w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg">
                        <CarouselContent>
                            {imageUris.map((uri, index) => (
                                <CarouselItem key={index}>
                                    <div className="p-1">
                                        <Card>
                                            <CardContent className="flex aspect-[1/1.414] items-center justify-center p-2">
                                                <img src={uri} alt={`Page ${index + 1}`} className="max-h-full max-w-full rounded-md shadow-md"/>
                                            </CardContent>
                                            <CardFooter className="pt-2 pb-2">
                                                <p className="text-sm text-muted-foreground mx-auto">ページ {index + 1}</p>
                                            </CardFooter>
                                        </Card>
                                    </div>
                                </CarouselItem>
                            ))}
                        </CarouselContent>
                        <CarouselPrevious />
                        <CarouselNext />
                    </Carousel>
                </CardContent>
            </Card>
        )}


        {extractedData && (
          <div className="space-y-8">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle>抽出データ</CardTitle>
                <CardDescription>抽出されたデータを確認・分析し、データベースに保存します。</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue={structuredData ? 'table' : 'text'} className="w-full">
                    <TabsList>
                      <TabsTrigger value="table" disabled={!structuredData}>
                        <ToggleLeft className="mr-2"/>
                        テーブル
                      </TabsTrigger>
                      <TabsTrigger value="text">
                        <ToggleRight className="mr-2"/>
                        テキスト
                      </TabsTrigger>
                    </TabsList>
                  <TabsContent value="table">
                    {structuredData ? (
                      <DataTable data={structuredData} />
                    ) : (
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>表示エラー</AlertTitle>
                        <AlertDescription>
                          抽出されたデータをテーブル形式で表示できませんでした。テキスト形式でデータを確認してください。
                        </AlertDescription>
                      </Alert>
                    )}
                  </TabsContent>
                  <TabsContent value="text">
                    <Textarea 
                      readOnly
                      value={rawTextData}
                      className="h-96 w-full font-mono text-xs"
                    />
                  </TabsContent>
                </Tabs>
              </CardContent>
              <CardFooter className="flex flex-col sm:flex-row gap-2">
                <Button onClick={handleAnalysisClick} disabled={isAnalyzing || !extractedData} className="w-full sm:w-auto">
                  {isAnalyzing ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <BrainCircuit className="mr-2 h-4 w-4" />
                  )}
                  {isAnalyzing ? '分析中...' : 'AIによる分析を生成'}
                </Button>
                <Button onClick={handleSaveToDbClick} disabled={isSaving || !extractedData} className="w-full sm:w-auto">
                    {isSaving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                        <Database className="mr-2 h-4 w-4" />
                    )}
                    {isSaving ? '保存中...' : 'データベースに保存'}
                </Button>
              </CardFooter>
            </Card>

            {isAnalyzing && (
              <CardContent>
                  <div className="flex items-center space-x-4">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <div>
                      <p className="font-semibold">AIがデータを分析しています...</p>
                      <p className="text-sm text-muted-foreground">鋭いインサイトを生成中です。</p>
                    </div>
                  </div>
              </CardContent>
            )}

            {analysis && (
              <Card>
                <CardHeader>
                    <CardTitle>AI分析結果</CardTitle>
                </CardHeader>
                <CardContent>
                    <Alert>
                        <BrainCircuit className="h-4 w-4" />
                        <AlertTitle>AIアナリストの洞察</AlertTitle>
                        <AlertDescription>
                          <div className="prose prose-sm max-w-none text-foreground dark:prose-invert" dangerouslySetInnerHTML={{ __html: analysis.analysis.replace(/\\n/g, '<br />') }}/>
                        </AlertDescription>
                    </Alert>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

    
