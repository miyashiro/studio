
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
import { ChevronDown, ChevronRight, ArrowUpDown } from "lucide-react";
import * as React from "react";
import { useMemo, useState } from 'react';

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


function SubTable({ data }: DataTableProps) {
    if (!data || data.length === 0) {
        return null;
    }
    
    type SortKey = 'score' | 'diff' | 'horse_number';
    type SortDirection = 'asc' | 'desc';

    const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection } | null>({ key: 'horse_number', direction: 'asc'});

    const { maxScore, minScore } = useMemo(() => {
        const validScores = data
            .map(h => parseFloat(h.score))
            .filter(s => !isNaN(s) && s !== null);
        
        if (validScores.length === 0) return { maxScore: null, minScore: null };

        const max = Math.max(...validScores);
        const min = Math.min(...validScores);
        return { maxScore: max, minScore: min };
    }, [data]);

    const sortedData = useMemo(() => {
        let sortableData = [...data];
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

                if (aNum < bNum) {
                    return sortConfig.direction === 'asc' ? -1 : 1;
                }
                if (aNum > bNum) {
                    return sortConfig.direction === 'asc' ? 1 : -1;
                }
                return 0;
            });
        }
        return sortableData;
    }, [data, sortConfig]);

    const requestSort = (key: SortKey) => {
        let direction: SortDirection = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const getSortIndicator = (key: SortKey) => {
        if (!sortConfig || sortConfig.key !== key) {
            return <ArrowUpDown className="ml-2 h-3 w-3" />;
        }
        if (sortConfig.direction === 'asc') {
            return <ArrowUpDown className="ml-2 h-3 w-3" />;
        }
        return <ArrowUpDown className="ml-2 h-3 w-3" />;
    };

    const headers = Object.keys(data[0] || {});
    const orderedHeaders = headers.filter(h => h !== 'raw_horse_text').concat(headers.filter(h => h === 'raw_horse_text'));
    const sortableColumns: SortKey[] = ['score', 'diff', 'horse_number'];

    return (
        <div className="p-4 bg-muted/50 rounded-md">
            <Table>
                <TableHeader>
                    <TableRow>
                        {orderedHeaders.map((header) => (
                            <TableHead key={header} className="font-bold capitalize text-foreground">
                                {sortableColumns.includes(header as SortKey) ? (
                                     <Button variant="ghost" onClick={() => requestSort(header as SortKey)} className="px-2 py-1 h-auto -ml-2">
                                        {translateHeader(header)}
                                        {getSortIndicator(header as SortKey)}
                                    </Button>
                                ) : (
                                    translateHeader(header)
                                )}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortedData.map((row, rowIndex) => {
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

    type RaceSortKey = 'race_number' | 'racecourse_name';
    type SortDirection = 'asc' | 'desc';
    const [sortConfig, setSortConfig] = useState<{ key: RaceSortKey; direction: SortDirection } | null>({ key: 'race_number', direction: 'asc'});
    
    // Collect all possible headers from the entire dataset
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

    const sortedData = useMemo(() => {
        let sortableData = [...data];
        if (sortConfig !== null) {
            sortableData.sort((a, b) => {
                const aVal = a[sortConfig.key];
                const bVal = b[sortConfig.key];

                if (sortConfig.key === 'race_number') {
                    const aNum = aVal ? parseInt(aVal.replace('R', ''), 10) : -Infinity;
                    const bNum = bVal ? parseInt(bVal.replace('R', ''), 10) : -Infinity;
                    if (aNum < bNum) return sortConfig.direction === 'asc' ? -1 : 1;
                    if (aNum > bNum) return sortConfig.direction === 'asc' ? 1 : -1;
                    return 0;
                }
                
                if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
                
                return 0;
            });
        }
        return sortableData;
    }, [data, sortConfig]);

    const requestSort = (key: RaceSortKey) => {
        let direction: SortDirection = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const getSortIndicator = (key: RaceSortKey) => {
        if (!sortConfig || sortConfig.key !== key) {
            return <ArrowUpDown className="ml-2 h-3 w-3" />;
        }
        return sortConfig.direction === 'asc' ? <span>▲</span> : <span>▼</span>;
    };
    
    const sortableColumns: RaceSortKey[] = ['race_number', 'racecourse_name'];


    return (
        <ScrollArea className="h-[70vh] w-full rounded-md border">
            <Table>
                <TableHeader className="sticky top-0 bg-secondary">
                    <TableRow>
                        {allKeys.map((header) => (
                            <TableHead key={header} className="font-bold capitalize">
                                {sortableColumns.includes(header as RaceSortKey) ? (
                                    <Button variant="ghost" onClick={() => requestSort(header as RaceSortKey)} className="px-2 py-1 h-auto -ml-2">
                                        {translateHeader(header)}
                                        {getSortIndicator(header as RaceSortKey)}
                                    </Button>
                                ) : (
                                    translateHeader(header)
                                )}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortedData.map((row, rowIndex) => (
                       row ? <DataTableRow key={rowIndex} row={row} headers={allKeys} /> : null
                    ))}
                </TableBody>
            </Table>
        </ScrollArea>
    );
}
