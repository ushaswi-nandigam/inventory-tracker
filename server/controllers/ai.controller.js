import { buildAIContext } from '../services/ai/context.service.js';
import { geminiService } from '../services/ai/gemini.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const chat = asyncHandler(async (req, res) => {
  assertValid(req);
  const context = await buildAIContext();
  const answer = await geminiService.generateAnswer({
    message: req.body.message.trim(),
    history: req.body.history ?? [],
    context,
  });
  res.json({ success: true, data: { answer, context } });
});
