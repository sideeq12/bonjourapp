import { firstModule, secondModule } from "./curriculum";
export function lessonContent(id: number, lesson: number) {
  let rows: string[][] = [];
  let intro = "",
    tip = "";
  if (id === 1) {
    if (lesson === 0) {
      rows = firstModule.words;
      intro =
        "Start with these five everyday words. Say each one aloud, then read it in a sentence.";
      tip =
        "Use “merci” when someone helps you. “Pardon” can apologize or politely get someone’s attention. “Un ami” means a male friend; “une amie” means a female friend.";
    }
    if (lesson === 1) {
      rows = firstModule.greetings;
      intro =
        "Learn how to greet someone and say goodbye. Notice when a phrase is formal or friendly.";
      tip =
        "— Bonjour !\n— Bonjour ! Ça va ?\n— Oui, merci. Et vous ?\n— Très bien. Au revoir !\n— À bientôt !\n\n“Ça va ?” asks “How are you?” and “Et vous ?” means “And you?” “Très bien” means “Very well.” These are bonus phrases; the quiz tests the five phrases above.";
    }
    if (lesson === 2) {
      rows = firstModule.numbers.map((x, i) => [x, String(i + 1)]);
      intro =
        "Read each number, listen if audio is available, then count aloud from one to ten.";
      tip =
        "Count five objects: un, deux, trois, quatre, cinq. Then count from six to ten: six, sept, huit, neuf, dix. Cover the French words and try again.";
    }
  } else {
    if (lesson === 0) {
      rows = secondModule.verbs.map((v) => v.slice(0, 4));
      intro =
        "An infinitive names an action: “manger” means “to eat”. In a sentence, the verb changes to match who does the action. Start with these five verbs and their “je” forms.";
      tip =
        "Say what you do: “Je mange”, “Je bois”, “Je vais”, “Je travaille”, “Je parle”. These present-tense forms can describe habits or what is happening now.";
    }
    if (lesson === 1) {
      rows = secondModule.nouns.map(([a, b, x, y]) => [a, x, b, y]);
      intro =
        "Singular means one; plural means more than one. For these nouns, “un” or “une” becomes “des”. Most written plurals add an “s”.";
      tip =
        "“Un” is masculine; “une” is feminine. Both become “des” for these plural nouns. With “the”, “le”, “la” and “l’” become “les”: le livre / les livres, la maison / les maisons.\n\nA noun already ending in “s” usually keeps the same spelling: un cours / des cours. The final plural “s” is usually silent; the article helps you hear the difference. Not all French plurals follow these patterns.";
    }
    if (lesson === 2) {
      rows = secondModule.verbs.map((v) => [v[2], v[3], v[4], v[5]]);
      intro =
        "“Je” means “I”: one person speaking. “Nous” means “we”: a group including the speaker. Change the verb as well as the subject. Learn each pair; “boire” and “aller” have irregular forms.";
      tip =
        "“Manger” becomes “nous mangeons”: keep the “e” to preserve the soft “g” sound. “Parler” becomes “nous parlons”; “travailler” becomes “nous travaillons”.\n\nTry these pairs aloud: Je bois / Nous buvons. Je vais / Nous allons. Then make a sentence about your day.";
    }
  }
  return { rows, intro, tip };
}
