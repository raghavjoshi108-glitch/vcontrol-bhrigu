/**
 * Bhrigu Saral Paddhati (BSP) Canon & Bhrigu Nandi Nadi (BNN) Knowledge Base
 * Codified Bhrigu Predictive Rules, BNN Trines, Upapada Lagna,
 * Karmic Debts (Rinas), Job vs Business parameters, Presets,
 * and Global Cities Database for Birth Chart Generation.
 * Created by Raghav B Joshi
 */

// 12 Zodiac Signs (Rasis) with Elements and Qualities
const SIGNS = [
  { id: 1, name: "Aries", sanskrit: "Mesha", lord: "Mars", element: "Fire", modality: "Movable", symbol: "♈", trikId: 1 },
  { id: 2, name: "Taurus", sanskrit: "Vrishabha", lord: "Venus", element: "Earth", modality: "Fixed", symbol: "♉", trikId: 2 },
  { id: 3, name: "Gemini", sanskrit: "Mithuna", lord: "Mercury", element: "Air", modality: "Dual", symbol: "♊", trikId: 3 },
  { id: 4, name: "Cancer", sanskrit: "Karka", lord: "Moon", element: "Water", modality: "Movable", symbol: "♋", trikId: 4 },
  { id: 5, name: "Leo", sanskrit: "Simha", lord: "Sun", element: "Fire", modality: "Fixed", symbol: "♌", trikId: 1 },
  { id: 6, name: "Virgo", sanskrit: "Kanya", lord: "Mercury", element: "Earth", modality: "Dual", symbol: "♍", trikId: 2 },
  { id: 7, name: "Libra", sanskrit: "Tula", lord: "Venus", element: "Air", modality: "Movable", symbol: "♎", trikId: 3 },
  { id: 8, name: "Scorpio", sanskrit: "Vrishchika", lord: "Mars", element: "Water", modality: "Fixed", symbol: "♏", trikId: 4 },
  { id: 9, name: "Sagittarius", sanskrit: "Dhanu", lord: "Jupiter", element: "Fire", modality: "Dual", symbol: "♐", trikId: 1 },
  { id: 10, name: "Capricorn", sanskrit: "Makara", lord: "Saturn", element: "Earth", modality: "Movable", symbol: "♑", trikId: 2 },
  { id: 11, name: "Aquarius", sanskrit: "Kumbha", lord: "Saturn", element: "Air", modality: "Fixed", symbol: "♒", trikId: 3 },
  { id: 12, name: "Pisces", sanskrit: "Meena", lord: "Jupiter", element: "Water", modality: "Dual", symbol: "♓", trikId: 4 }
];

// 9 Planets (Nava Grahas)
const PLANETS = [
  { id: "Sun", name: "Sun", sanskrit: "Surya", symbol: "Su", color: "#F59E0B", karakaOf: "Soul, Father, Authority, Government, Vitality", exaltation: 1, debilitation: 7 },
  { id: "Moon", name: "Moon", sanskrit: "Chandra", symbol: "Mo", color: "#38BDF8", karakaOf: "Mind, Mother, Emotions, Fluidity, Public", exaltation: 2, debilitation: 8 },
  { id: "Mars", name: "Mars", sanskrit: "Mangala", symbol: "Ma", color: "#EF4444", karakaOf: "Energy, Brothers, Real Estate, Surgery, Courage", exaltation: 10, debilitation: 4 },
  { id: "Mercury", name: "Mercury", sanskrit: "Budha", symbol: "Me", color: "#10B981", karakaOf: "Intellect, Speech, Commerce, Logic, Writing", exaltation: 6, debilitation: 12 },
  { id: "Jupiter", name: "Jupiter", sanskrit: "Guru", symbol: "Ju", color: "#FBBF24", karakaOf: "Wisdom, Children, Dharma, Wealth, Guru", exaltation: 4, debilitation: 10 },
  { id: "Venus", name: "Venus", sanskrit: "Shukra", symbol: "Ve", color: "#EC4899", karakaOf: "Relationships, Vehicles, Luxuries, Arts, Spouse", exaltation: 12, debilitation: 6 },
  { id: "Saturn", name: "Saturn", sanskrit: "Shani", symbol: "Sa", color: "#818CF8", karakaOf: "Karma, Hard Labor, Longevity, Discipline, Delays", exaltation: 7, debilitation: 1 },
  { id: "Rahu", name: "Rahu", sanskrit: "Rahu", symbol: "Ra", color: "#06B6D4", karakaOf: "Obsession, Foreign Land, Illusion, Technology, Suddenness", exaltation: 2, debilitation: 8 },
  { id: "Ketu", name: "Ketu", sanskrit: "Ketu", symbol: "Ke", color: "#FB923C", karakaOf: "Moksha, Detachment, Spirituality, Surrender, Secrets", exaltation: 8, debilitation: 2 }
];

// 12 Houses (Bhavas)
const HOUSES_INFO = [
  { number: 1, name: "Tanu Bhava", karaka: "Sun", theme: "Self, Physical Body, Head, Vitality, Persona, Beginnings" },
  { number: 2, name: "Dhana Bhava", karaka: "Jupiter", theme: "Accumulated Wealth, Speech, Family, Food, Face, Liquid Assets" },
  { number: 3, name: "Sahaja Bhava", karaka: "Mars", theme: "Effort, Courage, Younger Siblings, Short Travels, Hands, Writing" },
  { number: 4, name: "Sukha Bhava", karaka: "Moon", theme: "Mother, Vehicles, Fixed Assets, Inner Peace, Home, Chest" },
  { number: 5, name: "Putra Bhava", karaka: "Jupiter", theme: "Children, Purva Punya, Intelligence, Speculation, Romance" },
  { number: 6, name: "Ari / Ripu Bhava", karaka: "Mars / Saturn", theme: "Enemies, Debts, Disease, Litigation, Daily Work, Servants" },
  { number: 7, name: "Yuvati Bhava", karaka: "Venus", theme: "Spouse, Business Partnerships, Public Standing, Contracts" },
  { number: 8, name: "Randhra Bhava", karaka: "Saturn", theme: "Longevity, Sudden Transformations, Occult, Inheritance, Chronic Ills" },
  { number: 9, name: "Dharma Bhava", karaka: "Jupiter / Sun", theme: "Dharma, Father, Higher Wisdom, Guru, Fortune, Long Journeys" },
  { number: 10, name: "Karma Bhava", karaka: "Mercury / Sun / Sat", theme: "Career, Status, Executive Authority, Reputation, Public Action" },
  { number: 11, name: "Labha Bhava", karaka: "Jupiter", theme: "Gains, Older Siblings, Social Network, Aspirations, Cash Inflow" },
  { number: 12, name: "Vyaya Bhava", karaka: "Saturn / Ketu", theme: "Expenditures, Foreign Settlement, Isolation, Moksha, Sleep, Hospitals" }
];

// 27 Nakshatras
const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"
];

// ==========================================================================
// GLOBAL CITIES & COORDINATES DATABASE (POB PRESETS)
// ==========================================================================
const GLOBAL_CITIES = [
  { city: "San Francisco, USA", lat: 37.7749, lon: -122.4194, tz: -8.0 },
  { city: "New Delhi, India", lat: 28.6139, lon: 77.2090, tz: 5.5 },
  { city: "Mumbai, India", lat: 19.0760, lon: 72.8777, tz: 5.5 },
  { city: "Bengaluru, India", lat: 12.9716, lon: 77.5946, tz: 5.5 },
  { city: "Kolkata, India", lat: 22.5726, lon: 88.3639, tz: 5.5 },
  { city: "Chennai, India", lat: 13.0827, lon: 80.2707, tz: 5.5 },
  { city: "Hyderabad, India", lat: 17.3850, lon: 78.4867, tz: 5.5 },
  { city: "Ahmedabad, India", lat: 23.0225, lon: 72.5714, tz: 5.5 },
  { city: "Pune, India", lat: 18.5204, lon: 73.8567, tz: 5.5 },
  { city: "Jaipur, India", lat: 26.9124, lon: 75.7873, tz: 5.5 },
  { city: "Lucknow, India", lat: 26.8467, lon: 80.9462, tz: 5.5 },
  { city: "Varanasi, India", lat: 25.3176, lon: 82.9739, tz: 5.5 },
  { city: "Haridwar, India", lat: 29.9457, lon: 78.1642, tz: 5.5 },
  { city: "Ujjain, India", lat: 23.1765, lon: 75.7885, tz: 5.5 },
  { city: "Surat, India", lat: 21.1702, lon: 72.8311, tz: 5.5 },
  { city: "Chandigarh, India", lat: 30.7333, lon: 76.7794, tz: 5.5 },
  { city: "Bhopal, India", lat: 23.2599, lon: 77.4126, tz: 5.5 },
  { city: "Indore, India", lat: 22.7196, lon: 75.8577, tz: 5.5 },
  { city: "Nagpur, India", lat: 21.1458, lon: 79.0882, tz: 5.5 },
  { city: "Patna, India", lat: 25.5941, lon: 85.1376, tz: 5.5 },
  { city: "Srinagar, India", lat: 34.0837, lon: 74.7973, tz: 5.5 },
  { city: "Amritsar, India", lat: 31.6340, lon: 74.8723, tz: 5.5 },
  { city: "London, UK", lat: 51.5074, lon: -0.1278, tz: 0.0 },
  { city: "New York, USA", lat: 40.7128, lon: -74.0060, tz: -5.0 },
  { city: "Los Angeles, USA", lat: 34.0522, lon: -118.2437, tz: -8.0 },
  { city: "Chicago, USA", lat: 41.8781, lon: -87.6298, tz: -6.0 },
  { city: "Seattle, USA", lat: 47.6062, lon: -122.3321, tz: -8.0 },
  { city: "Toronto, Canada", lat: 43.6532, lon: -79.3832, tz: -5.0 },
  { city: "Vancouver, Canada", lat: 49.2827, lon: -123.1207, tz: -8.0 },
  { city: "Paris, France", lat: 48.8566, lon: 2.3522, tz: 1.0 },
  { city: "Berlin, Germany", lat: 52.5200, lon: 13.4050, tz: 1.0 },
  { city: "Frankfurt, Germany", lat: 50.1109, lon: 8.6821, tz: 1.0 },
  { city: "Rome, Italy", lat: 41.9028, lon: 12.4964, tz: 1.0 },
  { city: "Dubai, UAE", lat: 25.2048, lon: 55.2708, tz: 4.0 },
  { city: "Abu Dhabi, UAE", lat: 24.4539, lon: 54.3773, tz: 4.0 },
  { city: "Singapore", lat: 1.3521, lon: 103.8198, tz: 8.0 },
  { city: "Kuala Lumpur, Malaysia", lat: 3.1390, lon: 101.6869, tz: 8.0 },
  { city: "Bangkok, Thailand", lat: 13.7563, lon: 100.5018, tz: 7.0 },
  { city: "Tokyo, Japan", lat: 35.6762, lon: 139.6503, tz: 9.0 },
  { city: "Sydney, Australia", lat: -33.8688, lon: 151.2093, tz: 10.0 },
  { city: "Melbourne, Australia", lat: -37.8136, lon: 144.9631, tz: 10.0 },
  { city: "Johannesburg, South Africa", lat: -26.2041, lon: 28.0473, tz: 2.0 },
  { city: "Moscow, Russia", lat: 55.7558, lon: 37.6173, tz: 3.0 }
];

// ==========================================================================
// BHRIGU NANDI NADI (BNN): TRINE PLANETARY COMBINATIONS (1-5-9 CONJUNCTIONS)
// ==========================================================================
const BNN_TRINES_KNOWLEDGE = [
  {
    planets: ["Saturn", "Mercury"],
    title: "The Ultimate Commerce & Business Alignment",
    summary: "Saturn (Karma) + Mercury (Trade/Buddhi). Classical Nadi signature code for high commercial intelligence, trading, consultancy, and independent business.",
    manifestation: "Native excels in calculating margins, client relations, marketing, and accounts. Structured desk jobs feel confining after age 30; strongly favors self-owned enterprise.",
    remedy: "Feed birds daily with green moong; never renege on written business contracts."
  },
  {
    planets: ["Saturn", "Mars"],
    title: "Technical Friction & Mechanical Mastery",
    summary: "Saturn (Work) + Mars (Pitta/Force). Gives engineering, construction, surgical ability, or friction with superiors in corporate ladders.",
    manifestation: "Native struggles under rigid bureaucratic bosses; thrives when leading independent manufacturing, coding, property development, or crisis resolution.",
    remedy: "Perform physical gym/yoga sweat early morning; avoid verbal clashes on Tuesdays and Saturdays."
  },
  {
    planets: ["Saturn", "Rahu"],
    title: "High-Tech, AI, Foreign & Unorthodox Enterprise",
    summary: "Saturn (Structure) + Rahu (Illusion/Disruption). Key Nadi configuration for modern tech, AI, aviation, foreign enterprise, and shadow economy.",
    manifestation: "Massive sudden leaps in career followed by systemic stress. Great success in multi-national corporations or scaling digital software.",
    remedy: "Serve cleaning staff and sweepers; clean old electronic clutter from the southern corner of home."
  },
  {
    planets: ["Saturn", "Jupiter"],
    title: "Dharma-Karmadhipati: The Respected Consultant",
    summary: "Saturn (Duty) + Jupiter (Wisdom/Guru). Gives advisor status, mentorship, high ethical standards, and judicial authority.",
    manifestation: "Native cannot do unethical business; public trust is their primary currency. Flourishes as chartered accountant, judge, physician, or institutional founder.",
    remedy: "Respect teachers and elderly gurus; sponsor educational fees for underprivileged children."
  },
  {
    planets: ["Saturn", "Venus"],
    title: "Wealth Manifestor & Aesthetic Enterprise",
    summary: "Saturn (Discipline) + Venus (Lakshmi/Art). Steady accumulation of assets, luxury goods, banking, hospitality, or real estate.",
    manifestation: "Career blooms steadily. Spouse plays an instrumental role in multiplying savings and establishing social prestige.",
    remedy: "Keep the bedroom clean and fragrant; donate ghee or white grains on Fridays."
  },
  {
    planets: ["Saturn", "Sun"],
    title: "Administrative Heavyweight vs Paternal Friction",
    summary: "Saturn (Labor) + Sun (Ego/King). Classical tension between father and son or individual and governmental authorities.",
    manifestation: "Difficulties with immediate superiors in young age; however, after age 32, native earns formidable administrative or civil service standing.",
    remedy: "Offer water to the rising Sun daily in copper vessel; seek paternal blessings despite differing opinions."
  },
  {
    planets: ["Saturn", "Ketu"],
    title: "The Mukti Karaka: Occult, Research & Service",
    summary: "Saturn (Action) + Ketu (Flag/Renunciation). Classical Nadi alignment with astrologers, researchers, healers, and spiritual workers.",
    manifestation: "Periodical apathy toward routine commercial jobs; remarkable psychic diagnostic talent and ability to solve unsolvable problems.",
    remedy: "Feed street dogs; visit Lord Ganesha temples on Chaturthi; practice silent daily meditation."
  },
  {
    planets: ["Venus", "Ketu"],
    title: "The Ascetic Heart: Romantic Transcendence",
    summary: "Venus (Love) + Ketu (Detachment). Traditional Nadi marriage code: breaks in initial love affairs, spiritual partner, unconditional love.",
    manifestation: "Worldly romance undergoes tests of ego surrender. The partner is often spiritual, deeply philosophical, or involved in healing/research.",
    remedy: "Donate to blind girls or widows; practice unconditional acceptance of spouse without micro-criticism."
  },
  {
    planets: ["Venus", "Rahu"],
    title: "Unconventional Union & Aesthetic Glamour",
    summary: "Venus (Beauty) + Rahu (Boundaries dissolved). Intercultural or foreign marriage, artistic cinema, modeling, and lavish lifestyle.",
    manifestation: "Intense romantic cravings; risk of unrealistic romantic projections. Highly gifted in visual design, media, and digital branding.",
    remedy: "Maintain absolute transparency in finances with spouse; offer white flowers to Goddess Lakshmi."
  },
  {
    planets: ["Venus", "Mars"],
    title: "Passionate Fire & Marital Velocity",
    summary: "Venus (Water/Shukra) + Mars (Fire/Kuja). High physical magnetism, dynamic romance, and occasional volcanic arguments.",
    manifestation: "Attraction is instantaneous. Requires conscious patience and cool communication to prevent domestic property or territorial disputes.",
    remedy: "Cultivate shared athletic or creative hobbies as a couple; avoid impulsive financial speculation."
  },
  {
    planets: ["Jupiter", "Rahu"],
    title: "Guru Chandal: Radical Philosophies & Global Reach",
    summary: "Jupiter (Dharma) + Rahu (Outsider). Decoded as non-traditional wisdom, global teaching, and breaking orthodox dogma.",
    manifestation: "Native rejects ritualistic dogma; learns foreign languages or alternative occult systems. Generates massive digital audience.",
    remedy: "Perform Shiva Abhishekam on Pradosham; remain truthful in spiritual teachings."
  },
  {
    planets: ["Jupiter", "Ketu"],
    title: "Ganesha Yoga: Ultimate Intuition & Vedic Astrology",
    summary: "Jupiter (Wisdom) + Ketu (Flag of Moksha). The gold standard for deep predictive astrology, occult science, and spiritual enlightenment.",
    manifestation: "Spontaneous clairvoyance; dreams come true; native grasps ancient shastras without formal training.",
    remedy: "Respect wandering sadhus; distribute spiritual or astrological texts for free."
  },
  {
    planets: ["Mercury", "Rahu"],
    title: "The Coder, Hacker & Marketing Genius",
    summary: "Mercury (Logic) + Rahu (Vortex). Exceptional digital intelligence, algorithmic programming, viral copywriting, and quick arbitrage.",
    manifestation: "Native thinks ahead of their era in technology, trading algorithms, and media distribution. Risk of nervous restlessness.",
    remedy: "Drink water stored in earthen pots; avoid gambling and speculative intraday trading."
  },
  {
    planets: ["Sun", "Mercury"],
    title: "Budhaditya: Regal Intellect & Advisory Eminence",
    summary: "Sun (Soul/Authority) + Mercury (Buddhi). Eloquent speech, mathematical brilliance, writing talent, and royal patronage.",
    manifestation: "Consultant to high-level leaders, successful author, or high-ranking government executive.",
    remedy: "Chant Gayatri Mantra daily; support students with notebooks and pens."
  }
];

// ==========================================================================
// BHRIGU NANDI NADI: KARMIC DEBTS (RINAS) & PRACTICAL REMEDIES
// ==========================================================================
const NADI_RINAS = [
  {
    id: "PITRU_RINA",
    name: "Pitru Rina (Father / Ancestral Debt)",
    triggerCondition: "Sun or 9th Lord conjoined/aspected by Rahu, Saturn, or Ketu, or 9th house heavily afflicted.",
    insight: "Past-life neglect or conflict with paternal figures. In this life, native faces obstacles in inheritance, government disputes, or identity crises.",
    symptoms: "Unexplainable hurdles in career promotion, frequent head tension, sudden tax audits or legal penalties.",
    practicalRemedy: "Pour fresh water with red flowers to the rising Sun; touch father's feet on Sundays; plant Banyan or Peepal trees; never disrespect elderly mentors."
  },
  {
    id: "MATRU_RINA",
    name: "Matru Rina (Mother / Emotional Debt)",
    triggerCondition: "Moon or 4th Lord afflicted by Rahu, Mars, or Ketu; Moon debilitated or in 6th/8th.",
    insight: "Past-life emotional turbulence caused to maternal figures. Native struggles with mental anxiety, water retention, and residential insecurity.",
    symptoms: "Lack of domestic mental peace, sudden property disputes, chronic insomnia or digestive fragility.",
    practicalRemedy: "Drink water from a silver cup; serve milk to mother with reverence; donate rice, sugar, and milk to orphanages on Mondays; keep bathrooms impeccably dry."
  },
  {
    id: "STRI_RINA",
    name: "Stri Rina (Spousal / Female Ancestral Debt)",
    triggerCondition: "Venus afflicted by Mars, Rahu, or Saturn in 6th, 7th, or 8th house; Venus combust or in Virgo.",
    insight: "Past-life mistreatment or unfair financial contracts with female partners. Leads to misunderstandings in conjugal bond or financial delays.",
    symptoms: "Disputes over domestic spending, sudden vehicle repairs, reproductive or hormonal imbalances.",
    practicalRemedy: "Gift clothes or cosmetics to wife/mother on Fridays without transactional expectations; feed white cows; sponsor weddings of destitute girls."
  },
  {
    id: "GURU_RINA",
    name: "Guru Rina (Teacher / Temple Debt)",
    triggerCondition: "Jupiter afflicted by Rahu (Guru Chandal) or placed in 6th/8th/12th under malefic aspect.",
    insight: "Past-life misuse of spiritual knowledge or disrespect shown to an enlightened guru. Native struggles to find genuine teachers or suffers financial blockage.",
    symptoms: "False accusations from mentors, liver or digestive sensitivity, loss of wealth through blind faith.",
    practicalRemedy: "Offer yellow grams and turmeric at Vishnu temples; donate Vedic literature; never speak ill of spiritual teachers; maintain high moral ethics in consulting."
  },
  {
    id: "SARPA_RINA",
    name: "Sarpa Rina / Rahu Karmic Loop",
    triggerCondition: "Rahu in Lagna, 5th, or 9th house, or Kalasarpa/Kalamrita axis forming.",
    insight: "Harming innocent creatures or breaking sacred ancestral oaths. Leads to acute sudden delays in child conception or sudden career zigzags.",
    symptoms: "Recurrent dreams of snakes or murky waters, sudden inexplicable fears, radical rises followed by precipitous falls.",
    practicalRemedy: "Feed street dogs; do not consume non-vegetarian food on Saturdays/Sankranti; chant Maha Mrityunjaya Mantra; pour raw milk on Shiva Lingam."
  }
];

// ==========================================================================
// 30 CODIFIED BHRIGU SARAL PADDHATI (BSP) RULES
// ==========================================================================
const BSP_RULES = [
  {
    id: "BSP-1",
    ruleNumber: 1,
    name: "Jupiter's 10th Aspect - The Karmic Duty Ray",
    planet: "Jupiter",
    targetOffset: 10,
    triggerAges: [16, 32, 40],
    category: "Aspect Activation",
    sanskrit: "दशमे गुरु दृष्टिः कर्मसिद्धिः प्रजायते ॥",
    summary: "Jupiter acts on the 10th house from itself, bringing divine duty, expansion of public status, and ethical restructuring.",
    deepExplanation: "Even though traditional Parashari gives Jupiter aspects on 5th, 7th, and 9th houses, Sage Bhrigu established that Jupiter casts its secret executive beam onto the 10th house from its placement. Nadi canons emphasize this as the focal house of professional dharma.",
    effects: "Creates sudden career expansion, ethical awakening, or professional elevation. In challenging signs, tests one's relationship with teachers, bosses, or public duty.",
    remedies: "Offer yellow flowers to Vishnu, respect elderly teachers, donate turmeric or yellow grams on Thursdays."
  },
  {
    id: "BSP-2",
    ruleNumber: 2,
    name: "Saturn's 3rd Aspect - Physical Sweat & Relentless Labor",
    planet: "Saturn",
    targetOffset: 3,
    triggerAges: [36, 42],
    category: "Aspect Activation",
    sanskrit: "शनिस्तृतीये यत्नं श्रमेण फलदायकः ॥",
    summary: "Saturn forces intense perseverance, repeated physical effort, and unglamorous sweat in the 3rd house from itself.",
    deepExplanation: "Saturn looks at the 3rd house from itself and commands hard labor. In that house, a native cannot obtain shortcuts. Classical Bhrigu principles dictate that whichever house is 3rd from Saturn requires relentless physical grit before delivering mastery.",
    effects: "Severe delays, initial frustration, and exhausting duties in the house 3rd from Saturn, followed by indestructible longevity and mastery after age 36.",
    remedies: "Serve laborers or underprivileged individuals on Saturdays, feed black sesame seeds to ants, chant the Shani Gayatri."
  },
  {
    id: "BSP-3",
    ruleNumber: 3,
    name: "Rahu's 9th Aspect & 9-Year Destiny Wheel",
    planet: "Rahu",
    targetOffset: 9,
    triggerAges: [18, 27, 36, 45, 54],
    category: "Aspect Activation",
    sanskrit: "राहुर्नवमे भ्रमं भाग्यविप्लवं करोति ॥",
    summary: "Rahu creates illusions, radical unorthodox fortunes, foreign encounters, or sudden reversals in the 9th house from itself.",
    deepExplanation: "Rahu casts its shadow beam into the 9th house from its location. Because the 9th house relates to destiny, belief systems, and fortune, Rahu here demolishes dogma, pulls the native toward foreign lands or fringe systems, and sparks radical breakthroughs.",
    effects: "Sudden rises, unearned fame, obsession with foreign culture, or sharp testing of one's father/teachers.",
    remedies: "Feed blue or street dogs, avoid alcohol and gambling, chant Durga Saptashati or Rahu Stotram."
  },
  {
    id: "BSP-4",
    ruleNumber: 4,
    name: "Mars's 6th Aspect - War, Surgery & Breakthrough Action",
    planet: "Mars",
    targetOffset: 6,
    triggerAges: [28, 34],
    category: "Aspect Activation",
    sanskrit: "षष्ठे भौमः शत्रुनाशं शस्त्रभयं विदधाति ॥",
    summary: "Mars attacks obstacles, crushes rivals, or brings surgical/inflammatory events in the 6th house from itself.",
    deepExplanation: "Mars looks at the 6th house from itself and wages warfare. It either pulverizes the native's enemies or, if afflicted, causes disputes, debt escalation, or surgical interventions in the bodily area governed by that house.",
    effects: "Decisive triumph over court cases and competitors; heightened risk of cuts, burns, or acute disputes in significations of the target house.",
    remedies: "Donate blood regularly, donate red lentils (masoor dal) on Tuesdays, recite the Kartikeya or Hanuman Chalisa."
  },
  {
    id: "BSP-5",
    ruleNumber: 5,
    name: "Jupiter's 2nd House Grace & Treasury Protection",
    planet: "Jupiter",
    targetOffset: 2,
    triggerAges: [16, 32],
    category: "Aspect Activation",
    sanskrit: "द्वितीये गुरुणा रक्षा कुलधनस्य वर्धनम् ॥",
    summary: "Jupiter acts as a golden shield over the 2nd house from itself, nourishing resources, speech, and moral lineage.",
    deepExplanation: "According to Bhrigu Saral Paddhati, Jupiter's immediate forward house (2nd from Jupiter) is infused with divine grace. Nadi doctrine highlights that this house acts as a protective sustenance bank for the native.",
    effects: "Protects native from financial bankruptcy, confers sweet or truthful speech, and blesses familial harmony.",
    remedies: "Wear saffron tilak on the forehead, avoid falsehood in commercial dealings, chant Brihaspati Kavach."
  },
  {
    id: "BSP-6",
    ruleNumber: 6,
    name: "Ketu's 12th House Dissolution & Liberation Void",
    planet: "Ketu",
    targetOffset: 12,
    triggerAges: [48, 54],
    category: "Aspect Activation",
    sanskrit: "द्वादशे केतुना मुक्तिः सर्वत्यागः प्रकीर्तितः ॥",
    summary: "Ketu dissolves material attachments, creates unexplainable losses, and prompts spiritual liberation in the 12th house from itself.",
    deepExplanation: "The house falling 12th from Ketu becomes an empty vessel. The native experiences feelings of apathy, exhaustion, or voluntary sacrifice toward that house's significations, catalyzing deep kundalini or meditative awakening.",
    effects: "Material letting go, sudden exits from jobs/relationships, or transcendent mystical experiences.",
    remedies: "Donate blankets to destitute ascetics, visit Ganesh temples on Chaturthi, meditate in solitude."
  },
  {
    id: "BSP-7",
    ruleNumber: 7,
    name: "Sun's 6th House Regal Dominance & Enemy Vanquishing",
    planet: "Sun",
    targetOffset: 6,
    triggerAges: [21, 22],
    category: "Aspect Activation",
    sanskrit: "षष्ठे सूर्यः प्रतापं च रिपुदण्डं प्रयच्छति ॥",
    summary: "Sun annihilates rivals, cures stubborn ailments, and bestows royal or administrative favor in the 6th house from itself.",
    deepExplanation: "The solar radiance falling 6 houses ahead burns up hidden pathogens, litigation, and envious peers. The native gains authority through standing firm in high-stakes competition.",
    effects: "Victory in examinations, legal disputes, or governmental promotions; strong immune resurgence.",
    remedies: "Offer water (Arghya) to the rising Sun daily in a copper vessel with red sandalwood, chant Aditya Hridaya Stotram."
  },
  {
    id: "BSP-8",
    ruleNumber: 8,
    name: "Sun's 12th House Sacrificial Fire & Expenditure",
    planet: "Sun",
    targetOffset: 12,
    triggerAges: [21, 22],
    category: "Aspect Activation",
    sanskrit: "द्वादशे भानुना हानिस्त्यागश्चैव पितुर्व्यथा ॥",
    summary: "Sun dissolves ego, demands heavy expenditures, or creates tension with paternal figures in the 12th house from itself.",
    deepExplanation: "The house 12th from the Sun represents where the native's individual ego must be relinquished. It often involves parting with finances, taxes, or resolving unresolved karmic debts with the father.",
    effects: "High government penalties or taxes, sense of isolation, or spending on institutional charities.",
    remedies: "Respect and serve one's father, donate whole wheat to blind people, avoid self-righteous pride."
  },
  {
    id: "BSP-9",
    ruleNumber: 9,
    name: "Venus's 6th House Karmic Debt & Unconditional Service",
    planet: "Venus",
    targetOffset: 6,
    triggerAges: [25, 27],
    category: "Aspect Activation",
    sanskrit: "षष्ठे शुक्रः ऋणं प्रेम्णः सेवाकर्मणि योजयेत् ॥",
    summary: "Venus activates romantic trials, health compromises in reproductive/kidney areas, and devotion through service in the 6th house from itself.",
    deepExplanation: "In BSP and Nadi teachings, Venus carries a karmic ledger into the 6th house from its placement. The native must pay off romantic or financial debts and learn to love without contractual expectations.",
    effects: "Relationship turbulence, kidney/sugar monitoring needed, yet tremendous talent in dispute mediation or hospitality.",
    remedies: "Donate white sweets or ghee to poor women, feed cows green grass on Fridays, chant Shukra Beej Mantra."
  },
  {
    id: "BSP-10",
    ruleNumber: 10,
    name: "Mercury's 4th House Commercial & Intellectual Matrix",
    planet: "Mercury",
    targetOffset: 4,
    triggerAges: [32, 34],
    category: "Aspect Activation",
    sanskrit: "चतुर्थे बुधसंयोगे विद्या वाणिज्यसम्पदः ॥",
    summary: "Mercury triggers intense commercial activity, learning documentation, real estate paperwork, and intellectual clarity in the 4th house from itself.",
    deepExplanation: "The 4th house from Mercury is where intellect crystallizes into real-world transactions: deeds, software codes, vehicles, book publications, and home businesses.",
    effects: "Rapid acquisition of technical skills, purchasing vehicles or properties through commercial intelligence.",
    remedies: "Donate green moong dal or books to underprivileged students, chant Vishnu Sahasranama on Wednesdays."
  },
  {
    id: "BSP-11",
    ruleNumber: 11,
    name: "Mercury's 10th House Professional Dual Mastery",
    planet: "Mercury",
    targetOffset: 10,
    triggerAges: [32, 34],
    category: "Aspect Activation",
    sanskrit: "दशमे सौम्यदृष्ट्या तु व्यापारो बहुधोन्नतिः ॥",
    summary: "Mercury introduces dual professions, communication dominance, and advisory roles in the 10th house from itself.",
    deepExplanation: "Mercury acts forcefully upon the 10th house from itself, inspiring multi-tasking, consulting, media expansion, and analytical commerce.",
    effects: "Holding multiple business interests, career reinvention through digital platforms or publishing.",
    remedies: "Keep a potted Tulsi plant at home, speak truth with measured words, support young girls."
  },
  {
    id: "BSP-12",
    ruleNumber: 12,
    name: "Mars's 4th House Territorial Energy & Domestic Remodeling",
    planet: "Mars",
    targetOffset: 4,
    triggerAges: [28, 34],
    category: "Aspect Activation",
    sanskrit: "चतुर्थे कुजयोगेन भूमिप्राप्तिर्गृहक्षतिः ॥",
    summary: "Mars impacts land, dynamic property construction, domestic renovation, or heated friction in the 4th house from itself.",
    deepExplanation: "Mars casts heavy engineering energy onto the 4th house from itself. It can ignite property acquisitions or spark domestic debates over territorial boundaries.",
    effects: "Real estate investment, kitchen/property reconstruction, potential clashes with family members if unchanneled.",
    remedies: "Plant a Neem tree, keep good relations with younger siblings, recite Mangal Kavach."
  },
  {
    id: "BSP-13",
    ruleNumber: 13,
    name: "Saturn's 10th House Final Destiny & Career Crystallization",
    planet: "Saturn",
    targetOffset: 10,
    triggerAges: [36, 42],
    category: "Aspect Activation",
    sanskrit: "दशमे मन्दयोगेन स्थिरा कीर्तिः प्रजायते ॥",
    summary: "Saturn demands ironclad accountability and builds an unbreakable institutional career in the 10th house from itself.",
    deepExplanation: "The 10th house from Saturn is the crown of the native's karmic mountain. Saturn grants unshakeable status here, but only after strict trials, public scrutiny, and absolute integrity.",
    effects: "High administrative or governmental standing, heavy burdens of leadership, late-blooming fame.",
    remedies: "Light an oil lamp with mustard oil under a Peepal tree on Saturdays, practice absolute honesty in professional promises."
  },
  {
    id: "BSP-14",
    ruleNumber: 14,
    name: "Venus's 12th House Sensual & Mystical Surrender",
    planet: "Venus",
    targetOffset: 12,
    triggerAges: [25, 27],
    category: "Aspect Activation",
    sanskrit: "द्वादशे भृगुपुत्रेण शय्याभोगो व्ययस्तथा ॥",
    summary: "Venus releases expenditures on luxury, foreign sanctuary, bedroom comforts, and aesthetic charity in the 12th house from itself.",
    deepExplanation: "Venus is exalted in the natural 12th sign (Pisces); thus, 12th from Venus is where the soul surrenders to divine ecstasy, high art, international vacations, or unconditional charity.",
    effects: "High spending on comfort, overseas travels, romantic escapades, or lavish philanthropic spending.",
    remedies: "Donate fragrant white flowers to Lakshmi, avoid vanity, offer silver items to spiritual causes."
  },
  {
    id: "BSP-15",
    ruleNumber: 15,
    name: "Jupiter's 5th & 9th Trinal Grace (Purva Punya)",
    planet: "Jupiter",
    targetOffset: 5,
    triggerAges: [16, 32, 40],
    category: "Aspect Activation",
    sanskrit: "त्रिकोणे गुरुदृष्ट्या तु पूर्वपुण्यप्रकाशकम् ॥",
    summary: "Jupiter acts on its 5th and 9th trines, unlocking past-life fortune, virtuous progeny, and spiritual mentors.",
    deepExplanation: "Sage Bhrigu and classical Nadi canons confirm that the trines from Jupiter act as conduits of celestial protection. When crisis hits, divine intervention arrives via the significations of these houses.",
    effects: "Protection of children, brilliant intuitive discoveries, support from noble teachers and benevolent patrons.",
    remedies: "Sponsor educational supplies for orphans, honor spiritual lineage, chant Om Namo Bhagavate Vasudevaya."
  },
  {
    id: "BSP-16",
    ruleNumber: 16,
    name: "Rahu as Dispositor Agent & Amplification Vortex",
    planet: "Rahu",
    targetOffset: 1,
    triggerAges: [18, 27, 42],
    category: "Special Principle",
    sanskrit: "यद्भावगो भवेद्राहुस्तदीशे शक्तिवर्धनम् ॥",
    summary: "Rahu supercharges and takes over the agenda of its sign dispositor, forcing obsessive focus on that dispositor's houses.",
    deepExplanation: "In BSP, Rahu does not act alone; it acts as an unrestrained amplifier for its sign lord. Wherever Rahu's dispositor sits in the chart, extreme ambition and sudden destiny twists unfold.",
    effects: "Relentless hunger for success in the house ruled by Rahu's dispositor; boundary-breaking achievements.",
    remedies: "Perform Shiva Abhishekam on Pradosham days, maintain high moral discipline in financial partnerships."
  },
  {
    id: "BSP-17",
    ruleNumber: 17,
    name: "Ketu's 6th House Invisible Immunity & Subconscious Battles",
    planet: "Ketu",
    targetOffset: 6,
    triggerAges: [48, 54],
    category: "Aspect Activation",
    sanskrit: "षष्ठे केतुर्गुप्तरोगं शत्रुनाशं च यच्छति ॥",
    summary: "Ketu eliminates visible enemies silently, while cautioning against undetected infections or gut imbalances in the 6th house from itself.",
    deepExplanation: "Ketu's gaze into the 6th house from itself dissolves rivals through supernatural or psychological circumstances, but warns against misdiagnosed ailments.",
    effects: "Opponents forfeit unexpectedly; requirement to maintain clean gut health and mindful stress relief.",
    remedies: "Feed stray dogs, consume warm Ayurvedic digestive herbs (Triphala), pray to Lord Ganesha."
  },
  {
    id: "BSP-18",
    ruleNumber: 18,
    name: "Retrograde Planet Dual Projection Rule",
    planet: "Multi",
    targetOffset: 12,
    triggerAges: [28, 36, 42],
    category: "Special Principle",
    sanskrit: "वक्रा ग्रहाः पूर्वभावात् स्वफलं संप्रयोजयेत् ॥",
    summary: "Any retrograde planet casts its BSP aspects from BOTH its current house and the preceding house (12th from itself).",
    deepExplanation: "A cornerstone secret of Bhrigu Saral Paddhati: When a planet is Vakri (retrograde), its gravitational and optical pull retro-projects into the previous house. Therefore, its BSP aspects fire from two separate centers!",
    effects: "Doubles the karmic footprint of the retrograde planet; unexpected returns of past associates or delayed projects.",
    remedies: "Introspect before taking major decisions, re-evaluate commitments, practice steady pranayama."
  },
  {
    id: "BSP-19",
    ruleNumber: 19,
    name: "Jupiter's Age 16, 32, and 40 Destiny Awakening",
    planet: "Jupiter",
    targetOffset: 10,
    triggerAges: [16, 32, 40],
    category: "Age Trigger",
    sanskrit: "षोडशे द्वात्रिंशे वर्षे गुरुणा भाग्यवर्धनम् ॥",
    summary: "In the 16th, 32nd, and 40th years of life, Jupiter triggers major leaps in career, academic honor, or birth of children.",
    deepExplanation: "Bhrigu assigns these specific chronological years to Jupiter. During these years, the house containing Jupiter and the house 10th from it become hot zones of destiny.",
    effects: "Age 16: Awakening of higher ambition; Age 32: Major professional or financial leap; Age 40: Spiritual maturity and status.",
    remedies: "Conduct a Guru Puja, plant yellow flowering trees, read the Bhagavad Gita."
  },
  {
    id: "BSP-20",
    ruleNumber: 20,
    name: "Saturn's Age 36 and 42 Golden Harvest or Judicial Reckoning",
    planet: "Saturn",
    targetOffset: 3,
    triggerAges: [36, 42],
    category: "Age Trigger",
    sanskrit: "षट्त्रिंशे द्विचत्वारिंशे शनेर्दायः प्रजायते ॥",
    summary: "At ages 36 and 42, Saturn delivers its ultimate karmic verdict: enduring wealth if ethical, or sharp corrections if reckless.",
    deepExplanation: "Saturn reaches full karmic maturity at age 36, and completes its second judicial audit at age 42. Houses 3rd and 10th from Saturn experience massive permanence.",
    effects: "Consolidation of lifelong status, massive career security, acquisition of permanent real estate, elimination of false pretenses.",
    remedies: "Sponsor meals for blind or disabled persons, light sesame oil lamp every Saturday sunset."
  },
  {
    id: "BSP-21",
    ruleNumber: 21,
    name: "Rahu's Age 18, 27, 42, 48 Sudden Elevation Matrix",
    planet: "Rahu",
    targetOffset: 9,
    triggerAges: [18, 27, 42, 48],
    category: "Age Trigger",
    sanskrit: "सप्तविंशे च वर्षेऽपि राहुर्विस्मयकारकम् ॥",
    summary: "At ages 18, 27, 42, and 48, Rahu produces radical changes of residence, fame, technology breakthroughs, or foreign ventures.",
    deepExplanation: "These milestone years correspond to Rahu's returns and half-returns. The native is thrust onto a totally different life trajectory, often leaving traditional environments.",
    effects: "Age 18: Leaving home / collegiate independence; Age 27: Major career ascent or unconventional wedding; Age 42/48: Radical reinvention of public role.",
    remedies: "Donate coconuts to flowing water, practice grounding meditation, maintain transparency in taxes."
  },
  {
    id: "BSP-22",
    ruleNumber: 22,
    name: "Ketu's Age 48 and 54 Spiritual Zenith",
    planet: "Ketu",
    targetOffset: 12,
    triggerAges: [48, 54],
    category: "Age Trigger",
    sanskrit: "अष्टचत्वारिंशे वर्षे केतुर्मोक्षप्रदायकः ॥",
    summary: "Ages 48 and 54 bring Ketu's call to simplify, detach from trivial worldly battles, and attain spiritual wisdom.",
    deepExplanation: "Ketu culminates its internal cycle at 48 and 54. Careers pivot toward mentorship, research, metaphysics, philanthropy, or retirement from stressful rat races.",
    effects: "Heightened clairvoyance, release of long-standing ego conflicts, deep pilgrimage travels.",
    remedies: "Feed birds daily, practice silent contemplation (Mouna), donate spiritual literature."
  },
  {
    id: "BSP-23",
    ruleNumber: 23,
    name: "Mars's Age 28 and 34 Courage & Conquest",
    planet: "Mars",
    targetOffset: 6,
    triggerAges: [28, 34],
    category: "Age Trigger",
    sanskrit: "अष्टाविंशे चतुर्थत्रिंशे भौमेन विजयो भवेत् ॥",
    summary: "Mars surges in physical power, property deals, marital developments, or competitive victories at ages 28 and 34.",
    deepExplanation: "Mars matures at age 28. This is the classic Bhrigu year for purchasing lands, building businesses from scratch, or stepping into high physical courage.",
    effects: "Decisive triumphs over rivals, major property deeds executed, marriage or major partnership shifts.",
    remedies: "Recite Sundarkand on Tuesdays, stay physically active, maintain calm speech with partners."
  },
  {
    id: "BSP-24",
    ruleNumber: 24,
    name: "Venus's Age 25 and 27 Romance & Wealth Dawn",
    planet: "Venus",
    targetOffset: 6,
    triggerAges: [25, 27],
    category: "Age Trigger",
    sanskrit: "पञ्चविंशे वर्षे शुक्रेण भाग्यविभवोदयः ॥",
    summary: "Venus unfurls its golden carpet at ages 25 and 27, favoring marriage, aesthetic brilliance, vehicle acquisition, and luxuries.",
    deepExplanation: "At age 25, Venus begins its primary activation, peaking at 27. The house 6th and 12th from Venus show the tests and rewards of personal happiness.",
    effects: "Marriage or soulmate connections, creative artistic breakthroughs, buying luxury conveyances.",
    remedies: "Support young women with marriage dowries or education, wear clean pastel clothing, chant Shri Suktam."
  },
  {
    id: "BSP-25",
    ruleNumber: 25,
    name: "Mercury's Age 32 and 34 Commercial Expansion",
    planet: "Mercury",
    targetOffset: 4,
    triggerAges: [32, 34],
    category: "Age Trigger",
    sanskrit: "द्वात्रिंशे वर्षे सौम्येन वाणिज्ये कीर्तिवर्धनम् ॥",
    summary: "Mercury triggers sharp intellectual mastery, profitable trading, publication, or software/media success at ages 32 and 34.",
    deepExplanation: "Mercury matures at age 32. Natives with prominent Mercury establish independent enterprises, publish landmark writings, or monetize communication channels.",
    effects: "Dramatic increase in trade profitability, intellectual acclaim, expansion of commercial networks.",
    remedies: "Water green plants on Wednesdays, sponsor stationary for school children, practice truthfulness."
  },
  {
    id: "BSP-26",
    ruleNumber: 26,
    name: "Sun's Age 21 and 22 Authority & Independence",
    planet: "Sun",
    targetOffset: 6,
    triggerAges: [21, 22],
    category: "Age Trigger",
    sanskrit: "एकविंशे द्वाविंशे वर्षे सूर्यः तेजः प्रकाशयेत् ॥",
    summary: "Sun ignites personal sovereignty, separation from paternal dependence, or entry into administrative roles at ages 21 and 22.",
    deepExplanation: "The Sun blooms at age 21-22. The native establishes their independent career identity and steps onto the public stage.",
    effects: "Graduation, civil service entry, first major job offer, or public recognition.",
    remedies: "Rise before sunrise, perform Surya Namaskar, seek daily blessings from one's father."
  },
  {
    id: "BSP-27",
    ruleNumber: 27,
    name: "Moon's Age 24 and 25 Emotional Maturity & Residence Shift",
    planet: "Moon",
    targetOffset: 1,
    triggerAges: [24, 25],
    category: "Age Trigger",
    sanskrit: "चतुर्विंशे पञ्चविंशे वर्षे चन्द्रप्रभा शुभा ॥",
    summary: "Moon triggers emotional stabilization, deep romantic bonds, maternal events, or relocation to new waters/cities at ages 24 and 25.",
    deepExplanation: "The Moon matures at 24. Inner psychological tides stabilize, and natives often purchase residential homes or relocate near bodies of water.",
    effects: "Home relocation, maternal support, profound emotional commitments or parenthood.",
    remedies: "Drink water from silver vessels, respect and care for mother, chant Om Som Somaya Namah."
  },
  {
    id: "BSP-28",
    ruleNumber: 28,
    name: "Double BSP Convergence - Inevitable Destiny Manifestation",
    planet: "Multi",
    targetOffset: 0,
    triggerAges: [32, 36, 40, 42],
    category: "Convergence",
    sanskrit: "गुरुशनिदृष्टियोगे नियतं फलमुच्यते ॥",
    summary: "When Jupiter's 10th ray and Saturn's 3rd ray land concurrently on the exact same house, the event CANNOT be avoided.",
    deepExplanation: "One of the most sacred gems of BSP: Whenever both Guru (expansion) and Shani (contraction/karma) simultaneously target the same bhava through their BSP rays, a massive, unalterable event manifests in that house's significations.",
    effects: "Guaranteed public elevation, marriage, child birth, or major property milestone depending on the convergence bhava.",
    remedies: "Submit to dharma, perform Rudrabhishek, engage in selfless public service."
  },
  {
    id: "BSP-29",
    ruleNumber: 29,
    name: "The Bhrigu Bindu (Destiny Midpoint) Trigger",
    planet: "Multi",
    targetOffset: 0,
    triggerAges: [18, 27, 36, 42, 54],
    category: "Convergence",
    sanskrit: "भृगुबिन्दुप्रवेशे तु सर्वकर्मप्रवर्तनम् ॥",
    summary: "The Rahu-Moon midpoint is a hyper-sensitive karmic point. Any major planet transiting or aspecting it precipitates destiny.",
    deepExplanation: "Bhrigu Bindu (BB) = Rahu + (Moon - Rahu)/2. It represents the focal portal where past-life sankalpas materialize. Whenever transiting Jupiter, Saturn, or Rahu conjoins this exact degree, life-defining turning points occur.",
    effects: "Irrevocable destiny shifts, sudden marriage, global relocation, massive fame, or fatal illness if heavily afflicted.",
    remedies: "Meditate regularly upon Shiva and Shakti, offer water to thirsty travelers, chant Mahamrityunjaya Mantra."
  },
  {
    id: "BSP-30",
    ruleNumber: 30,
    name: "Blank Chart Karaka Activation Principle",
    planet: "Multi",
    targetOffset: 0,
    triggerAges: [16, 21, 28, 36],
    category: "Special Principle",
    sanskrit: "कारकस्याधिपत्यात्तु विना लग्नेन सिध्यति ॥",
    summary: "Even without relying on complex divisional charts, assessing natural Karakas with BSP rays produces laser predictions.",
    deepExplanation: "Sage Bhrigu and ancient masters teach that the natural signifier (Karaka) acts as its own independent Lagna. For career, examine 10th from Saturn with BSP rays; for marriage, examine 6th and 12th from Venus; for fortune, examine 10th from Jupiter.",
    effects: "Allows accurate predictive synthesis even when birth time is slightly uncertain.",
    remedies: "Honor the natural devata of whichever Karaka is being stimulated."
  }
];

// ==========================================================================
// PRESET CHARTS (CLASSIC TITANS + BHRIGU NANDI NADI TEACHING ARCHETYPES)
// ==========================================================================
const PRESET_CHARTS = {
  "steve-jobs": {
    name: "Steve Jobs",
    dob: "1955-02-24",
    tob: "19:15:00",
    pob: "San Francisco, USA",
    lat: 37.7749,
    lon: -122.4194,
    tz: -8.0,
    bio: "Apple Inc. Co-Founder, Design visionary. Virgo Lagna with exalted Jupiter in 11th, Saturn in 3rd.",
    lagna: { sign: 6, degree: 18.4 },
    planets: [
      { id: "Sun", sign: 11, degree: 11.8, retrograde: false },
      { id: "Moon", sign: 12, degree: 7.17, retrograde: false },
      { id: "Mars", sign: 1, degree: 28.5, retrograde: false },
      { id: "Mercury", sign: 11, degree: 13.2, retrograde: false },
      { id: "Jupiter", sign: 4, degree: 27.2, retrograde: false }, // Exalted in Cancer (House 11)
      { id: "Venus", sign: 10, degree: 14.5, retrograde: false },
      { id: "Saturn", sign: 8, degree: 28.2, retrograde: true },   // Scorpio (House 3)
      { id: "Rahu", sign: 9, degree: 6.5, retrograde: true },      // Sagittarius (House 4)
      { id: "Ketu", sign: 3, degree: 6.5, retrograde: true }       // Gemini (House 10)
    ]
  },
  "einstein": {
    name: "Albert Einstein",
    dob: "1879-03-14",
    tob: "11:30:00",
    pob: "Ulm, Germany",
    lat: 48.4011,
    lon: 9.9876,
    tz: 1.0,
    bio: "Father of General Relativity. Gemini Lagna with 4 planets in 10th house Pisces.",
    lagna: { sign: 3, degree: 19.5 },
    planets: [
      { id: "Sun", sign: 12, degree: 0.5, retrograde: false },
      { id: "Moon", sign: 8, degree: 21.8, retrograde: false },
      { id: "Mars", sign: 10, degree: 4.2, retrograde: false },   // Exalted in Capricorn (House 8)
      { id: "Mercury", sign: 12, degree: 9.8, retrograde: false },
      { id: "Jupiter", sign: 11, degree: 5.6, retrograde: false }, // Aquarius (House 9)
      { id: "Venus", sign: 12, degree: 24.1, retrograde: false },  // Exalted in Pisces (House 10)
      { id: "Saturn", sign: 12, degree: 11.2, retrograde: false },
      { id: "Rahu", sign: 11, degree: 8.4, retrograde: true },     // Aquarius (House 9)
      { id: "Ketu", sign: 5, degree: 8.4, retrograde: true }       // Leo (House 3)
    ]
  },
  "swami-vivekananda": {
    name: "Swami Vivekananda",
    dob: "1863-01-12",
    tob: "06:33:00",
    pob: "Kolkata, India",
    lat: 22.5726,
    lon: 88.3639,
    tz: 5.89, // LMT
    bio: "Spiritual giant who introduced Vedanta to the West. Sagittarius Lagna with Sun in 1st, Jupiter in 11th.",
    lagna: { sign: 9, degree: 27.5 },
    planets: [
      { id: "Sun", sign: 9, degree: 29.2, retrograde: false },
      { id: "Moon", sign: 6, degree: 17.5, retrograde: false },
      { id: "Mars", sign: 1, degree: 6.3, retrograde: false },
      { id: "Mercury", sign: 10, degree: 11.7, retrograde: false },
      { id: "Jupiter", sign: 7, degree: 4.0, retrograde: false },  // Libra (House 11)
      { id: "Venus", sign: 11, degree: 7.1, retrograde: false },
      { id: "Saturn", sign: 6, degree: 13.6, retrograde: false },  // Virgo (House 10)
      { id: "Rahu", sign: 8, degree: 22.2, retrograde: true },     // Scorpio (House 12)
      { id: "Ketu", sign: 2, degree: 22.2, retrograde: true }      // Taurus (House 6)
    ]
  },
  "indira-gandhi": {
    name: "Indira Gandhi",
    dob: "1917-11-19",
    tob: "23:11:00",
    pob: "Allahabad, India",
    lat: 25.4358,
    lon: 81.8463,
    tz: 5.5,
    bio: "Iron Lady Prime Minister of India. Cancer Lagna with Saturn in 1st, Jupiter in 11th.",
    lagna: { sign: 4, degree: 27.5 },
    planets: [
      { id: "Sun", sign: 8, degree: 4.1, retrograde: false },
      { id: "Moon", sign: 10, degree: 5.6, retrograde: false },
      { id: "Mars", sign: 5, degree: 16.4, retrograde: false },
      { id: "Mercury", sign: 8, degree: 13.2, retrograde: false },
      { id: "Jupiter", sign: 2, degree: 15.0, retrograde: true },  // Taurus (House 11)
      { id: "Venus", sign: 9, degree: 21.0, retrograde: false },
      { id: "Saturn", sign: 4, degree: 21.8, retrograde: true },   // Cancer (House 1)
      { id: "Rahu", sign: 9, degree: 10.5, retrograde: true },     // Sagittarius (House 6)
      { id: "Ketu", sign: 3, degree: 10.5, retrograde: true }      // Gemini (House 12)
    ]
  },
  "bill-gates": {
    name: "Bill Gates",
    dob: "1955-10-28",
    tob: "21:15:00",
    pob: "Seattle, USA",
    lat: 47.6062,
    lon: -122.3321,
    tz: -8.0,
    bio: "Microsoft Founder, Philanthropist. Gemini Lagna, Exalted Mercury in 4th, Jupiter in 3rd.",
    lagna: { sign: 3, degree: 15.2 },
    planets: [
      { id: "Sun", sign: 7, degree: 11.5, retrograde: false },
      { id: "Moon", sign: 12, degree: 15.2, retrograde: false },
      { id: "Mars", sign: 7, degree: 16.5, retrograde: false },
      { id: "Mercury", sign: 6, degree: 22.8, retrograde: false }, // Exalted Virgo (House 4)
      { id: "Jupiter", sign: 5, degree: 3.5, retrograde: false },  // Leo (House 3)
      { id: "Venus", sign: 8, degree: 26.5, retrograde: false },
      { id: "Saturn", sign: 8, degree: 28.1, retrograde: false },  // Scorpio (House 6)
      { id: "Rahu", sign: 9, degree: 26.0, retrograde: true },     // Sagittarius (House 7)
      { id: "Ketu", sign: 3, degree: 26.0, retrograde: true }      // Gemini (House 1)
    ]
  },
  "tech-businessman": {
    name: "Global Tech Entrepreneur",
    dob: "1984-09-12",
    tob: "08:45:00",
    pob: "Bengaluru, India",
    lat: 12.9716,
    lon: 77.5946,
    tz: 5.5,
    bio: "Classical Nadi Case: Saturn-Mercury trine, Rahu in 10th, strong 7th house vyapar yogas.",
    lagna: { sign: 7, degree: 12.0 }, // Libra Lagna
    planets: [
      { id: "Sun", sign: 6, degree: 14.0, retrograde: false },
      { id: "Moon", sign: 2, degree: 22.0, retrograde: false },
      { id: "Mars", sign: 11, degree: 8.5, retrograde: false },
      { id: "Mercury", sign: 7, degree: 18.0, retrograde: false }, // Mercury in 1st (Air)
      { id: "Jupiter", sign: 9, degree: 14.2, retrograde: false },
      { id: "Venus", sign: 8, degree: 2.0, retrograde: false },
      { id: "Saturn", sign: 11, degree: 20.0, retrograde: false }, // Saturn in 5th (Air, Trine to Mercury!)
      { id: "Rahu", sign: 4, degree: 11.0, retrograde: true },     // Rahu in 10th Cancer
      { id: "Ketu", sign: 10, degree: 11.0, retrograde: true }
    ]
  },
  "mystic-astrologer": {
    name: "Master Astrologer & Mystic",
    dob: "1978-11-20",
    tob: "05:15:00",
    pob: "Ujjain, India",
    lat: 23.1765,
    lon: 75.7885,
    tz: 5.5,
    bio: "Classical Nadi Case: Jupiter-Ketu trine, Venus-Ketu contact, Mercury in 8th, clairvoyant.",
    lagna: { sign: 8, degree: 15.0 }, // Scorpio Lagna
    planets: [
      { id: "Sun", sign: 12, degree: 21.0, retrograde: false },
      { id: "Moon", sign: 4, degree: 10.0, retrograde: false },
      { id: "Mars", sign: 8, degree: 16.0, retrograde: false },
      { id: "Mercury", sign: 3, degree: 5.0, retrograde: false },
      { id: "Jupiter", sign: 12, degree: 18.0, retrograde: false }, // Jupiter in Pisces (Water)
      { id: "Venus", sign: 4, degree: 24.0, retrograde: false },    // Venus in Cancer (Water)
      { id: "Saturn", sign: 10, degree: 9.0, retrograde: false },
      { id: "Rahu", sign: 2, degree: 14.0, retrograde: true },
      { id: "Ketu", sign: 8, degree: 14.0, retrograde: true }       // Ketu in Scorpio (Water, Trine to Jup!)
    ]
  },
  "classic-bhrigu": {
    name: "Aries Exalted Archetype",
    dob: "1990-04-15",
    tob: "06:00:00",
    pob: "New Delhi, India",
    lat: 28.6139,
    lon: 77.2090,
    tz: 5.5,
    bio: "Classical Aries Blueprint illustrating pure pristine placements and BSP ray interactions.",
    lagna: { sign: 1, degree: 15.0 },
    planets: [
      { id: "Sun", sign: 1, degree: 10.0, retrograde: false },     // Exalted in Aries (House 1)
      { id: "Moon", sign: 2, degree: 3.0, retrograde: false },     // Exalted in Taurus (House 2)
      { id: "Mars", sign: 10, degree: 28.0, retrograde: false },   // Exalted in Capricorn (House 10)
      { id: "Mercury", sign: 3, degree: 14.0, retrograde: false },
      { id: "Jupiter", sign: 4, degree: 5.0, retrograde: false },   // Exalted in Cancer (House 4)
      { id: "Venus", sign: 12, degree: 27.0, retrograde: false },  // Exalted in Pisces (House 12)
      { id: "Saturn", sign: 7, degree: 20.0, retrograde: false },  // Exalted in Libra (House 7)
      { id: "Rahu", sign: 2, degree: 15.0, retrograde: true },     // Exalted in Taurus (House 2)
      { id: "Ketu", sign: 8, degree: 15.0, retrograde: true }      // Exalted in Scorpio (House 8)
    ]
  }
};