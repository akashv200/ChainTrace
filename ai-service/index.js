import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const PredictSchema = z.object({
  productId: z.string(),
  temperature: z.number().optional(),
  humidity: z.number().optional(),
  expectedMinTemp: z.number().optional().default(2),
  expectedMaxTemp: z.number().optional().default(8),
});

function detectAnomaly(snapshot) {
  const min = snapshot.expectedMinTemp;
  const max = snapshot.expectedMaxTemp;
  const temp = snapshot.temperature ?? 0;

  if (temp < min || temp > max) {
    const score = Math.min(1, Math.abs(temp - (temp < min ? min : max)) / 8 + 0.65);
    return {
      score,
      isAnomaly: true,
      reason: `Temperature ${temp}C out of expected range (${min}-${max}C)`
    };
  }

  return {
    score: 0.08,
    isAnomaly: false
  };
}

app.post('/predict', (req, res) => {
  const result = PredictSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: 'Invalid input', details: result.error });
  }

  const prediction = detectAnomaly(result.data);
  res.json({
    productId: result.data.productId,
    ...prediction,
    modelVersion: 'v1.0.0-production',
    timestamp: new Date().toISOString()
  });
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 5005;
app.listen(PORT, () => {
  console.log(`[ai-service] Running on port ${PORT}`);
});
