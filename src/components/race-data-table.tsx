"use client";

import { useMemo, useState } from "react";
import { type RaceData } from "@/lib/types";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Search, Filter } from "lucide-react";

type RaceDataTableProps = {
  data: RaceData[];
};

export default function RaceDataTable({ data }: RaceDataTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [raceFilter, setRaceFilter] = useState("all");

  const uniqueRaces = useMemo(() => {
    const races = new Set(data.map((item) => item.raceName));
    return ["all", ...Array.from(races)];
  }, [data]);

  const filteredData = useMemo(() => {
    return data
      .filter((item) => {
        if (raceFilter === "all") return true;
        return item.raceName === raceFilter;
      })
      .filter((item) => {
        const lowerCaseSearch = searchTerm.toLowerCase();
        return (
          item.horseName.toLowerCase().includes(lowerCaseSearch) ||
          item.jockey.toLowerCase().includes(lowerCaseSearch) ||
          item.course.toLowerCase().includes(lowerCaseSearch) ||
          item.prediction.toLowerCase().includes(lowerCaseSearch)
        );
      });
  }, [data, searchTerm, raceFilter]);

  const getPredictionVariant = (prediction: string) => {
    switch (prediction) {
      case "本命":
        return "default";
      case "対抗":
        return "secondary";
      case "単穴":
        return "destructive";
      default:
        return "outline";
    }
  };

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border h-64 text-center">
        <p className="text-muted-foreground">データがありません。</p>
        <p className="text-sm text-muted-foreground">
          PDFをアップロードしてデータを表示します。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-grow">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="馬名、騎手名などで検索..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={raceFilter} onValueChange={setRaceFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                    <SelectValue placeholder="レースで絞り込み" />
                </SelectTrigger>
                <SelectContent>
                    {uniqueRaces.map((race) => (
                    <SelectItem key={race} value={race}>
                        {race === "all" ? "全てのレース" : race}
                    </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>レース名</TableHead>
              <TableHead className="hidden md:table-cell">日付</TableHead>
              <TableHead>馬番</TableHead>
              <TableHead>馬名</TableHead>
              <TableHead className="hidden sm:table-cell">騎手</TableHead>
              <TableHead>予想</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length > 0 ? (
              filteredData.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.raceName}</TableCell>
                  <TableCell className="hidden md:table-cell">{item.date}</TableCell>
                  <TableCell>{item.horseNumber}</TableCell>
                  <TableCell>{item.horseName}</TableCell>
                  <TableCell className="hidden sm:table-cell">{item.jockey}</TableCell>
                  <TableCell>
                    <Badge variant={getPredictionVariant(item.prediction)}>
                      {item.prediction}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  結果が見つかりません。
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
