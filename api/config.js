// רץ ב-Vercel: מוסר לעמוד את המפתח למפה, ואומר אם יש מפתח לצ'אט (בלי לחשוף אותו)
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    mapsKey: (process.env.MAPS_API_KEY || '').trim(),
    chat: Boolean((process.env.GEMINI_API_KEY || '').trim())
  });
};
