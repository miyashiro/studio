
import {
    Table,
    TableHeader,
    TableRow,
    TableHead,
    TableBody,
    TableCell
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
import * as React from "react";
import { useMemo } from 'react';

interface DataTableProps {
    data: Record<string, any>[];
}

const headerTranslations: Record<string, string> = {
    race_date: '開催日',
    race_number: 'レース番号',
    race_name: 'レース名',
    track_type: '馬場',
    distance: '距離',
    horses: '出走馬',
    racecourse_name: '競馬場',
    evaluation: '評価',
    horse_number: '馬番',
    horse_name: '馬名',
    score: 'スコア',
    diff: '差',
    position: '位置(x, y)',
    raw_header_text: '抽出元テキスト',
    raw_horse_text: '抽出元馬テキスト',
};

const translateHeader = (header: string) => headerTranslations[header] || header.replace(/_/g, ' ');

// Function to calculate color based on score
const getScoreColor = (score: number, minScore: number, maxScore: number): { backgroundColor: string; color: string } => {
    if (isNaN(score) || minScore === maxScore) {
        return { backgroundColor: 'transparent', color: 'inherit' };
    }
    
    // Normalize score to a 0-1 range
    const normalizedScore = (score - minScore) / (maxScore - minScore);
    
    // HSL color for red: hue=0. We will interpolate lightness.
    // Let's go from a light red (or pinkish) to a strong red.
    // For a gradient from white to red, we can interpolate saturation and lightness.
    // White: H(any), S(0%), L(100%)
    // Red: H(0), S(100%), L(50%)
    // We'll use a simpler gradient for more contrast: High scores are more red.
    const lightness = 90 - (normalizedScore * 40); // from 90% (light pink) to 50% (red)
    const saturation = 50 + (normalizedScore * 50); // from 50% to 100%
    
    const backgroundColor = `hsl(0, ${saturation}%, ${lightness}%)`;
    const textColor = lightness < 75 ? 'white' : 'black'; // Use white text on darker colors

    return { backgroundColor, color: textColor };
};


function SubTable({ data }: DataTableProps) {
    if (!data || data.length === 0) {
        return null;
    }

    const { maxScore, minScore } = useMemo(() => {
        const validScores = data
            .map(h => parseFloat(h.score))
            .filter(s => !isNaN(s) && s !== null);
        
        if (validScores.length === 0) return { maxScore: null, minScore: null };

        const max = Math.max(...validScores);
        const min = Math.min(...validScores);
        return { maxScore: max, minScore: min };
    }, [data]);

    const headers = Object.keys(data[0] || {});
    // Make raw_horse_text the last column
    const orderedHeaders = headers.filter(h => h !== 'raw_horse_text').concat(headers.filter(h => h === 'raw_horse_text'));

    return (
        <div className="p-4 bg-muted/50 rounded-md">
            <Table>
                <TableHeader>
                    <TableRow>
                        {orderedHeaders.map((header) => (
                            <TableHead key={header} className="font-bold capitalize text-foreground">
                                {translateHeader(header)}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.map((row, rowIndex) => {
                        const currentScore = row.score ? parseFloat(row.score) : NaN;
                        
                        const scoreStyle = (maxScore !== null && minScore !== null) 
                            ? getScoreColor(currentScore, minScore, maxScore)
                            : {};

                        return (
                            <TableRow key={rowIndex}>
                                {orderedHeaders.map((header) => (
                                    <TableCell 
                                        key={`${rowIndex}-${header}`} 
                                        className={`${header === 'raw_horse_text' ? 'text-xs text-muted-foreground' : ''}`}
                                        style={header === 'score' ? scoreStyle : {}}
                                    >
                                        {String(row[header] === undefined || row[header] === null ? '' : row[header])}
                                    </TableCell>
                                ))}
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </div>
    );
}

const DataTableRow = ({ row, headers }: { row: Record<string, any>, headers: string[] }) => {
    const [isOpen, setIsOpen] = React.useState(false);
    const hasHorses = row.horses && Array.isArray(row.horses) && row.horses.length > 0;

    return (
        <React.Fragment>
            <TableRow>
                {headers.map((header) => (
                    <TableCell key={header}>
                        {header.toLowerCase() === 'horses' && hasHorses ? (
                            <Button variant="ghost" size="sm" className="-ml-4" onClick={() => setIsOpen(!isOpen)}>
                                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                <span className="ml-2">{row.horses.length} 頭</span>
                            </Button>
                        ) : typeof row[header] === 'object' && row[header] !== null ? (
                            JSON.stringify(row[header])
                        ) : (
                             row[header] !== undefined ? String(row[header]) : null
                        )}
                    </TableCell>
                ))}
            </TableRow>
            {hasHorses && isOpen && (
                <TableRow>
                    <TableCell colSpan={headers.length} className="p-0">
                        <SubTable data={row.horses} />
                    </TableCell>
                </TableRow>
            )}
        </React.Fragment>
    )
}

export function DataTable({ data }: DataTableProps) {
    if (!data || data.length === 0) {
        return <p className="p-4 text-center text-muted-foreground">No structured data to display.</p>;
    }
    
    // Collect all possible headers from the entire dataset, excluding 'horses'
    const allKeys = data.reduce((keys, row) => {
        if (row) {
            Object.keys(row).forEach(key => {
                if (!keys.includes(key)) {
                    keys.push(key);
                }
            });
        }
        return keys;
    }, [] as string[]);


    return (
        <ScrollArea className="h-96 w-full rounded-md border">
            <Table>
                <TableHeader className="sticky top-0 bg-secondary">
                    <TableRow>
                        {allKeys.map((header) => (
                            <TableHead key={header} className="font-bold capitalize">
                                {translateHeader(header)}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.map((row, rowIndex) => (
                       row ? <DataTableRow key={rowIndex} row={row} headers={allKeys} /> : null
                    ))}
                </TableBody>
            </Table>
        </ScrollArea>
    );
}
