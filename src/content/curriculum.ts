// Original Bonjour curriculum, preserved from the local web project.
export const firstModule = {
  title: "Your first French conversation",
  words: [
    ["Oui", "Yes", "Oui, je comprends.", "Yes, I understand."],
    ["Non", "No", "Non, merci.", "No, thank you."],
    [
      "Merci",
      "Thank you",
      "Merci pour votre aide.",
      "Thank you for your help.",
    ],
    [
      "Pardon",
      "Sorry / excuse me",
      "Pardon, vous pouvez répéter ?",
      "Sorry, can you repeat?",
    ],
    ["Un ami", "A friend", "Paul est un ami.", "Paul is a friend."],
  ],
  greetings: [
    [
      "Bonjour",
      "Hello / good morning",
      "A polite greeting during the day, including with people you do not know.",
    ],
    ["Bonsoir", "Good evening", "Use this to greet someone in the evening."],
    [
      "Salut",
      "Hi / bye (informal)",
      "Use with friends and people you know well; it can also mean bye.",
    ],
    ["Au revoir", "Goodbye", "A polite way to say goodbye when leaving."],
    [
      "À bientôt",
      "See you soon",
      "A friendly farewell when you expect to see someone again soon.",
    ],
  ],
  numbers: [
    "un",
    "deux",
    "trois",
    "quatre",
    "cinq",
    "six",
    "sept",
    "huit",
    "neuf",
    "dix",
  ],
};
export const secondModule = {
  title: "Everyday actions, one and many",
  verbs: [
    [
      "Manger",
      "To eat",
      "Je mange une pomme.",
      "I eat an apple.",
      "Nous mangeons des pommes.",
      "We eat apples.",
    ],
    [
      "Boire",
      "To drink",
      "Je bois de l’eau.",
      "I drink water.",
      "Nous buvons de l’eau.",
      "We drink water.",
    ],
    [
      "Aller",
      "To go",
      "Je vais au travail.",
      "I go to work.",
      "Nous allons au travail.",
      "We go to work.",
    ],
    [
      "Travailler",
      "To work",
      "Je travaille à la maison.",
      "I work at home.",
      "Nous travaillons à la maison.",
      "We work at home.",
    ],
    [
      "Parler",
      "To speak",
      "Je parle français.",
      "I speak French.",
      "Nous parlons français.",
      "We speak French.",
    ],
  ],
  nouns: [
    ["un livre", "des livres", "a book", "books"],
    ["une pomme", "des pommes", "an apple", "apples"],
    ["un ami", "des amis", "a friend", "friends"],
    ["une maison", "des maisons", "a house", "houses"],
    ["un cours", "des cours", "a class / course", "classes / courses"],
  ],
};

function secondQuizQuestions() {
  const questions: {
    prompt: string;
    correct: string;
    options: string[];
    explanation: string;
    category: string;
  }[] = [];
  secondModule.verbs.forEach(([fr, en], i) =>
    questions.push({
      prompt: `What does “${fr.toLowerCase()}” mean?`,
      correct: en,
      options: secondModule.verbs
        .map((v) => v[1])
        .filter((x) => x !== en)
        .slice(0, 3),
      explanation: `“${fr}” means “${en.toLowerCase()}”.`,
      category: "Everyday verbs",
    }),
  );
  const forms = [
    ["mangeons", "mange", "manges", "mangent"],
    ["buvons", "bois", "boit", "buvez"],
    ["allons", "vais", "va", "allez"],
    ["travaillons", "travaille", "travailles", "travaillez"],
    ["parlons", "parle", "parles", "parlez"],
  ];
  forms.forEach(([correct, ...options], i) =>
    questions.push({
      prompt: `Complete with “we”: Nous ___ . (${secondModule.verbs[i][0].toLowerCase()})`,
      correct,
      options,
      explanation: `With “nous”, use “${correct}”. ${secondModule.verbs[i][4]} — ${secondModule.verbs[i][5]}`,
      category: "Je and nous",
    }),
  );
  secondModule.nouns.forEach(([one, many]) =>
    questions.push({
      prompt: `What is the plural of “${one}”?`,
      correct: many,
      options: [
        one,
        one.replace(/^un(e)? /, "les "),
        many.replace(/^des /, "un "),
      ],
      explanation: `${one} becomes ${many}. ${one === "un cours" ? "“Cours” already ends in s, so the noun stays the same." : "Change the article to “des” and add s to the noun."}`,
      category: "Plural nouns",
    }),
  );
  secondModule.nouns.forEach(([one, many]) =>
    questions.push({
      prompt: `What is the singular of “${many}”?`,
      correct: one,
      options: [
        many,
        one.replace(/^un(e)? /, "des "),
        one.replace(/^un(e)? /, "les "),
      ],
      explanation: `${many} becomes ${one}. Use the original singular article, “${one.split(" ")[0]}”.`,
      category: "Singular nouns",
    }),
  );
  return questions.map((q, i) => {
    const options = [
      ...new Set([
        ...q.options,
        ...secondModule.nouns.flatMap((n) => [n[0], n[1]]),
      ]),
    ]
      .filter((option) => option !== q.correct)
      .slice(0, 3);
    options.splice(i % 4, 0, q.correct);
    return { ...q, options };
  });
}
export function quizQuestions(id: number) {
  if (id === 2) return secondQuizQuestions();
  const groups = [
    firstModule.words.map(([fr, en]) => ({
      prompt: `What does “${fr}” mean?`,
      correct: en,
      explanation: `“${fr}” means “${en}”.`,
      category: "Vocabulary",
    })),
    firstModule.greetings.map(([fr, en, ,]) => ({
      prompt: `Choose the meaning of “${fr}”.`,
      correct: en,
      explanation: `“${fr}” means “${en}”. ${firstModule.greetings.find((g) => g[0] === fr)![2]}`,
      category: "Greetings",
    })),
    firstModule.numbers.map((fr, i) => ({
      prompt: `How do you say ${i + 1} in French?`,
      correct: fr,
      explanation: `${i + 1} is “${fr}” in French.`,
      category: "Numbers",
    })),
  ];
  return groups.flatMap((group) =>
    group.map((q, i) => {
      const distractors = group
        .filter((x) => x.correct !== q.correct)
        .slice(0, 3)
        .map((x) => x.correct);
      const options = [...distractors];
      options.splice(i % 4, 0, q.correct);
      return { ...q, options };
    }),
  );
}
