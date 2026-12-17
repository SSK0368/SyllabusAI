import type {
  ObjectiveBitQuestion,
  ObjectiveConceptBreakdown,
  ObjectiveDifficulty,
  ObjectiveExplanationPackage,
  ObjectiveOptionDistractor,
  VideoLanguage,
} from '../types/syllabus';

interface LanguageFrame {
  overviewPrefix: (title: string, count: number, difficulty: ObjectiveDifficulty) => string;
  defLead: (topic: string) => string;
  takeawayLead: (topic: string) => string;
  correctReasonPrefix: string;
  distractorPrefix: string;
  summaryTakeaways: (topics: string[], difficulty: ObjectiveDifficulty) => string[];
  topicKnowledgeNote: (topic: string, hint: string) => string;
  wrongReasonSuffix: string;
}

const LANGUAGE_FRAMES: Record<VideoLanguage, LanguageFrame> = {
  English: {
    overviewPrefix: (title, count, difficulty) =>
      `Structured ${difficulty}-level Concept Guide & ${count} Objective Bits for "${title}". Master the core rules and definitions below before attempting the objective practice bits.`,
    defLead: (topic) => `${topic} — core foundational definition & mechanism:`,
    takeawayLead: (topic) => `High-yield exam rule for ${topic}:`,
    correctReasonPrefix: 'Step-by-Step Reason:',
    distractorPrefix: 'Distractor Trap:',
    summaryTakeaways: (topics, difficulty) => [
      `Review definitions and boundary conditions for ${topics.slice(0, 3).join(', ')} before answering ${difficulty}-level bits.`,
      'Watch closely for extreme qualifiers ("always", "never", "only") in distractor choices—they commonly signal false statements.',
      'Verify units, complexity bounds, or precondition order first whenever two options look similar.',
    ],
    topicKnowledgeNote: (_topic, hint) => hint,
    wrongReasonSuffix: 'This choice confuses a secondary or opposite condition with the governing rule.',
  },
  Telugu: {
    overviewPrefix: (title, count, difficulty) =>
      `"${title}" కోసం ${difficulty} స్థాయి కాన్సెప్ట్ వివరణ మరియు ${count} ఆబ్జెక్టివ్ బిట్స్ (MCQs). ముందుగా క్రింది ముఖ్యమైన సూత్రాలు మరియు నిర్వచనాలను చదివి, ఆ తర్వాత బిట్స్ ప్రాక్టీస్ చేయండి.`,
    defLead: (topic) => `${topic} — ముఖ్య నిర్వచనం & ప్రాథమిక సూత్రం:`,
    takeawayLead: (topic) => `${topic} పరీక్షా ముఖ్య అంశం:`,
    correctReasonPrefix: 'సరైన సమాధానం కావడానికి కారణం:',
    distractorPrefix: 'తప్పు ఆప్షన్ వివరణ:',
    summaryTakeaways: (topics, difficulty) => [
      `${difficulty} స్థాయి బిట్స్ చేసే ముందు ${topics.slice(0, 3).join(', ')} యొక్క నిర్వచనాలు మరియు నిబంధనలు (conditions) గుర్తుంచుకోండి.`,
      'ఆప్షన్లలో "always", "never", "only" వంటి పదాలు ఉన్నప్పుడు జాగ్రత్తగా పరిశీలించండి — అవి తరచుగా తప్పు దారి పట్టించే traps.',
      'రెండు ఆప్షన్లు ఒకేలా కనిపించినప్పుడు వాటి క్రమం (order) లేదా ఫార్ములా సరిపోల్చుకోండి.',
    ],
    topicKnowledgeNote: (topic, hint) =>
      `${topic} గురించి ముఖ్య వివరణ: ${hint}`,
    wrongReasonSuffix: 'ఈ ఆప్షన్ అసలు నియమానికి విరుద్ధంగా లేదా వేరే దశకు సంబంధించినదిగా ఉంది కాబట్టి తప్పు.',
  },
  Hindi: {
    overviewPrefix: (title, count, difficulty) =>
      `"${title}" के लिए ${difficulty} स्तर की स्पष्ट अवधारणा व्याख्या और ${count} ऑब्जेक्टिव बिट्स (MCQs)। अभ्यास शुरू करने से पहले नीचे दिए गए मुख्य नियम और परिभाषाएँ पढ़ें।`,
    defLead: (topic) => `${topic} — मुख्य परिभाषा और सिद्धांत:`,
    takeawayLead: (topic) => `${topic} परीक्षा के लिए मुख्य बिंदु:`,
    correctReasonPrefix: 'सही उत्तर का कारण:',
    distractorPrefix: 'गलत विकल्प की व्याख्या:',
    summaryTakeaways: (topics, difficulty) => [
      `${difficulty} स्तर के प्रश्न हल करने से पहले ${topics.slice(0, 3).join(', ')} की शर्तें और सूत्र दोहराएँ।`,
      'विकल्पों में "हमेशा (always)" या "केवल (only)" जैसे शब्दों से सावधान रहें — ये अक्सर भ्रमित करने वाले विकल्प होते हैं।',
      'समान दिखने वाले विकल्पों में क्रम (order) और सीमा शर्तों (boundary conditions) की जांच करें।',
    ],
    topicKnowledgeNote: (topic, hint) => `${topic} की मुख्य समझ: ${hint}`,
    wrongReasonSuffix: 'यह विकल्प मुख्य नियम या सही चरण से मेल नहीं खाता, इसलिए गलत है।',
  },
  Tamil: {
    overviewPrefix: (title, count, difficulty) =>
      `"${title}" தலைப்பிற்கான ${difficulty} நிலை கருத்து விளக்கம் மற்றும் ${count} ஆப்ஜெக்டிவ் வினாக்கள் (MCQs). பயிற்சிக்கு முன் கீழே உள்ள முக்கிய விதிகளைப் படிக்கவும்.`,
    defLead: (topic) => `${topic} — அடிப்படை வரையறை & விதி:`,
    takeawayLead: (topic) => `${topic} தேர்வு முக்கிய குறிப்பு:`,
    correctReasonPrefix: 'சரியான விடைக்கான காரணம்:',
    distractorPrefix: 'தவறான விருப்ப விளக்கம்:',
    summaryTakeaways: (topics, difficulty) => [
      `${difficulty} நிலை வினாக்களுக்கு முன் ${topics.slice(0, 3).join(', ')} விதிகளை நினைவுபடுத்தவும்.`,
      'விருப்பங்களில் "always", "never", "only" போன்ற சொற்கள் வரும்போது கவனமாகச் சரிபார்க்கவும்.',
      'இரண்டு விடைகள் ஒரே மாதிரி இருந்தால் வரிசை மற்றும் நிபந்தனைகளை ஒப்பிடவும்.',
    ],
    topicKnowledgeNote: (topic, hint) => `${topic} விளக்கம்: ${hint}`,
    wrongReasonSuffix: 'இந்த விருப்பம் சரியான விதிக்குப் பதிலாக வேறு நிலையைக் குறிப்பதால் தவறானது.',
  },
  Kannada: {
    overviewPrefix: (title, count, difficulty) =>
      `"${title}" ವಿಷಯಕ್ಕಾಗಿ ${difficulty} ಮಟ್ಟದ ಪರಿಕಲ್ಪನೆ ವಿವರಣೆ ಮತ್ತು ${count} ಆಬ್ಜೆಕ್ಟಿವ್ ಪ್ರಶ್ನೆಗಳು (MCQs). ಅಭ್ಯಾಸದ ಮೊದಲು ಕೆಳಗಿನ ನಿಯಮಗಳನ್ನು ಓದಿ.`,
    defLead: (topic) => `${topic} — ಪ್ರಮುಖ ವ್ಯಾಖ್ಯಾನ ಮತ್ತು ತತ್ವ:`,
    takeawayLead: (topic) => `${topic} ಪರೀಕ್ಷಾ ಪ್ರಮುಖಾಂಶ:`,
    correctReasonPrefix: 'ಸರಿಯಾದ ಉತ್ತರಕ್ಕೆ ಕಾರಣ:',
    distractorPrefix: 'ತಪ್ಪು ಆಯ್ಕೆಯ ವಿವರಣೆ:',
    summaryTakeaways: (topics, difficulty) => [
      `${difficulty} ಮಟ್ಟದ ಬಿಟ್ಸ್ ಮಾಡುವ ಮೊದಲು ${topics.slice(0, 3).join(', ')} ನಿಯಮಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.`,
      'ಆಯ್ಕೆಗಳಲ್ಲಿ "always", "never", "only" ಪದಗಳಿದ್ದರೆ ಎಚ್ಚರಿಕೆಯಿಂದ ಗಮನಿಸಿ.',
      'ಸಮಾನ ಆಯ್ಕೆಗಳ ನಡುವೆ ಸರಿಯಾದ ಕ್ರಮ ಮತ್ತು ಸೂತ್ರವನ್ನು ಪರಿಶೀಲಿಸಿ.',
    ],
    topicKnowledgeNote: (topic, hint) => `${topic} ವಿವರಣೆ: ${hint}`,
    wrongReasonSuffix: 'ಈ ಆಯ್ಕೆಯು ಮೂಲ ನಿಯಮಕ್ಕೆ ವಿರುದ್ಧವಾಗಿದೆ ಅಥವಾ ತಪ್ಪು ಹಂತವನ್ನು ಸೂಚಿಸುತ್ತದೆ.',
  },
  Malayalam: {
    overviewPrefix: (title, count, difficulty) =>
      `"${title}" വിഷയത്തിനായുള്ള ${difficulty} ലെവൽ ആശയ വിശദീകരണവും ${count} ഒബ്ജക്റ്റീവ് ചോദ്യങ്ങളും (MCQs). പ്രാക്ടീസിന് മുമ്പ് താഴെയുള്ള പ്രധാന നിയമങ്ങൾ വായിക്കുക.`,
    defLead: (topic) => `${topic} — പ്രധാന നിർവചനവും തത്വവും:`,
    takeawayLead: (topic) => `${topic} പരീക്ഷാ പ്രധാന പോയിന്റ്:`,
    correctReasonPrefix: 'ശരിയായ ഉത്തരത്തിനുള്ള കാരണം:',
    distractorPrefix: 'തെറ്റായ ഓപ്ഷൻ വിശദീകരണം:',
    summaryTakeaways: (topics, difficulty) => [
      `${difficulty} ലെവൽ ബിറ്റുകൾ ചെയ്യുന്നതിന് മുമ്പ് ${topics.slice(0, 3).join(', ')} നിയമങ്ങൾ ഓർക്കുക.`,
      'ഓപ്ഷനുകളിൽ "always", "never", "only" തുടങ്ങിയ പദങ്ങൾ ശ്രദ്ധിക്കുക.',
      'സമാനമായ ഓപ്ഷനുകൾ കാണുമ്പോൾ ശരിയായ ക്രമവും വ്യവസ്ഥകളും പരിശോധിക്കുക.',
    ],
    topicKnowledgeNote: (topic, hint) => `${topic} വിശദീകരണം: ${hint}`,
    wrongReasonSuffix: 'ഈ ഓപ്ഷൻ ശരിയായ തത്വത്തിന് വിരുദ്ധമായതിനാൽ തെറ്റാണ്.',
  },
};

export function extractTopicsFromInput(rawInput: string): {
  title: string;
  topics: string[];
} {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    return { title: 'Core Computer Science Concepts', topics: ['Core Fundamentals'] };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const extracted: string[] = [];
  const unitHeadingRegex = /^(?:unit|module|chapter|part)\s*[-–:]?\s*(?:[ivxlcdm]+|\d+)\s*[:\-–]?\s*(.*)$/i;

  for (const line of lines) {
    const unitMatch = line.match(unitHeadingRegex);
    if (unitMatch) {
      const rest = unitMatch[1]?.trim();
      if (rest && rest.length > 2) extracted.push(rest);
      continue;
    }

    const stripped = line
      .replace(/^(?:\d+[.)]\s*|[-•*–—]\s*|topic\s*\d+[:.\s]*)/i, '')
      .trim();

    if (!stripped || stripped.length < 2) continue;

    // Split comma/semicolon lists when short items are listed on one line
    if (stripped.includes(',') || stripped.includes(';')) {
      const chunks = stripped
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      if (chunks.length > 1 && chunks.every((c) => c.length <= 65)) {
        extracted.push(...chunks);
        continue;
      }
    }

    extracted.push(stripped);
  }

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const t of extracted) {
    const k = t.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      deduped.push(t);
    }
  }

  const topics = (deduped.length > 0 ? deduped : [cleaned]).slice(0, 10);
  const title =
    topics.length === 1
      ? topics[0]
      : `${topics[0]} & ${topics.length - 1} More Topic${topics.length - 1 === 1 ? '' : 's'}`;

  return { title, topics };
}

interface KnowledgeSeed {
  keywords: RegExp;
  definition: string;
  concepts: string[];
  formulas: string[];
  takeaway: string;
  questions: {
    question: string;
    options: [string, string, string, string];
    correctIndex: number;
    whyCorrect: string;
    wrongReasons: [string, string, string, string];
  }[];
}

const DOMAIN_SEEDS: KnowledgeSeed[] = [
  {
    keywords: /deadlock|coffman|banker|mutex|semaphore|process|scheduling|os\b|operating system|paging|virtual memory/i,
    definition:
      'In Operating Systems, resource allocation, CPU scheduling, and Deadlock handling govern how concurrent processes share CPU time, memory frames, and I/O locks without starvation or circular waiting.',
    concepts: [
      'Coffman 4 Necessary Conditions for Deadlock: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.',
      "Banker's Algorithm checks for a Safe Sequence (Need[i] <= Work) before granting a resource request.",
      'CPU Scheduling metrics: Turnaround Time = Completion - Arrival; Waiting Time = Turnaround - Burst Time.',
      'Belady’s Anomaly occurs in FIFO page replacement when increasing page frames unexpectedly increases page faults.',
    ],
    formulas: [
      'Need[i] = Max[i] - Allocation[i]',
      'Effective Access Time (EAT) = (1 - p) * ma + p * page_fault_time',
      'Min resources to avoid deadlock for N processes needing K each = N*(K - 1) + 1',
    ],
    takeaway:
      'All 4 Coffman conditions must hold simultaneously for a deadlock—breaking even ONE condition (e.g., imposing strict lock ordering to break Circular Wait) prevents deadlock completely.',
    questions: [
      {
        question:
          'If 4 processes each require a maximum of 3 identical tape drives to complete, what is the minimum number of tape drives needed to guarantee a deadlock-free execution?',
        options: ['8 drives', '9 drives', '12 drives', '4 drives'],
        correctIndex: 1,
        whyCorrect:
          'Using the deadlock-freedom formula R >= N*(K - 1) + 1: with N = 4 and K = 3, the worst-case deadlock holding is 4 * (3 - 1) = 8 drives (each holding 2). Adding 1 extra drive gives 9 drives, ensuring at least one process finishes and releases its resources.',
        wrongReasons: [
          'With 8 drives, each of the 4 processes can hold 2 drives and wait indefinitely for a 3rd, causing deadlock.',
          'Correct answer.',
          '12 drives guarantees zero waiting, not the minimum required to prevent deadlock.',
          'With 4 drives, every process could hold 1 and wait for 2 more—deadlocking immediately.',
        ],
      },
      {
        question:
          'Which of Coffman’s four deadlock conditions is eliminated when we assign a strict global numerical order to all resource types and require processes to request them in ascending order?',
        options: [
          'Mutual Exclusion',
          'Hold and Wait',
          'Circular Wait',
          'No Preemption',
        ],
        correctIndex: 2,
        whyCorrect:
          'Enforcing ascending resource acquisition guarantees no cycle can ever form in the resource-allocation graph, directly breaking the Circular Wait condition.',
        wrongReasons: [
          'Non-shareable locks (e.g., printers or mutexes) still require mutual exclusion even when ordered.',
          'A process holding a lower-numbered resource while requesting a higher-numbered one still exhibits Hold and Wait.',
          'Correct answer.',
          'Processes are not forcibly stripped of already acquired resources under this ordering policy.',
        ],
      },
      {
        question:
          'In virtual memory management, which page replacement algorithm can exhibit Belady’s Anomaly (more page faults when given more frames)?',
        options: ['LRU (Least Recently Used)', 'Optimal Page Replacement', 'FIFO (First-In First-Out)', 'LFU with stack property'],
        correctIndex: 2,
        whyCorrect:
          'FIFO is not a stack algorithm (the pages in memory with m frames are not always a subset of the pages with m+1 frames), so increasing frame count can paradoxically raise page faults.',
        wrongReasons: [
          'LRU obeys the stack property and never suffers from Belady’s Anomaly.',
          'Optimal is a stack algorithm and guarantees monotonic non-increasing faults as frames increase.',
          'Correct answer.',
          'Stack-based replacement policies cannot display Belady’s Anomaly.',
        ],
      },
    ],
  },
  {
    keywords: /dbms|database|normal|bcnf|3nf|2nf|1nf|sql|acid|transaction|serializab|b\+?\s*tree|index|er model/i,
    definition:
      'Database Management Systems organize relational schemas through functional dependencies (Normalization), fast disk indexing (B+ Trees), and ACID transaction schedules.',
    concepts: [
      '1NF requires atomic values; 2NF removes partial dependencies on a composite key; 3NF removes transitive dependencies.',
      'BCNF requires that for every non-trivial FD X -> Y, X must be a superkey of the relation.',
      'Conflict Serializability holds if and only if the Precedence (Serialization) Graph contains no cycles.',
      'B+ Trees store all data pointers only at leaf nodes, linked sequentially for fast range scans.',
    ],
    formulas: [
      'BCNF Rule: For every non-trivial X -> Y, X+ = all attributes (X is a superkey)',
      'Lossless Join Test (R1, R2): (R1 ∩ R2) -> R1 OR (R1 ∩ R2) -> R2',
      'ACID = Atomicity · Consistency · Isolation · Durability',
    ],
    takeaway:
      'Every BCNF relation is automatically in 3NF, 2NF, and 1NF, but BCNF decomposition may not always preserve all functional dependencies (whereas 3NF guarantees both lossless join and dependency preservation).',
    questions: [
      {
        question:
          'Which normal form eliminates transitive functional dependencies (where non-prime attribute C depends on candidate key A via another non-prime attribute B)?',
        options: ['1NF (First Normal Form)', '2NF (Second Normal Form)', '3NF (Third Normal Form)', '0NF (Unnormalized)'],
        correctIndex: 2,
        whyCorrect:
          'Third Normal Form (3NF) explicitly forbids non-prime attributes from transitively depending on any candidate key (A -> B -> C with B not a superkey and C non-prime).',
        wrongReasons: [
          '1NF only enforces atomic (indivisible) column values without eliminating partial or transitive FDs.',
          '2NF eliminates partial dependencies on a proper subset of a composite key, not transitive dependencies between non-prime attributes.',
          'Correct answer.',
          'Unnormalized relations allow repeating groups and have no dependency guarantees.',
        ],
      },
      {
        question:
          'How do you definitively verify whether an interleaved transaction schedule is Conflict Serializable?',
        options: [
          'Check that every transaction commits in FIFO arrival order',
          'Verify that its Precedence (Serialization) Graph has zero directed cycles',
          'Confirm the database uses at least 2NF tables',
          'Ensure no read operations overlap across transactions',
        ],
        correctIndex: 1,
        whyCorrect:
          'A schedule is conflict serializable if and only if its precedence graph (edges Ti -> Tj for conflicting R-W, W-R, or W-W pairs) is acyclic; topological sort then gives the equivalent serial order.',
        wrongReasons: [
          'Serial equivalence does not have to match arrival order—any acyclic serial order suffices.',
          'Correct answer.',
          'Schema normal form governs redundancy/anomalies, not runtime transaction interleaving.',
          'Concurrent Read-Read operations never conflict and are always allowed to overlap freely.',
        ],
      },
      {
        question:
          'Why do relational databases prefer B+ Trees over standard B-Trees for disk-based indexing?',
        options: [
          'B+ Trees keep actual data pointers only in leaf nodes linked as a list, improving fan-out and range queries',
          'B+ Trees do not require balanced leaf depths',
          'B+ Trees support O(1) hash lookups on all keys',
          'B+ Trees eliminate the need for primary keys',
        ],
        correctIndex: 0,
        whyCorrect:
          'Because internal nodes of a B+ Tree store only keys and child pointers (no record pointers), branching factor (fan-out) is higher (shallower tree), and linked leaf nodes execute range queries (`BETWEEN`) sequentially without backtracking.',
        wrongReasons: [
          'Correct answer.',
          'Every leaf in a B+ Tree is strictly at the exact same depth—it is always height-balanced.',
          'B+ Trees provide O(log N) balanced search, not O(1) hash indexing.',
          'Indexing accelerates lookups; it never removes relational primary-key constraints.',
        ],
      },
    ],
  },
  {
    keywords: /network|osi|tcp|udp|ip|subnet|cidr|routing|ospf|bgp|congestion|dns|http|crc|arq|csma/i,
    definition:
      'Computer Networks structure communication across layered protocols (OSI 7-layer / TCP-IP suite), reliable framing/ARQ, CIDR IP routing, and TCP congestion control.',
    concepts: [
      'OSI Layers (Bottom-to-Top): Physical, Data Link, Network, Transport, Session, Presentation, Application.',
      'Network Layer handles logical IP addressing & routing; Data Link handles MAC framing & hop-by-hop CRC error detection.',
      'TCP uses a 3-way handshake (SYN, SYN-ACK, ACK), Slow Start (exponential cwnd growth), and AIMD congestion avoidance.',
      'CSMA/CD is used in wired Ethernet (802.3), whereas wireless 802.11 uses CSMA/CA because collisions cannot be reliably sensed on wireless links.',
    ],
    formulas: [
      'Usable hosts in /k IPv4 subnet = 2^(32 - k) - 2',
      'Stop-and-Wait Efficiency η = 1 / (1 + 2a), where a = Tp / Tt',
      'CRC Check: Append r zero bits (degree of generator), divide mod-2, transmit Data + Remainder',
    ],
    takeaway:
      'Memorize exact layer responsibilities: Routers operate at Layer 3 (IP), Switches at Layer 2 (MAC), and TCP/UDP ports operate at Layer 4 (Transport).',
    questions: [
      {
        question:
          'How many usable host IP addresses are available in a `/26` IPv4 subnet?',
        options: ['64 hosts', '62 hosts', '30 hosts', '126 hosts'],
        correctIndex: 1,
        whyCorrect:
          'In a /26 mask, 32 - 26 = 6 host bits remain. Total addresses = 2^6 = 64. Subtracting the network address (all 0s) and broadcast address (all 1s) yields 64 - 2 = 62 usable hosts.',
        wrongReasons: [
          '64 is the total block size; it forgets to exclude the network ID and broadcast address.',
          'Correct answer.',
          '30 usable hosts corresponds to a /27 subnet (2^5 - 2 = 30).',
          '126 usable hosts corresponds to a /25 subnet (2^7 - 2 = 126).',
        ],
      },
      {
        question:
          'During TCP Congestion Control, how does the congestion window (`cwnd`) grow during the Slow Start phase upon receiving acknowledgments?',
        options: [
          'Linearly by 1 MSS per RTT',
          'Exponentially (doubles every RTT until reaching ssthresh)',
          'Remains constant until packet loss occurs',
          'Halves on every successful ACK',
        ],
        correctIndex: 1,
        whyCorrect:
          'Despite its name, TCP Slow Start increases cwnd by 1 MSS for each ACK received, effectively doubling cwnd every Round-Trip Time (exponential growth) until it hits `ssthresh` or loss.',
        wrongReasons: [
          'Linear growth (+1 MSS per RTT) occurs in the Congestion Avoidance (AIMD) phase after `ssthresh`, not Slow Start.',
          'Correct answer.',
          'A fixed window defeats congestion adaptation; TCP actively probes available bandwidth.',
          'Multiplicative decrease (halving `cwnd`) happens on 3 duplicate ACKs (Fast Recovery), not on normal ACKs.',
        ],
      },
      {
        question:
          'Which OSI layer is responsible for end-to-end process-to-process delivery using port numbers and optional reliability?',
        options: ['Data Link Layer (Layer 2)', 'Network Layer (Layer 3)', 'Transport Layer (Layer 4)', 'Session Layer (Layer 5)'],
        correctIndex: 2,
        whyCorrect:
          'Layer 4 (Transport Layer — TCP/UDP) multiplexes applications via port numbers and provides end-to-end flow/error/congestion control between processes.',
        wrongReasons: [
          'Data Link Layer delivers frames hop-to-hop across a single physical link using MAC addresses.',
          'Network Layer routes packets host-to-host across networks using IP addresses, without port-level process multiplexing.',
          'Correct answer.',
          'Session Layer manages dialog synchronization and checkpoints above Transport.',
        ],
      },
    ],
  },
  {
    keywords: /dsa|tree|avl|bst|graph|bfs|dfs|dijkstra|heap|hash|sort|stack|queue|linked list|complexity|big-o|dp|dynamic programming/i,
    definition:
      'Data Structures & Algorithms design memory- and time-efficient structures (Trees, Heaps, Graphs, Hash Tables) paired with asymptotic complexity guarantees.',
    concepts: [
      'Binary Search Tree (BST) Inorder traversal yields elements in sorted ascending order.',
      'AVL Trees maintain balance factor |height(left) - height(right)| <= 1 via LL, RR, LR, RL rotations.',
      'BFS uses a Queue (FIFO) and finds shortest path in unweighted graphs; DFS uses a Stack / Recursion.',
      'Dijkstra’s Greedy algorithm finds shortest paths for non-negative edge weights in O((V + E) log V) with a min-heap.',
    ],
    formulas: [
      'Binary Search / Balanced BST / Heap height: O(log N)',
      'Merge Sort Recurrence: T(n) = 2T(n/2) + O(n) => Θ(n log n) worst-case',
      'Minimum nodes in AVL tree of height h: N(h) = N(h-1) + N(h-2) + 1',
    ],
    takeaway:
      'Always distinguish worst-case vs average-case complexity: Quicksort is O(n log n) average but O(n^2) worst-case, while Merge Sort and Heap Sort are guaranteed O(n log n) worst-case.',
    questions: [
      {
        question:
          'Which traversal of a Binary Search Tree (BST) visits all keys in strictly non-decreasing (sorted) order?',
        options: ['Preorder Traversal', 'Inorder Traversal', 'Postorder Traversal', 'Level-order (BFS) Traversal'],
        correctIndex: 1,
        whyCorrect:
          'By the BST invariant, Left subtree < Root < Right subtree. Inorder visits Left -> Root -> Right recursively, outputting keys in sorted ascending order.',
        wrongReasons: [
          'Preorder visits Root first, which breaks sorted ordering unless values happen to be skewed.',
          'Correct answer.',
          'Postorder visits Root last, outputting children before parent.',
          'Level-order visits nodes depth-by-depth regardless of left/right sort order.',
        ],
      },
      {
        question:
          'Why does Dijkstra’s Shortest Path algorithm fail when a graph contains negative-weight edges?',
        options: [
          'It uses a Stack instead of a Queue',
          'Once a vertex is marked finalized/visited, Dijkstra assumes no future path can lower its distance, which negative edges can violate',
          'Negative weights always create infinite loops in adjacency lists',
          'Dijkstra requires all edge weights to equal 1',
        ],
        correctIndex: 1,
        whyCorrect:
          'Dijkstra greedily pops the minimum-distance unvisited node assuming future paths only add >= 0 weight. A later negative edge can create a cheaper path to an already finalized vertex—requiring Bellman-Ford instead.',
        wrongReasons: [
          'Dijkstra uses a Priority Queue (min-heap), not a stack.',
          'Correct answer.',
          'Adjacency lists represent negative weights fine; the greedy finalization assumption is what breaks.',
          'Dijkstra supports arbitrary non-negative weights (BFS handles unweighted / equal-1 graphs).',
        ],
      },
      {
        question:
          'What is the worst-case time complexity of inserting an element into a balanced AVL Tree with N nodes?',
        options: ['O(1)', 'O(log N)', 'O(N)', 'O(N log N)'],
        correctIndex: 1,
        whyCorrect:
          'An AVL tree strictly bounds tree height to O(log N). Both BST downward search and upward single/double rotation rebalancing take O(log N) steps.',
        wrongReasons: [
          'O(1) applies to hash-table average insertion or array push, not tree-path search + rebalance.',
          'Correct answer.',
          'O(N) worst-case occurs in an unbalanced/skewed BST, which AVL rotations explicitly prevent.',
          'O(N log N) is the cost of inserting all N items sequentially, not a single insertion.',
        ],
      },
    ],
  },
];

function findMatchingSeed(topic: string, fullInput: string): KnowledgeSeed | null {
  const combined = `${topic} ${fullInput}`;
  return DOMAIN_SEEDS.find((seed) => seed.keywords.test(combined)) ?? null;
}

function buildGenericQuestionForTopic(
  topic: string,
  index: number,
  difficulty: ObjectiveDifficulty,
  language: VideoLanguage
): Omit<ObjectiveBitQuestion, 'id' | 'topicTag'> {
  const frame = LANGUAGE_FRAMES[language];
  const variant = index % 4;

  if (variant === 0) {
    const qMap: Record<VideoLanguage, string> = {
      English: `In "${topic}" (${difficulty}), which approach best guarantees conceptual accuracy when solving exam problems?`,
      Telugu: `"${topic}" (${difficulty}) లో పరీక్షా సమస్యలను ఖచ్చితంగా సాల్వ్ చేయడానికి ఏ విధానం సరైనది?`,
      Hindi: `"${topic}" (${difficulty}) में परीक्षा के प्रश्नों को सटीकता से हल करने के लिए कौन-सा तरीका सबसे सही है?`,
      Tamil: `"${topic}" (${difficulty}) தலைப்பில் தேர்வுக் கணக்குகளைத் துல்லியமாகத் தீர்க்க எந்த முறை சிறந்தது?`,
      Kannada: `"${topic}" (${difficulty}) ವಿಷಯದಲ್ಲಿ ಪರೀಕ್ಷಾ ಪ್ರಶ್ನೆಗಳನ್ನು ನಿಖರವಾಗಿ ಬಿಡಿಸಲು ಯಾವ ವಿಧಾನ ಉತ್ತಮ?`,
      Malayalam: `"${topic}" (${difficulty}) വിഷയത്തിൽ പരീക്ഷാ ചോദ്യങ്ങൾ കൃത്യമായി ചെയ്യാൻ ഏത് രീതിയാണ് ശരി?`,
    };

    return {
      question: qMap[language],
      options: [
        `Start from the core definition of ${topic}, verify preconditions/constraints, and trace edge cases`,
        `Skip boundary conditions and memorize only one numerical example`,
        `Assume extreme inputs ("always" / "never") work without checking rules`,
        `Apply formulas without checking units or input assumptions`,
      ],
      correctIndex: 0,
      whyCorrect: `${frame.correctReasonPrefix} In ${topic}, verifying the governing definition and boundary conditions first prevents rule violations and step errors.`,
      wrongOptionReasons: [
        { optionIndex: 1, optionLabel: 'B', reason: `${frame.distractorPrefix} Relying on a single memorized numerical fails whenever parameters change. ${frame.wrongReasonSuffix}` },
        { optionIndex: 2, optionLabel: 'C', reason: `${frame.distractorPrefix} Blanket assumptions miss critical edge-case constraints in ${topic}.` },
        { optionIndex: 3, optionLabel: 'D', reason: `${frame.distractorPrefix} Applying a formula outside its valid domain leads to invalid results.` },
      ],
    };
  }

  if (variant === 1) {
    const qMap: Record<VideoLanguage, string> = {
      English: `Which statement accurately describes a common pitfall students must avoid when studying "${topic}"?`,
      Telugu: `"${topic}" చదివేటప్పుడు విద్యార్థులు తప్పకుండా నివారించాల్సిన సాధారణ తప్పు ఏది?`,
      Hindi: `"${topic}" पढ़ते समय छात्रों को किस सामान्य गलती से बचना चाहिए?`,
      Tamil: `"${topic}" படிக்கும்போது மாணவர்கள் தவிர்க்க வேண்டிய பொதுவான தவறு எது?`,
      Kannada: `"${topic}" ಓದುವಾಗ ವಿದ್ಯಾರ್ಥಿಗಳು ತಪ್ಪಿಸಬೇಕಾದ ಸಾಮಾನ್ಯ ತಪ್ಪು ಯಾವುದು?`,
      Malayalam: `"${topic}" പഠിക്കുമ്പോൾ വിദ്യാർത്ഥികൾ ഒഴിവാക്കേണ്ട സാധാരണ തെറ്റ് ഏതാണ്?`,
    };

    return {
      question: qMap[language],
      options: [
        `Checking preconditions before applying ${topic} rules`,
        `Confusing necessary conditions with sufficient conditions or reversing step order in ${topic}`,
        `Writing clear intermediate steps and verifying output constraints`,
        `Comparing base-case and general-case behavior separately`,
      ],
      correctIndex: 1,
      whyCorrect: `${frame.correctReasonPrefix} Reversing step order or mixing up necessary vs sufficient conditions in ${topic} is one of the highest-frequency objective exam traps.`,
      wrongOptionReasons: [
        { optionIndex: 0, optionLabel: 'A', reason: `${frame.distractorPrefix} Checking preconditions is a recommended best practice, not a pitfall.` },
        { optionIndex: 2, optionLabel: 'C', reason: `${frame.distractorPrefix} Clear intermediate verification prevents careless errors rather than causing them.` },
        { optionIndex: 3, optionLabel: 'D', reason: `${frame.distractorPrefix} Separating base-case and general-case checks is essential for correctness.` },
      ],
    };
  }

  if (variant === 2) {
    const qMap: Record<VideoLanguage, string> = {
      English: `When evaluating two competing methods or principles within "${topic}", what is the primary technical criterion?`,
      Telugu: `"${topic}" లో రెండు పద్ధతులను పోల్చేటప్పుడు ప్రధానమైన సాంకేతిక ప్రమాణం (criterion) ఏది?`,
      Hindi: `"${topic}" के अंतर्गत दो तरीकों की तुलना करते समय मुख्य तकनीकी मानदंड क्या होता है?`,
      Tamil: `"${topic}"-ல் இரண்டு முறைகளை ஒப்பிடும்போது முக்கிய தொழில்நுட்ப அளவுகோல் எது?`,
      Kannada: `"${topic}" ನಲ್ಲಿ ಎರಡು ವಿಧಾನಗಳನ್ನು ಹೋಲಿಸುವಾಗ ಮುಖ್ಯ ತಾಂತ್ರಿಕ ಮಾನದಂಡ ಯಾವುದು?`,
      Malayalam: `"${topic}"-ൽ രണ്ട് രീതികൾ താരതമ്യം ചെയ്യുമ്പോൾ പ്രധാന സാങ്കേതിക മാനദണ്ഡം എന്താണ്?`,
    };

    return {
      question: qMap[language],
      options: [
        `Evaluating correctness invariants, edge-case stability, and efficiency/resource trade-offs in ${topic}`,
        `Picking whichever definition has fewer words in the textbook`,
        `Ignoring worst-case behavior because average cases look simpler`,
        `Treating unrelated topics as identical without checking assumptions`,
      ],
      correctIndex: 0,
      whyCorrect: `${frame.correctReasonPrefix} Objective comparisons in ${topic} always hinge on invariant correctness, boundary safety, and resource/complexity trade-offs.`,
      wrongOptionReasons: [
        { optionIndex: 1, optionLabel: 'B', reason: `${frame.distractorPrefix} Definition length has zero correlation with technical validity.` },
        { optionIndex: 2, optionLabel: 'C', reason: `${frame.distractorPrefix} Worst-case and edge-case guarantees are heavily tested in ${difficulty} exams.` },
        { optionIndex: 3, optionLabel: 'D', reason: `${frame.distractorPrefix} Each mechanism carries distinct assumptions that cannot be ignored.` },
      ],
    };
  }

  const qMap: Record<VideoLanguage, string> = {
    English: `For last-minute objective revision of "${topic}", which statement holds TRUE?`,
    Telugu: `"${topic}" చివరి నిమిషం రివిజన్ కోసం క్రింది వాటిలో ఏది సత్యం (TRUE)?`,
    Hindi: `"${topic}" के अंतिम समय के रिवीजन के लिए निम्नलिखित में से कौन-सा कथन सत्य (TRUE) है?`,
    Tamil: `"${topic}" இறுதி நேரத் திருப்புதலுக்குப் பின்வருவனவற்றில் எது சரி (TRUE)?`,
    Kannada: `"${topic}" ಕೊನೆಯ ಕ್ಷಣದ ಪುನರಾವರ್ತನೆಗೆ ಕೆಳಗಿನವುಗಳಲ್ಲಿ ಯಾವುದು ಸರಿ (TRUE)?`,
    Malayalam: `"${topic}" അവസാന നിമിഷ റിവിഷനിൽ താഴെ പറയുന്നവയിൽ ഏതാണ് ശരി (TRUE)?`,
  };

  return {
    question: qMap[language],
    options: [
      `Formulas in ${topic} remain valid even when core boundary assumptions are broken`,
      `Distinguishing exact conditions, standard exceptions, and worked trace steps resolves most distractor options`,
      `All four options in an objective bit can simultaneously represent valid definitions`,
      `Memorizing answers without understanding the cause of wrong options improves accuracy on new questions`,
    ],
    correctIndex: 1,
    whyCorrect: `${frame.correctReasonPrefix} Knowing both why the core rule holds and why edge exceptions fail allows fast elimination of distractors in ${topic}.`,
    wrongOptionReasons: [
      { optionIndex: 0, optionLabel: 'A', reason: `${frame.distractorPrefix} Breaking boundary assumptions invalidates formulas and theorems.` },
      { optionIndex: 2, optionLabel: 'C', reason: `${frame.distractorPrefix} Standard single-choice MCQs have exactly one best/correct answer.` },
      { optionIndex: 3, optionLabel: 'D', reason: `${frame.distractorPrefix} Rote memorization breaks down as soon as wording or values are tweaked.` },
    ],
  };
}

export function buildWrongOptionReasons(
  options: string[],
  correctIndex: number,
  rawReasons: Partial<ObjectiveOptionDistractor>[] | string[] | undefined,
  fallbackSuffix: string
): ObjectiveOptionDistractor[] {
  const letters = ['A', 'B', 'C', 'D'];
  const result: ObjectiveOptionDistractor[] = [];

  for (let i = 0; i < options.length; i++) {
    if (i === correctIndex) continue;

    let reason = '';
    if (Array.isArray(rawReasons)) {
      const byObj = rawReasons.find(
        (item): item is Partial<ObjectiveOptionDistractor> =>
          typeof item === 'object' && item !== null && item.optionIndex === i
      );
      if (byObj?.reason?.trim()) {
        reason = byObj.reason.trim();
      } else if (typeof rawReasons[i] === 'string' && String(rawReasons[i]).trim()) {
        reason = String(rawReasons[i]).trim();
      }
    }

    if (!reason) {
      reason = `Option ${letters[i]} ("${options[i]}") is incorrect because ${fallbackSuffix}`;
    }

    result.push({
      optionIndex: i,
      optionLabel: letters[i] ?? String(i + 1),
      reason,
    });
  }

  return result;
}

export function generateLocalObjectiveBitsSession(params: {
  topicInput: string;
  language: VideoLanguage;
  difficulty: ObjectiveDifficulty;
  count: number;
}): {
  title: string;
  explanation: ObjectiveExplanationPackage;
  questions: ObjectiveBitQuestion[];
} {
  const { title, topics } = extractTopicsFromInput(params.topicInput);
  const frame = LANGUAGE_FRAMES[params.language];
  const matchedSeed = findMatchingSeed(title, params.topicInput);

  const topicBreakdowns: ObjectiveConceptBreakdown[] = topics.map((topic, idx) => {
    const topicSeed = findMatchingSeed(topic, params.topicInput) ?? (idx === 0 ? matchedSeed : null);
    if (topicSeed) {
      return {
        topicTitle: topic,
        definition: frame.topicKnowledgeNote(topic, topicSeed.definition),
        coreConcepts: topicSeed.concepts,
        formulasAndRules: topicSeed.formulas,
        examTakeaway: `${frame.takeawayLead(topic)} ${topicSeed.takeaway}`,
      };
    }

    return {
      topicTitle: topic,
      definition: `${frame.defLead(topic)} ${topic} focuses on the fundamental rules, boundary conditions, and structural behavior governing how this concept operates in ${params.difficulty}-level exams.`,
      coreConcepts: [
        `Core Mechanism of ${topic}: Understand the input prerequisites, step-by-step transformation, and guaranteed output invariant.`,
        `Boundary & Edge Cases: Identify how ${topic} behaves under zero/minimum/maximum limits or conflicting conditions.`,
        `Comparison & Trade-offs: Distinguish ${topic} from closely related concepts often used as MCQ distractors.`,
      ],
      formulasAndRules: [
        `Rule 1: Always verify preconditions of ${topic} before applying formulas or shortcuts.`,
        `Rule 2: Trace one small concrete example step-by-step to confirm direction/order.`,
      ],
      examTakeaway: `${frame.takeawayLead(topic)} Focus on preconditions, exceptions, and exact parameter order—most MCQs swap two adjacent terms to create distractors.`,
    };
  });

  const explanation: ObjectiveExplanationPackage = {
    title,
    overview: frame.overviewPrefix(title, params.count, params.difficulty),
    topicBreakdowns,
    quickRevisionTakeaways: frame.summaryTakeaways(topics, params.difficulty),
    detectedTopics: topics,
  };

  // Build questions evenly across detected topics, prioritizing curated seed questions when matched
  const questions: ObjectiveBitQuestion[] = [];
  const usedPromptSet = new Set<string>();
  const seedPoolByTopic = new Map<string, KnowledgeSeed['questions']>();
  for (const t of topics) {
    const s = findMatchingSeed(t, params.topicInput);
    if (s) {
      seedPoolByTopic.set(t, [...s.questions]);
    }
  }

  for (let i = 0; i < params.count; i++) {
    const topicTag = topics[i % topics.length];
    const seedList = seedPoolByTopic.get(topicTag);

    if (seedList && seedList.length > 0 && params.language === 'English') {
      const q = seedList.shift()!;
      if (!usedPromptSet.has(q.question)) {
        usedPromptSet.add(q.question);
        questions.push({
          id: `bit-${Date.now()}-${i}`,
          topicTag,
          question: q.question,
          options: [...q.options],
          correctIndex: q.correctIndex,
          whyCorrect: q.whyCorrect,
          wrongOptionReasons: buildWrongOptionReasons(
            q.options,
            q.correctIndex,
            q.wrongReasons,
            frame.wrongReasonSuffix
          ),
        });
        continue;
      }
    }

    // If matched domain seed exists in non-English language, blend seed concept in preferred language or use localized generator
    if (seedList && seedList.length > 0) {
      const q = seedList.shift()!;
      const localizedPrefix =
        params.language === 'Telugu'
          ? '[తెలుగు వివరణతో] '
          : params.language === 'Hindi'
          ? '[हिंदी व्याख्या सहित] '
          : params.language === 'Tamil'
          ? '[தமிழ் விளக்கத்துடன்] '
          : params.language === 'Kannada'
          ? '[ಕನ್ನಡ ವಿವರಣೆಯೊಂದಿಗೆ] '
          : params.language === 'Malayalam'
          ? '[മലയാളം വിശദീകരണത്തോടെ] '
          : '';
      questions.push({
        id: `bit-${Date.now()}-${i}`,
        topicTag,
        question: `${localizedPrefix}${q.question}`,
        options: [...q.options],
        correctIndex: q.correctIndex,
        whyCorrect: `${frame.correctReasonPrefix} ${q.whyCorrect}`,
        wrongOptionReasons: buildWrongOptionReasons(
          q.options,
          q.correctIndex,
          q.wrongReasons.map((r) => `${frame.distractorPrefix} ${r}`),
          frame.wrongReasonSuffix
        ),
      });
      continue;
    }

    const gen = buildGenericQuestionForTopic(topicTag, i, params.difficulty, params.language);
    questions.push({
      id: `bit-${Date.now()}-${i}`,
      topicTag,
      ...gen,
    });
  }

  return {
    title,
    explanation,
    questions,
  };
}
