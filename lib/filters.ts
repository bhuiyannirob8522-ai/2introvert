// Safety filters (ECC security-review: sanitize before delivery, never trust input)
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
export function normalizeDigits(s: string): string {
  return s.replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)));
}
const RUDE = ["stupid","idiot","dumb","hate you","shut up","pagol","bokachoda","kutta","shala","harami","fuck","shit","bitch","asshole"];
export function isRude(text: string): boolean {
  const t = text.toLowerCase();
  return RUDE.some((w) => t.includes(w));
}
/**
 * Redact contact info. Social handles allowed only when allowSocial (both sent >=10).
 * Returns filtered text + whether anything was masked.
 */
export function filterMessage(raw: string, allowSocial: boolean): { text: string; masked: boolean } {
  let text = raw;
  let masked = false;
  const sub = (re: RegExp, rep = "***") => {
    if (re.test(text)) masked = true;
    text = text.replace(re, rep);
  };
  // Emails
  sub(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  // URLs
  sub(/(https?:\/\/|www\.)[^\s]+/gi);
  sub(/\b[a-z0-9-]+\.(com|net|org|bd|io|me|link|xyz|top|site|online)\b(\/[^\s]*)?/gi);
  // WhatsApp / Telegram references (always masked)
  sub(/\b(whatsapp|whats app|wa\.me|telegram|t\.me|imo|viber|signal)\b[^\s]*/gi);
  // Phone numbers: English + Bangla digits, 7+ digit runs with separators
  sub(/(\+?[\d০-৯][\s\-.]?){7,}[\d০-৯]/g);
  // Social handles / mentions of platforms before unlock
  if (!allowSocial) {
    sub(/\b(facebook|fb|instagram|insta|ig|tiktok|snapchat|snap|discord|x\.com|twitter)\b[^\s]*/gi);
    sub(/@[a-zA-Z0-9_.]{3,}/g);
  }
  return { text, masked };
}
export function isLateNight(d = new Date()): boolean {
  const h = d.getHours();
  return h >= 0 && h < 5;
}
