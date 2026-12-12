const BANK = {
  "1 Nephi 3:7": {
    question: "What does Nephi say the Lord will do when He gives His children a commandment?",
    options: ["Prepare a way for them to accomplish it", "Complete every task without their effort", "Remove every challenge from their lives", "Give the commandment only to perfect people"],
    correctIndex: 0,
    explanation: "Nephi teaches that the Lord prepares a way for His children to keep the commandments He gives them."
  },
  "2 Nephi 2:25": {
    question: "According to this verse, what is one purpose of humanity's existence?",
    options: ["To have joy", "To avoid every difficult choice", "To live without learning", "To become independent of God"],
    correctIndex: 0,
    explanation: "This verse teaches that Adam fell so that people might be, and people are that they might have joy."
  },
  "2 Nephi 2:27": {
    question: "What choice does this verse teach is given to people?",
    options: ["They can choose liberty and eternal life or captivity and death", "They can choose only what other people decide", "They can avoid all consequences of choices", "They can choose without any influence or opposition"],
    correctIndex: 0,
    explanation: "The verse describes the agency people have to choose between the paths offered by God and the opposing path."
  },
  "Mosiah 2:17": {
    question: "How does King Benjamin describe serving God?",
    options: ["Serving other people is also serving God", "Only public religious work counts as service", "Service matters only when it is rewarded", "People should serve only their closest friends"],
    correctIndex: 0,
    explanation: "King Benjamin teaches that when we serve our fellow beings, we are serving God."
  },
  "Alma 32:21": {
    question: "What does Alma teach faith is?",
    options: ["Hope for things that are true but not seen", "Knowing every answer without learning", "Believing only what can be seen", "A feeling that never requires action"],
    correctIndex: 0,
    explanation: "Alma describes faith as hope for things that are true but are not seen."
  },
  "Alma 37:6": {
    question: "What does Alma teach about small and simple things?",
    options: ["They can bring about great things", "They are never important", "They matter only when done quickly", "They should be ignored in favor of large actions"],
    correctIndex: 0,
    explanation: "Alma teaches that the Lord works through small and simple things to bring about great purposes."
  },
  "Ether 12:27": {
    question: "What does the Lord promise to show people when they come to Him humbly?",
    options: ["Their weakness", "That they will never face challenges", "That they do not need to change", "That faith removes every responsibility"],
    correctIndex: 0,
    explanation: "The verse teaches that the Lord shows people their weakness and can make weak things become strong through His grace."
  },
  "Moroni 10:4": {
    question: "What does Moroni invite readers to do to learn whether these things are true?",
    options: ["Ask God with a sincere heart and real intent, having faith in Christ", "Rely only on what other people say", "Wait until they understand everything first", "Make a decision without praying or reflecting"],
    correctIndex: 0,
    explanation: "Moroni invites readers to ask God sincerely, with real intent and faith in Christ."
  },
  "Moroni 10:5": {
    question: "What does Moroni teach the Holy Ghost will help people know?",
    options: ["The truth of all things", "The answer to every future decision", "Only facts about ancient history", "That questions should never be asked"],
    correctIndex: 0,
    explanation: "Moroni teaches that by the power of the Holy Ghost, people may know the truth of all things."
  }
};

export function getBuiltInQuestion(reference, verse, chapterVerses = []) {
  const key = `${reference}:${verse}`;
  const item = BANK[key];
  if (item) return { ...item, verseReference: key };

  const selected = chapterVerses.find(v => Number(v.verse) === Number(verse));
  if (!selected?.text) return null;

  const phrase = text => {
    const words = String(text).replace(/[“”"]/g, "").trim().split(/\\s+/).filter(Boolean);
    return words.slice(0, Math.min(7, words.length)).join(" ").replace(/[.,;:!?]+$/, "");
  };
  const correct = phrase(selected.text);
  const alternatives = chapterVerses
    .filter(v => Number(v.verse) !== Number(verse) && v.text)
    .map(v => phrase(v.text))
    .filter((value, index, all) => value && value.toLowerCase() !== correct.toLowerCase() && all.findIndex(x => x.toLowerCase() === value.toLowerCase()) === index);
  if (!correct || alternatives.length < 3) return null;

  const seed = [...key].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);
  const chosen = alternatives
    .map((value, index) => ({ value, rank: ((seed + index * 2654435761) >>> 0) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3)
    .map(item => item.value);
  const options = [...chosen, correct]
    .map((value, index) => ({ value, rank: ((seed ^ (index * 2246822519)) >>> 0) }))
    .sort((a, b) => a.rank - b.rank)
    .map(item => item.value);
  return {
    question: `Which phrase appears in ${key}?`,
    options,
    correctIndex: options.indexOf(correct),
    explanation: `The correct phrase comes from ${key}. Read the verse again and notice how its wording supports its message.`,
    verseReference: key,
    questionType: "verse-recognition"
  };
}
