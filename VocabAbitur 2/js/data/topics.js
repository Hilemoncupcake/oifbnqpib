// Abitur-typical discussion topics for free-writing tasks (Phase 5).
// The topic rotates per encounter — same word, varying context is a documented
// desirable difficulty.
const TOPICS = [
  'social media',
  'climate policy',
  'migration',
  'education',
  'artificial intelligence',
  'freedom of speech',
  'inequality',
  'globalisation',
  'democracy',
  'identity',
  'work and automation',
  'youth culture',
  'literature',
  'tradition vs progress',
  'privacy and surveillance'
];

function randomTopic() {
  return TOPICS[Math.floor(Math.random() * TOPICS.length)];
}

// Each original practice prompt has a topic-specific bank, an argument prompt
// and a suggested way to organise a short response. These are not past exams.
const EXAM_TOPICS = [
  {
    label: 'Social media',
    question: 'To what extent should social media be regulated?',
    focus: 'Compare the cost of leaving harmful posts online with the risk of removing legitimate criticism.',
    terms: ['censorship', 'accountability', 'legislation', 'disinformation', 'to strike a balance', 'curtail', 'arguably']
  },
  {
    label: 'Growth and climate',
    question: 'Is economic growth compatible with protecting the environment?',
    focus: 'Choose an industry. Explain how a change in production might reduce its impact, and identify one limit.',
    terms: ['sustainable', 'emissions', 'renewable', 'carbon footprint', 'greenwashing', 'on balance', 'feasible']
  },
  {
    label: 'Migration',
    question: '“Migration enriches a society more than it threatens it.” Discuss.',
    focus: 'Use an example from education, culture or work. Consider whose perspective the statement leaves out.',
    terms: ['diversity', 'integration', 'cohesion', 'prejudice', 'heritage', 'to outweigh', 'nevertheless']
  },
  {
    label: 'Artificial intelligence',
    question: 'Should artificial intelligence be embraced or feared?',
    focus: 'Describe a specific use of AI. Explain who gains, who bears the risk and which condition might change your view.',
    terms: ['a double-edged sword', 'autonomy', 'biased', 'implications', 'beneficial', 'mitigate', 'transparency']
  },
  {
    label: 'Education',
    question: 'How far does the education system genuinely promote equality of opportunity?',
    focus: 'Compare the opportunities available to two pupils with different resources. Suggest one practical change.',
    terms: ['socioeconomic', 'privileged', 'social mobility', 'to level the playing field', 'inequality', 'disparity', 'whereas']
  },
  {
    label: 'Digital rights',
    question: 'Is individual freedom under threat in the digital age?',
    focus: 'Use one everyday online activity to illustrate a tension between convenience and freedom.',
    terms: ['surveillance', 'autonomy', 'pervasive', 'erode', 'a grey area', 'to draw the line', 'arguably']
  },
  {
    label: 'Democracy and the media',
    question: 'Can democracy survive the age of misinformation?',
    focus: 'Trace how one misleading claim could affect a vote. Explain how a newsroom or a voter might respond.',
    terms: ['electorate', 'propaganda', 'disinformation', 'biased', 'undermine', 'unsubstantiated', 'partisan']
  },
  {
    label: 'Globalisation',
    question: 'Does globalisation do more harm than good?',
    focus: 'Follow a product from the factory to the customer. Compare the benefits and costs for the people involved.',
    terms: ['interdependence', 'exploitation', 'consumerism', 'inequality', 'in the long run', 'to outweigh', 'conversely']
  },
  {
    label: 'Tradition and change',
    question: '“The pursuit of tradition holds society back.” Discuss.',
    focus: 'Give an example of a tradition that builds belonging. Explore how it might exclude someone else.',
    terms: ['heritage', 'conformity', 'cohesion', 'entrenched', 'to a certain extent', 'nevertheless', 'foster']
  },
  {
    label: 'Global responsibility',
    question: 'What responsibility do wealthy nations have towards poorer ones?',
    focus: 'Consider one proposal for aid or trade. Who should decide how resources are used?',
    terms: ['humanitarian', 'poverty', 'affluent', 'solidarity', 'infrastructure', 'alleviate', 'accountability']
  },
  {
    label: 'Privacy',
    question: 'Is privacy an outdated concept in the twenty-first century?',
    focus: 'Consider the difference between sharing something freely and agreeing to share it to access a service.',
    terms: ['surveillance', 'transparency', 'obsolete', 'autonomy', 'pervasive', 'to draw a distinction', 'crucially']
  },
  {
    label: 'Youth participation',
    question: 'Should young people be more politically engaged?',
    focus: 'Compare voting with another way of influencing a decision in your community.',
    terms: ['activism', 'campaign', 'civic', 'grassroots', 'empowerment', 'a catalyst for change', 'for instance']
  },
  {
    label: 'Literary analysis',
    question: 'How can a narrator influence the way we judge a character?',
    focus: 'Choose a scene from a text you know. Explain what the reader learns and what a different narrator might reveal.',
    terms: ['point of view', 'protagonist', 'unreliable narrator', 'tone', 'irony', 'subtext', 'convey']
  },
  {
    label: 'Poetry and imagery',
    question: 'How does the poet create a sense of change in a poem you have studied?',
    focus: 'Recall a specific image and show how its effect changes between the opening and the final lines.',
    terms: ['imagery', 'metaphor', 'stanza', 'tone', 'juxtaposition', 'symbolism', 'evocative']
  }
];
