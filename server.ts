import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_CHARS = 10_000_000;

interface RosterHint {
  rollNo: number;
  name: string;
}

interface OcrDetectedEntry {
  rollNo: number | null;
  name: string | null;
  rawText: string;
  confidence: 'high' | 'medium' | 'low';
}

interface OcrModelResult {
  entries: OcrDetectedEntry[];
  summary: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/ocr-attendance', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }

      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      if (!ALLOWED_MIME_TYPES.has(rawMime)) {
        res.status(400).json({
          error: 'Unsupported image format. Please upload a JPG, PNG, or WebP photo.',
        });
        return;
      }

      const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      if (!rawImage || rawImage.length > MAX_BASE64_CHARS) {
        res.status(400).json({
          error: 'Image payload is missing or exceeds the 10MB size limit.',
        });
        return;
      }

      const base64Data = rawImage.includes(',')
        ? rawImage.slice(rawImage.indexOf(',') + 1).trim()
        : rawImage;

      if (!base64Data || !/^[A-Za-z0-9+/=\s]+$/.test(base64Data)) {
        res.status(400).json({ error: 'Invalid base64 image data.' });
        return;
      }

      const maxStudents = Number(body.maxStudents);
      if (!Number.isInteger(maxStudents) || maxStudents < 1 || maxStudents > 500) {
        res.status(400).json({
          error: 'maxStudents must be a whole number between 1 and 500.',
        });
        return;
      }

      const rosterHints: RosterHint[] = [];
      if (Array.isArray(body.roster)) {
        for (const item of body.roster.slice(0, 500)) {
          if (
            item &&
            typeof item === 'object' &&
            typeof (item as Record<string, unknown>).rollNo === 'number' &&
            typeof (item as Record<string, unknown>).name === 'string'
          ) {
            const rNo = Math.trunc((item as Record<string, unknown>).rollNo as number);
            const rName = ((item as Record<string, unknown>).name as string).trim().slice(0, 120);
            if (rNo >= 1 && rNo <= maxStudents && rName) {
              rosterHints.push({ rollNo: rNo, name: rName });
            }
          }
        }
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable Photo OCR.',
        });
        return;
      }

      const rosterContext =
        rosterHints.length > 0
          ? `\nKnown class roster (Roll No -> Student Name) for reference:\n${rosterHints
              .map((r) => `${r.rollNo}: ${r.name}`)
              .join('\n')}`
          : '';

      const prompt = [
        `You are reading a photo of a handwritten or printed classroom attendance sheet, sign-in list, or roll-number list.`,
        `Valid roll numbers for this class are integers from 1 to ${maxStudents}.`,
        `Extract EVERY student who is listed as present or whose roll number / name appears on the attendance sheet.`,
        `Rules:`,
        `- If the sheet has explicit Present/Absent columns (e.g., P/A, ticks/crosses, checkmarks), ONLY include students marked Present (P, tick, checkmark, signed). Ignore students explicitly marked Absent (A, cross, X).`,
        `- If the sheet is simply a list of roll numbers and/or names of attending students (e.g., handwritten roll numbers or a sign-in sheet), extract all listed roll numbers and names.`,
        `- If a roll number has a prefix or zero-padding (like "05", "R-12", "24MBA015"), extract the student's integer roll number (e.g. 5, 12, 15) when it falls cleanly within 1 to ${maxStudents}.`,
        `- If only a student name is written and it closely matches a name in the known class roster below, fill in both their rollNo and name.`,
        `- Preserve the original snippet from the sheet in rawText and rate confidence as "high", "medium", or "low".`,
        `- Never invent students not visible in the image.`,
        rosterContext,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: rawMime,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              entries: {
                type: Type.ARRAY,
                description: 'All detected present student roll numbers and/or names from the sheet.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rollNo: {
                      type: Type.INTEGER,
                      nullable: true,
                      description: 'Detected integer roll number if available, otherwise null.',
                    },
                    name: {
                      type: Type.STRING,
                      nullable: true,
                      description: 'Detected student name if available, otherwise null.',
                    },
                    rawText: {
                      type: Type.STRING,
                      description: 'Exact short text read from the image for this entry.',
                    },
                    confidence: {
                      type: Type.STRING,
                      description: 'Confidence level: high, medium, or low.',
                    },
                  },
                  required: ['rawText', 'confidence'],
                },
              },
              summary: {
                type: Type.STRING,
                description: 'One short sentence describing what was detected on the attendance sheet.',
              },
            },
            required: ['entries', 'summary'],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      let parsed: OcrModelResult;
      try {
        parsed = JSON.parse(rawJson) as OcrModelResult;
      } catch {
        res.status(502).json({
          error: 'Could not parse OCR output from the AI model. Please try a clearer photo.',
        });
        return;
      }

      const rawEntries = Array.isArray(parsed.entries) ? parsed.entries : [];
      const sanitizedEntries: OcrDetectedEntry[] = rawEntries
        .slice(0, 500)
        .map((entry) => {
          const validRoll =
            typeof entry.rollNo === 'number' &&
            Number.isInteger(entry.rollNo) &&
            entry.rollNo >= 1 &&
            entry.rollNo <= maxStudents
              ? entry.rollNo
              : null;
          const validName =
            typeof entry.name === 'string' && entry.name.trim()
              ? entry.name.trim().slice(0, 120)
              : null;
          const rawText =
            typeof entry.rawText === 'string' && entry.rawText.trim()
              ? entry.rawText.trim().slice(0, 160)
              : validRoll !== null
                ? String(validRoll)
                : validName ?? '';
          const conf =
            entry.confidence === 'high' ||
            entry.confidence === 'medium' ||
            entry.confidence === 'low'
              ? entry.confidence
              : 'medium';

          return {
            rollNo: validRoll,
            name: validName,
            rawText,
            confidence: conf,
          };
        })
        .filter((e) => e.rollNo !== null || e.name !== null || e.rawText !== '');

      res.json({
        entries: sanitizedEntries,
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 240)
            : `Detected ${sanitizedEntries.length} entry(s) on the attendance sheet.`,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error during OCR processing.';
      const status =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('403') || message.includes('API_KEY_INVALID')
            ? 403
            : 500;
      res.status(status).json({
        error:
          status === 429
            ? 'OCR rate limit reached. Please wait a moment and try again.'
            : status === 403
              ? 'API key permission error. Please check GEMINI_API_KEY in Settings > Secrets.'
              : `OCR scan failed: ${message}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-client-ws',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });'
              );
            }
            return null;
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
