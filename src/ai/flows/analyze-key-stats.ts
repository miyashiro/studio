
'use server';

/**
 * @fileOverview A flow for analyzing key statistics from horse racing data.
 *
 * - analyzeKeyStats - A function that analyzes horse racing data and highlights key statistics.
 * - AnalyzeKeyStatsInput - The input type for the analyzeKeyStats function.
 * - AnalyzeKeyStatsOutput - The return type for the analyzeKeyStats function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeKeyStatsInputSchema = z.object({
  extractedData: z
    .string()
    .describe('The extracted horse racing data in a structured format.'),
});
export type AnalyzeKeyStatsInput = z.infer<typeof AnalyzeKeyStatsInputSchema>;

const AnalyzeKeyStatsOutputSchema = z.object({
  analysis: z.string().describe('The AI-powered analysis of the key statistics and patterns in the horse racing data.'),
});
export type AnalyzeKeyStatsOutput = z.infer<typeof AnalyzeKeyStatsOutputSchema>;

export async function analyzeKeyStats(input: AnalyzeKeyStatsInput): Promise<AnalyzeKeyStatsOutput> {
  return analyzeKeyStatsFlow(input);
}

const analyzeKeyStatsPrompt = ai.definePrompt({
  name: 'analyzeKeyStatsPrompt',
  input: {schema: AnalyzeKeyStatsInputSchema},
  output: {schema: AnalyzeKeyStatsOutputSchema},
  prompt: `You are an expert horse racing analyst.

  Analyze the following horse racing data and highlight key statistics or patterns that could be useful for making predictions.
  Provide a detailed analysis that includes potential insights and actionable information.

  Data: {{{extractedData}}}
  `,
    config: {
    safetySettings: [
      {
        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_HARASSMENT',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_HATE_SPEECH',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
        threshold: 'BLOCK_NONE',
      },
    ]
  }
});

const analyzeKeyStatsFlow = ai.defineFlow(
  {
    name: 'analyzeKeyStatsFlow',
    inputSchema: AnalyzeKeyStatsInputSchema,
    outputSchema: AnalyzeKeyStatsOutputSchema,
  },
  async input => {
    const {output} = await analyzeKeyStatsPrompt(input);
    return output!;
  }
);
