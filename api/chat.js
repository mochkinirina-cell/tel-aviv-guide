// רץ ב-Vercel: מעביר את השאלה ל-Gemini עם המפתח השמור בהגדרות, כך שהוא לא מגיע לדפדפן
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
// כשמודל עמוס או איטי עוברים לבא אחריו. ביחד פחות מ-40 השניות שהעמוד מחכה
const MODELS = [
  { name: 'gemini-3.8-flash', timeout: 8000 },
  { name: 'gemini-3.5-flash-lite', timeout: 14000 },
  { name: 'gemini-3.6-flash', timeout: 14000 }
];
const MAX_BODY = 40000;

function sameSite(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch (error) { return false; }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status, message) => res.status(status).json({ error: { message: message } });

  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (req.method !== 'POST') return fail(405, 'POST only');
  if (!sameSite(req)) return fail(403, 'Wrong origin');
  if (!key) return fail(500, 'Chat is not configured');

  let body;
  try { body = req.body; } catch (error) { return fail(400, 'Invalid JSON'); }
  if (!body || !Array.isArray(body.contents) || !body.systemInstruction) return fail(400, 'Invalid request');
  const payload = JSON.stringify({
    systemInstruction: body.systemInstruction,
    contents: body.contents,
    generationConfig: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: 'low' },
      maxOutputTokens: 4096
    }
  });
  if (payload.length > MAX_BODY) return fail(413, 'Request too long');

  let last = { status: 503, data: { error: { message: 'Gemini is busy' } } };
  for (const model of MODELS) {
    try {
      const response = await fetch(GEMINI_URL + model.name + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: payload,
        signal: AbortSignal.timeout(model.timeout)
      });
      last = { status: response.status, data: await response.json() };
      res.setHeader('X-Guide-Model', model.name);
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      console.warn(model.name + ' did not answer: ' + error.name);
    }
  }
  return res.status(last.status).json(last.data);
};
