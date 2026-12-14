import React, { useState, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { useCarePulse } from '../context/CarePulseContext';
import {
  buildScheduleSummary,
  getChronologicalDoses,
  isSpeechSynthesisSupported,
  processVoiceCommand,
  speakText,
  stopSpeaking,
} from '../utils/speech';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

export const VoiceAssistant: React.FC = () => {
  const {
    patient,
    medications,
    syncedPrescriptions,
    markDoseTaken,
    markSyncedDoseTaken,
    language,
    t,
  } = useCarePulse();

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [assistantReply, setAssistantReply] = useState(
    'Ready to assist. Tap "Start Voice", click "Read Aloud", or select a quick command below.'
  );
  const [manualInput, setManualInput] = useState('');

  const speechSupported = isSpeechSynthesisSupported();

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const patientNameRef = useRef(patient.name);
  const medsRef = useRef(medications);
  const syncedRef = useRef(syncedPrescriptions);
  const markDoseRef = useRef(markDoseTaken);
  const markSyncedDoseRef = useRef(markSyncedDoseTaken);

  useEffect(() => {
    patientNameRef.current = patient.name;
    medsRef.current = medications;
    syncedRef.current = syncedPrescriptions;
    markDoseRef.current = markDoseTaken;
    markSyncedDoseRef.current = markSyncedDoseTaken;
  }, [
    patient.name,
    medications,
    syncedPrescriptions,
    markDoseTaken,
    markSyncedDoseTaken,
  ]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
      stopSpeaking();
    };
  }, []);

  const speakResponse = (text: string) => {
    if (!speechSupported) return;
    setIsSpeaking(true);
    speakText(text, () => setIsSpeaking(false), language);
  };

  const handleReadScheduleAloud = () => {
    if (!speechSupported) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    const summary = buildScheduleSummary(
      medsRef.current,
      syncedRef.current,
      language,
      patientNameRef.current
    );
    setTranscript('');
    setAssistantReply(summary);
    speakResponse(summary);
  };

  const handleCommand = (text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    setTranscript(cleaned);
    const result = processVoiceCommand(
      cleaned,
      medsRef.current,
      markDoseRef.current,
      language,
      syncedRef.current,
      markSyncedDoseRef.current,
      patientNameRef.current
    );
    setAssistantReply(result.reply);
    speakResponse(result.reply);
  };

  const toggleListening = async () => {
    setMicError(null);

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);

    const SpeechRecognitionCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setMicError(
        'Voice recognition is not supported in this browser. Quick commands and text input below work without a microphone.'
      );
      return;
    }

    // Explicitly trigger browser microphone permission prompt if available
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        setIsListening(false);
        const errName = err instanceof DOMException ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setMicError(
            'Microphone access was denied. Allow microphone permissions in your browser, or use the quick commands and text input below.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setMicError(
            'No microphone device found. Connect a microphone or use the quick commands and text input below.'
          );
        } else {
          setMicError(
            'Could not access the microphone. You can still use the quick commands and text input below.'
          );
        }
        return;
      }
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang =
        language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-US';
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const resultText = event.results?.[0]?.[0]?.transcript ?? '';
        setIsListening(false);
        if (resultText.trim()) {
          handleCommand(resultText);
        } else {
          setMicError('Could not hear clearly. Please tap "Start Voice" and try again.');
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError(
            'Microphone access was denied. Please allow microphone permissions in your browser settings, or use the quick commands below.'
          );
        } else if (event.error === 'no-speech') {
          setMicError('No speech was detected. Tap "Start Voice" and speak clearly.');
        } else if (event.error === 'audio-capture') {
          setMicError(
            'No microphone audio was captured. Check your microphone connection or use the quick commands below.'
          );
        } else if (event.error === 'network') {
          setMicError(
            'Speech recognition requires an active network connection. Quick commands and text input below still work offline.'
          );
        } else if (event.error !== 'aborted') {
          setMicError(
            'Unable to process voice input. Please try again or type your command below.'
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      setTranscript('');
      setAssistantReply('Listening... speak now');
      recognition.start();
    } catch {
      setIsListening(false);
      setMicError(
        'Could not start voice recognition. Use the quick commands or type your command below.'
      );
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleCommand(manualInput);
    setManualInput('');
  };

  const chronologicalDoses = getChronologicalDoses(medications, syncedPrescriptions);
  const nextPendingMed =
    chronologicalDoses.find((d) => !d.taken) ?? chronologicalDoses[0];
  const quickMedName = nextPendingMed
    ? nextPendingMed.name.split(/[\s(]+/)[0]
    : 'Metformin';

  return (
    <section aria-label="MedAlert Voice Assistant" className="voice-assistant-card">
      <div className="voice-header">
        <div className="voice-title-group">
          <div className="voice-badge-icon">
            <Sparkles size={22} aria-hidden="true" />
          </div>
          <div>
            <h2>{t.voiceTitle}</h2>
            <p>{t.voiceSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={!speechSupported}
          onClick={handleReadScheduleAloud}
          title={
            speechSupported
              ? isSpeaking
                ? 'Stop reading aloud'
                : 'Read today’s schedule and medications aloud'
              : 'Voice not supported in this browser'
          }
          className={`btn-secondary-hc disabled:cursor-not-allowed disabled:opacity-50 ${
            isSpeaking ? '!border-sky-400 !bg-sky-600 !text-white' : ''
          }`}
          aria-pressed={isSpeaking}
          aria-label={isSpeaking ? 'Stop reading schedule aloud' : 'Read schedule aloud'}
        >
          {isSpeaking ? <Square size={18} /> : <Volume2 size={20} />}
          <span>{isSpeaking ? 'Stop Reading' : t.readAloud}</span>
        </button>
      </div>

      {micError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-400/50 bg-amber-950/50 px-3.5 py-2.5 text-sm text-amber-100"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>{micError}</span>
        </div>
      )}

      <div className="voice-body">
        <button
          type="button"
          onClick={() => void toggleListening()}
          className={`mic-button ${isListening ? 'listening' : ''}`}
          aria-pressed={isListening}
          aria-label={isListening ? 'Stop listening' : 'Start voice command'}
        >
          {isListening ? <MicOff size={28} /> : <Mic size={28} />}
          <span>{isListening ? 'Listening... speak now' : t.startVoice}</span>
        </button>

        <div className="voice-transcript-box" aria-live="polite">
          {transcript && (
            <p className="user-said">
              <strong>You:</strong> “{transcript}”
            </p>
          )}
          <p className="assistant-said">
            <strong>MedAlert:</strong> {assistantReply}
          </p>
        </div>
      </div>

      <div className="voice-quick-actions">
        <span className="quick-label">Quick commands:</span>
        <button
          type="button"
          className="chip-btn"
          onClick={() => handleCommand('What is my schedule?')}
        >
          “What is my schedule?”
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={() => handleCommand('I took my next dose')}
        >
          “I took my next dose”
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={() => handleCommand(`I took my ${quickMedName}`)}
        >
          “I took my {quickMedName}”
        </button>
      </div>

      <form onSubmit={handleManualSubmit} className="voice-manual-form">
        <label htmlFor="voice-text-input" className="sr-only">
          Type a command for the voice assistant
        </label>
        <input
          id="voice-text-input"
          type="text"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder={`Type a command (e.g., "I took my ${quickMedName}" or "What is my schedule?")...`}
          className="voice-input"
        />
        <button type="submit" className="btn-primary-hc">
          <Send size={18} />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
};
