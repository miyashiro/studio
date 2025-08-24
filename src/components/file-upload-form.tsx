
"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { FileUp, FileCheck } from "lucide-react";

import { extractAndStructureData } from "@/app/actions";
import { type RaceData } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  pdfFile: (typeof window === "undefined" ? z.any() : z.instanceof(FileList))
    .refine((files) => files?.length === 1, "ファイルを選択してください。")
    .refine(
      (files) => files?.[0]?.type === "application/pdf",
      "PDFファイルのみアップロードできます。"
    )
    .refine(
      (files) => files?.[0]?.size <= 5 * 1024 * 1024, // 5MB
      "ファイルサイズは5MB以下である必要があります。"
    ),
});

type FileUploadFormProps = {
  onDataExtracted: (data: RaceData[], fileName: string) => void;
};

export default function FileUploadForm({
  onDataExtracted,
}: FileUploadFormProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      pdfFile: undefined,
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const formData = new FormData();
    formData.append("pdfFile", values.pdfFile[0]);

    startTransition(async () => {
      const result = await extractAndStructureData(formData);
      if (result.success && result.data && result.fileName) {
        onDataExtracted(result.data, result.fileName);
        toast({
          title: "成功",
          description: "データの抽出が完了しました。",
        });
        form.reset();
        setSelectedFileName(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      } else {
        toast({
          variant: "destructive",
          title: "エラー",
          description: result.error || "不明なエラーが発生しました。",
        });
      }
    });
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    form.setValue("pdfFile", e.target.files);
    setSelectedFileName(e.target.files?.[0]?.name || null);
    form.trigger("pdfFile");
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="pdfFile"
          render={() => (
            <FormItem>
              <FormLabel
                htmlFor="file-upload"
                className={cn(
                  "flex h-32 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed transition-colors",
                  form.formState.errors.pdfFile ? "border-destructive" : "border-border hover:border-primary",
                  selectedFileName && "border-green-500"
                )}
              >
                {selectedFileName ? (
                  <>
                    <FileCheck className="h-8 w-8 text-green-500" />
                    <span className="mt-2 text-sm font-medium text-center">{selectedFileName}</span>
                  </>
                ) : (
                  <>
                    <FileUp className="h-8 w-8 text-muted-foreground" />
                    <span className="mt-2 text-sm font-medium">ファイルを選択</span>
                  </>
                )}
              </FormLabel>
              <FormControl>
                <Input
                  id="file-upload"
                  type="file"
                  accept=".pdf"
                  className="sr-only"
                  {...form.register("pdfFile")}
                  onChange={handleFileChange}
                  ref={fileInputRef}
                  disabled={isPending}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          className="w-full"
          loading={isPending}
          disabled={!form.formState.isValid || isPending}
        >
          {isPending ? "分析中..." : "アップロードして分析"}
        </Button>
      </form>
    </Form>
  );
}
