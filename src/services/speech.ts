import * as Speech from "expo-speech";
export async function say(
  text: string,
  enabled: boolean,
  status: (s: string) => void,
) {
  await Speech.stop();
  if (!enabled) {
    status("Audio is off. You can enable it in Settings.");
    return;
  }
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const voice = voices.find((v) => v.language.startsWith("fr"));
    if (!voice) {
      status(
        "No French voice is installed. Add a French voice in device settings.",
      );
      return;
    }
    status("Listening…");
    Speech.speak(text, {
      language: "fr-FR",
      voice: voice.identifier,
      rate: 0.8,
      onDone: () => status("Your turn: say it aloud."),
      onError: () =>
        status("Audio unavailable. You can still read the examples."),
    });
  } catch {
    status("Audio unavailable. You can still read the examples.");
  }
}
export const stopSpeech = () => {
  void Speech.stop();
};
