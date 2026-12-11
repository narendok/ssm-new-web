import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { askPortalAssistant } from "@/lib/ai-voice-assistant.functions";

type SpeechRecognitionResult = { transcript: string };
type SpeechRecognitionEvent = { results: ArrayLike<ArrayLike<SpeechRecognitionResult>> };
type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function speechRecognitionConstructor(): SpeechRecognitionConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
}

export function PortalVoiceAssistant() {
  const ask = useServerFn(askPortalAssistant);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    setRecognitionSupported(Boolean(speechRecognitionConstructor()));
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, []);

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Recognition = speechRecognitionConstructor();
    if (!Recognition) {
      setError("Voice typing is not supported by this browser. Type your question below instead.");
      return;
    }
    setError("");
    const recognition = new Recognition();
    recognition.lang = voiceLanguage;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join("");
      setMessage(transcript.slice(0, 3000));
    };
    recognition.onerror = () => {
      setListening(false);
      setError("Voice typing stopped. You can try again or type your question.");
    };
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
    } catch {
      setError(
        "Could not start the microphone. Check your browser permissions or type your question.",
      );
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitted = message.trim();
    if (!submitted || busy || listening) return;
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const result = await ask({ data: { message: submitted } });
      setAnswer(result.answer);
      setMessage("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The AI assistant could not respond just now.",
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleSpeech = () => {
    if (speaking) {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      return;
    }
    if (!answer || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(answer);
    utterance.lang = voiceLanguage;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const closeAssistant = () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
    setListening(false);
    setSpeaking(false);
    setOpen(false);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <section
          aria-label="SSM One AI voice assistant"
          className="flex h-[min(34rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <Sparkles className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Voice assist</h2>
                <p className="text-[11px] text-muted-foreground">Ask how to use SSM One</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close voice assist"
              onClick={closeAssistant}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            <div className="rounded-xl rounded-tl-sm bg-muted px-3 py-2.5 text-sm leading-relaxed">
              Hi! Ask me how to navigate the portal or understand a workflow. I can’t see your
              records or make changes.
            </div>
            {answer && (
              <div className="rounded-xl rounded-tl-sm border border-border bg-background px-3 py-2.5 text-sm leading-relaxed">
                <p className="whitespace-pre-wrap">{answer}</p>
                <button
                  type="button"
                  onClick={toggleSpeech}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  {speaking ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                  {speaking ? "Stop reading" : "Read aloud"}
                </button>
              </div>
            )}
            {busy && <p className="animate-pulse text-xs text-muted-foreground">Thinking…</p>}
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            )}
          </div>

          <form
            onSubmit={(event) => void submit(event)}
            className="space-y-2 border-t border-border p-3"
          >
            <label className="sr-only" htmlFor="portal-assistant-message">
              Your question
            </label>
            <textarea
              id="portal-assistant-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={3000}
              rows={2}
              placeholder="Type a question or use the mic…"
              className="max-h-28 min-h-16 w-full resize-y rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={!recognitionSupported}
                  aria-label={listening ? "Stop voice typing" : "Start voice typing"}
                  title={
                    recognitionSupported
                      ? listening
                        ? "Stop voice typing"
                        : "Start voice typing"
                      : "Voice typing is not supported in this browser"
                  }
                  className={`inline-flex size-9 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 ${listening ? "border-destructive/40 bg-destructive/10 text-destructive" : "text-foreground"}`}
                >
                  {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                </button>
                <select
                  value={voiceLanguage}
                  onChange={(event) => setVoiceLanguage(event.target.value)}
                  aria-label="Voice language"
                  className="h-9 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                >
                  <option value="en-IN">English</option>
                  <option value="hi-IN">हिन्दी</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!message.trim() || busy || listening}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="size-3.5" /> Send
              </button>
            </div>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Voice typing uses your browser’s speech service. Submitted text is sent to the
              configured AI service; don’t include confidential customer, employee, or project data.
            </p>
          </form>
        </section>
      )}
      <button
        type="button"
        onClick={() => (open ? closeAssistant() : setOpen(true))}
        aria-label={open ? "Close AI voice assist" : "Open AI voice assist"}
        aria-expanded={open}
        className="inline-flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-1 ring-primary/20 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {open ? <X className="size-5" /> : <Mic className="size-5" />}
      </button>
    </div>
  );
}
