import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CarbonTrack' });
  });

  app.post('/api/extract-receipt', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable live AI receipt extraction.',
      });
      return;
    }

    const { fileData, mimeType, fileName } = req.body as {
      fileData?: string;
      mimeType?: string;
      fileName?: string;
    };

    if (!fileData || !mimeType) {
      res.status(400).json({ error: 'Missing fileData or mimeType in request body.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const base64Clean = fileData.includes(',') ? fileData.split(',')[1] : fileData;

      const extractionPrompt =
        `Extract freight logistics shipment details from this invoice or receipt (${fileName || 'uploaded_invoice'}). ` +
        'Return accurate values for supplier name, shipment date (YYYY-MM-DD), freight weight in metric tons, ' +
        'freight cost in INR (numeric), transport mode (Truck, Train, Ship, or Plane), vehicle type ' +
        '(Light Truck, Heavy Truck, Rail Freight, Sea Freight, or Air Freight), origin pickup location, ' +
        'destination delivery location, and estimated route distance in kilometers. ' +
        'If a field is ambiguous or missing, provide the most reasonable logistics estimate based on the document.';

      const inputBlocks: Array<Record<string, unknown>> = [];

      if (mimeType.startsWith('image/')) {
        inputBlocks.push({
          type: 'image',
          mime_type: mimeType,
          data: base64Clean,
        });
      } else if (mimeType === 'application/pdf') {
        inputBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: base64Clean,
        });
      } else {
        const textContent = Buffer.from(base64Clean, 'base64').toString('utf8').slice(0, 16000);
        inputBlocks.push({
          type: 'text',
          text: `Document contents (${fileName || 'receipt'}):\n${textContent}`,
        });
      }

      inputBlocks.push({
        type: 'text',
        text: extractionPrompt,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction:
          'You are a freight logistics document parser for CarbonTrack. Extract structured Scope 3 logistics fields strictly matching the JSON schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              supplier: { type: 'string', description: 'Carrier or freight supplier company name' },
              shipmentDate: { type: 'string', description: 'Shipment date in YYYY-MM-DD format' },
              weightTons: { type: 'number', description: 'Cargo weight in metric tons' },
              costInr: { type: 'number', description: 'Freight invoice cost in INR' },
              transportMode: {
                type: 'string',
                enum: ['Truck', 'Train', 'Ship', 'Plane'],
                description: 'Primary transport mode',
              },
              vehicleType: {
                type: 'string',
                enum: ['Light Truck', 'Heavy Truck', 'Rail Freight', 'Sea Freight', 'Air Freight'],
                description: 'GLEC vehicle classification',
              },
              origin: { type: 'string', description: 'Origin pickup hub or city' },
              destination: { type: 'string', description: 'Destination warehouse or city' },
              distanceKm: { type: 'number', description: 'Route distance in kilometers' },
            },
            required: [
              'supplier',
              'shipmentDate',
              'weightTons',
              'costInr',
              'transportMode',
              'vehicleType',
              'origin',
              'destination',
              'distanceKm',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty extraction response.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ extracted: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to extract invoice fields.';
      console.error('Receipt extraction error:', err);
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CarbonTrack server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
