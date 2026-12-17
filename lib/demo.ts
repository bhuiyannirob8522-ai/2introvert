// Simulated stranger for demo mode (no NEXT_PUBLIC_WS_URL). Realistic BD-flavoured replies.
const OPENERS = ["Hi! Kemon acho? 😊","Hello stranger! Where are you from?","Assalamu alaikum, ki korcho?","Heyy, bored chilam, tumi?","Hi! First time here?"];
const REPLIES = [
  "Haha same here 😂","Interesting! Aro bolo","Ami Cumilla theke, tumi?","Ajke weather ta khub bhalo na?",
  "Cha kheyecho? Ami ek cup cha niye boshechi ☕","Ki porashona koro naki job?","Amar favourite holo brishtir din",
  "Tumi ki gan shuno? Ami Kaavish shuni majhe majhe","Sotti bolte ekhane bhalo manush pawa kothin",
  "Tomar hobby ki?","Ami football dekhte bhalobashi","Dhaka te thako?","Ekdom thik bolcho",
  "Hmm bujhlam... tarpor?","Rat jege acho keno? 😄","Amar naam bolbo na, stranger-i thaki 😅",
];
const QUESTIONS = ["Tumi kothay thako?","Ki korcho ekhon?","Favourite khabar ki?","Movie dekho? Last ki dekhle?","Student naki?"];
export function demoOpener(): string { return OPENERS[Math.floor(Math.random() * OPENERS.length)]; }
export function demoReply(userText: string, turn: number): string {
  const t = userText.toLowerCase();
  if (/(hi|hello|hey|salam)/.test(t)) return "Hello hello! Kemon acho?";
  if (/(kemon|how are)/.test(t)) return "Alhamdulillah bhalo, tumi kemon?";
  if (/(nam|name)/.test(t)) return "Naam secret thakuk, stranger hishebei moja 😄";
  if (/(kothay|where|from)/.test(t)) return "Bangladesh thekei, tumi?";
  if (/(bye|allah hafez|jai)/.test(t)) return "Allah hafez! Bhalo theko 🤍";
  if (turn % 4 === 3) return QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  return REPLIES[Math.floor(Math.random() * REPLIES.length)];
}
export const DEMO_COUNTRIES: { code: string; flag: string; name: string }[] = [
  { code: "BD", flag: "🇧🇩", name: "Bangladesh" },
  { code: "IN", flag: "🇮🇳", name: "India" },
  { code: "PK", flag: "🇵🇰", name: "Pakistan" },
  { code: "US", flag: "🇺🇸", name: "United States" },
  { code: "GB", flag: "🇬🇧", name: "United Kingdom" },
];
