export const LANGUAGES = [
  "English", "Spanish", "French", "German", "Italian", "Portuguese", "Dutch",
  "Russian", "Polish", "Turkish", "Arabic", "Hebrew", "Hindi", "Marathi",
  "Bengali", "Tamil", "Telugu", "Urdu", "Punjabi", "Gujarati",
  "Mandarin Chinese", "Cantonese", "Japanese", "Korean", "Vietnamese",
  "Thai", "Indonesian", "Malay", "Filipino", "Swahili", "Greek",
  "Czech", "Swedish", "Norwegian", "Danish", "Finnish", "Hungarian",
  "Romanian", "Ukrainian",
] as const;

export const GOALS = [
  { value: "travel", label: "Travel", emoji: "✈️" },
  { value: "work", label: "Work", emoji: "💼" },
  { value: "school", label: "School", emoji: "🎓" },
  { value: "immigration", label: "Immigration", emoji: "🌍" },
  { value: "exams", label: "Exams", emoji: "📝" },
  { value: "daily", label: "Daily Communication", emoji: "💬" },
  { value: "personal", label: "Personal Interest", emoji: "✨" },
];

export const LEVELS = [
  { value: "complete_beginner", label: "Complete Beginner", desc: "I don't know any words yet" },
  { value: "beginner", label: "Beginner", desc: "I know some basic words and phrases" },
  { value: "intermediate", label: "Intermediate", desc: "I can have simple conversations" },
  { value: "advanced", label: "Advanced", desc: "I'm fluent but want to perfect it" },
];

export const TIME_COMMITMENTS = [10, 20, 30, 60];

export const SCENARIOS = [
  { key: "restaurant", title: "Restaurant", emoji: "🍽️", desc: "Order food, ask for the bill, handle dietary needs." },
  { key: "airport", title: "Airport", emoji: "✈️", desc: "Check-in, security, boarding, lost luggage." },
  { key: "hotel", title: "Hotel", emoji: "🏨", desc: "Check-in, requests, complaints, check-out." },
  { key: "taxi", title: "Taxi / Rideshare", emoji: "🚕", desc: "Give directions, negotiate fares, small talk." },
  { key: "shopping", title: "Shopping", emoji: "🛍️", desc: "Ask for sizes, prices, returns, recommendations." },
  { key: "hospital", title: "Hospital / Clinic", emoji: "🏥", desc: "Describe symptoms, get a prescription." },
  { key: "interview", title: "Job Interview", emoji: "💼", desc: "Introduce yourself, answer common questions." },
  { key: "admission", title: "College Admission", emoji: "🎓", desc: "Interview, document review, campus tour." },
  { key: "meeting", title: "Business Meeting", emoji: "📊", desc: "Lead an agenda, give updates, negotiate." },
  { key: "customer", title: "Customer Service", emoji: "📞", desc: "Report a problem, request a refund." },
  { key: "bank", title: "Banking", emoji: "🏦", desc: "Open an account, transfer money, dispute charges." },
  { key: "immigration", title: "Immigration Office", emoji: "🛂", desc: "Visa interviews, document Q&A." },
];
