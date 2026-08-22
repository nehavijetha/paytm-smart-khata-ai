import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronRight,
  ChevronLeft,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Bot,
  CheckCircle2,
  Send,
  AlertTriangle,
  Mic,
  QrCode,
  Delete,
  XCircle,
  Store,
  ScanLine,
  Loader2,
  Calendar,
  History,
  ArrowRight,
} from "lucide-react";

const initialCustomers = [
  {
    id: 1,
    name: "Ramesh Kumar",
    amount: 500,
    due: "Due yesterday",
    status: "Overdue",
    language: "English",
  },
  {
    id: 2,
    name: "Sita Traders",
    amount: 2000,
    due: "Due 2 days ago",
    status: "Overdue",
    language: "English",
  },
  {
    id: 3,
    name: "Lakshmi Stores",
    amount: 800,
    due: "Due today",
    status: "Due today",
    language: "Telugu",
  },
  {
    id: 4,
    name: "Anil Kumar",
    amount: 1200,
    due: "Due 3 days ago",
    status: "Overdue",
    language: "English",
  },
  {
    id: 5,
    name: "Sai General Store",
    amount: 1500,
    due: "Due tomorrow",
    status: "Due tomorrow",
    language: "Telugu",
  },
];

const SMART_KHATA_STORAGE_KEY = "smart-khata-demo-state-v1";

function parseExpectedDate(dateStr) {
  if (!dateStr) return null;
  const now = new Date();
  const lower = String(dateStr).trim().toLowerCase();

  if (lower === "today" || lower === "ఈ రోజు" || lower === "ఈరోజు") {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d;
  }
  if (lower === "tomorrow" || lower === "రేపు") {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(23, 59, 59, 999);
    return d;
  }

  // Check format like "30 August" or "30th August" or "30 Aug"
  const match = lower.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)/);
  if (match) {
    const day = parseInt(match[1], 10);
    const monthStr = match[2];
    const months = [
      "january",
      "february",
      "march",
      "april",
      "may",
      "june",
      "july",
      "august",
      "september",
      "october",
      "november",
      "december",
    ];
    const monthIdx = months.findIndex((m) =>
      m.startsWith(monthStr.slice(0, 3)),
    );
    if (monthIdx !== -1) {
      const year = now.getFullYear();
      const d = new Date(year, monthIdx, day, 23, 59, 59, 999);
      return d;
    }
  }

  const parsed = new Date(dateStr);
  if (!isNaN(parsed.getTime())) {
    parsed.setHours(23, 59, 59, 999);
    return parsed;
  }

  return null;
}

function isDateOverdue(dateStr) {
  const targetDate = parseExpectedDate(dateStr);
  if (!targetDate) return false;
  const now = new Date();
  return now.getTime() > targetDate.getTime();
}

function loadSmartKhataState() {
  try {
    const rawState = localStorage.getItem(SMART_KHATA_STORAGE_KEY);
    if (!rawState) return {};

    const state = JSON.parse(rawState);
    if (
      state?.version !== 1 ||
      !Array.isArray(state.customers) ||
      !state.customers.every(
        (customer) =>
          customer &&
          typeof customer.id === "number" &&
          typeof customer.name === "string" &&
          typeof customer.amount === "number" &&
          typeof customer.status === "string",
      )
    ) {
      return {};
    }

    // If expected payment date has passed and payment is not Paid, mark as Overdue
    const checkedCustomers = state.customers.map((customer) => {
      if (customer.status === "Promise to Pay" && customer.promisedDate) {
        if (isDateOverdue(customer.promisedDate)) {
          return {
            ...customer,
            status: "Overdue",
            due: `Overdue (promised ${customer.promisedDate})`,
          };
        }
      }
      return customer;
    });

    return {
      ...state,
      customers: checkedCustomers,
    };
  } catch (error) {
    console.warn("Could not restore Smart Khata demo data.", error);
    return {};
  }
}

function getRestoredAgentStage(stage) {
  // Never restore an in-progress speaking/processing state after a refresh.
  return ["ready", "response", "link-sent"].includes(stage) ? stage : "ready";
}

const LANGUAGE_CODES = { English: "en-IN", Telugu: "te-IN" };

const INTENT_META = {
  promise_to_pay: {
    label: "PROMISE TO PAY",
    desc: "Customer has committed to a payment date.",
  },
  unable_to_pay: {
    label: "UNABLE TO PAY",
    desc: "Ask for a realistic payment date before closing the conversation.",
  },
  needs_time: {
    label: "NEEDS MORE TIME",
    desc: "Record the requested extension and follow up on the promised date.",
  },
  dispute: {
    label: "PAYMENT DISPUTE",
    desc: "Escalate the account for merchant verification.",
  },
  callback: {
    label: "CALLBACK REQUESTED",
    desc: "Schedule a callback at the customer's preferred time.",
  },
  payment_details: {
    label: "PAYMENT DETAILS REQUESTED",
    desc: "Share the due amount and payment link.",
  },
  unclear: {
    label: "UNCLEAR RESPONSE",
    desc: "Ask one clear question to establish a payment commitment.",
  },
};

function formatCurrency(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function formatPaymentDate(date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
  }).format(date);
}

function dateAfterDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatPaymentDate(date);
}

function extractPaymentDate(text) {
  const t = text.toLowerCase();
  if (/\b(today)\b|ఈ ?రోజు/.test(t)) return "today";
  if (/\b(tomorrow)\b|రేపు/.test(t)) return dateAfterDays(1);

  const daysMatch = t.match(/\b(\d{1,2})\s*(days?|రోజులు)\b/);
  if (daysMatch) return dateAfterDays(Number(daysMatch[1]));

  const namedDate = t.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/,
  );
  if (namedDate) {
    const day = namedDate[1];
    const monthRaw = namedDate[2];
    const monthsFull = {
      jan: "January",
      feb: "February",
      mar: "March",
      apr: "April",
      may: "May",
      jun: "June",
      jul: "July",
      aug: "August",
      sep: "September",
      oct: "October",
      nov: "November",
      dec: "December",
    };
    const fullMonth = monthsFull[monthRaw.slice(0, 3)] || monthRaw;
    return `${day} ${fullMonth}`;
  }

  const dateWord = t.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:date|తేదీ|తేదీన)\b/,
  );
  return dateWord ? `${dateWord[1]}th` : null;
}

function extractPaymentAmount(text) {
  const amountMatch = text.match(
    /(?:₹|rs\.?|rupees?|రూ\.?|రూపాయలు)\s*(\d[\d,]*)/i,
  );
  return amountMatch ? Number(amountMatch[1].replaceAll(",", "")) : null;
}

function understandCustomerResponse(transcript) {
  const text = transcript.toLowerCase();
  const paymentDate = extractPaymentDate(transcript);
  const paymentAmount = extractPaymentAmount(transcript);
  const result = {
    intent: "unclear",
    paymentDate,
    paymentAmount,
    confidence: 0.45,
    nextAction: "Ask for a clear payment date",
    reasonForDelay: null,
    callbackRequested: false,
  };

  if (
    /already paid|payment.*wrong|wrong.*payment|dispute|fraud|issue|చెల్లించాను|చెల్లింపు.*తప్పు|తప్పు.*చెల్లింపు/.test(
      text,
    )
  ) {
    return {
      ...result,
      intent: "dispute",
      confidence: 0.96,
      nextAction: "Escalate to merchant for verification",
    };
  }
  if (
    /callback|call me later|call.*later|busy|meeting|తర్వాత కాల్|మళ్ళీ కాల్|బిజీ/.test(
      text,
    )
  ) {
    return {
      ...result,
      intent: "callback",
      confidence: 0.92,
      nextAction: "Schedule callback",
      callbackRequested: true,
    };
  }
  if (
    /send.*payment.*link|payment.*link|how much|amount|statement|payment details|how.*pay|upi|లింక్ పంప|ఎంత చెల్లించ|చెల్లింపు వివరాలు/.test(
      text,
    )
  ) {
    return {
      ...result,
      intent: "payment_details",
      confidence: 0.9,
      nextAction: "Share payment details and link",
    };
  }
  if (
    /cannot pay|can't pay|unable to pay|no money|don't have.*money|financial problem|ఇప్పుడు చెల్లించలేను|డబ్బు లేదు|చెల్లించలేను/.test(
      text,
    )
  ) {
    return {
      ...result,
      intent: "unable_to_pay",
      confidence: 0.94,
      nextAction: paymentDate
        ? "Record promise to pay"
        : "Ask for a realistic payment date",
      reasonForDelay: "Financial difficulty",
    };
  }
  if (
    /need more time|need.*days|more time|next week|కొంత సమయం|రోజులు కావాలి|మరింత సమయం|వచ్చే వారం/.test(
      text,
    )
  ) {
    return {
      ...result,
      intent: "needs_time",
      confidence: paymentDate ? 0.93 : 0.82,
      nextAction: paymentDate
        ? "Record promise to pay"
        : "Ask for a specific payment date",
      reasonForDelay: "Requested more time",
    };
  }
  if (
    /i will pay|i'll pay|will make.*payment|pay today|pay tomorrow|make.*payment|చెల్లిస్తాను|చెల్లింపు చేస్తాను|ఈ ?రోజు చెల్లిస్తాను|రేపు చెల్లిస్తాను/.test(
      text,
    ) ||
    paymentDate
  ) {
    return {
      ...result,
      intent: "promise_to_pay",
      confidence: paymentDate ? 0.95 : 0.82,
      nextAction: paymentDate ? "Record promise to pay" : "Send payment link",
    };
  }

  return result;
}

function createAgentReply(result, customer, language) {
  const name = customer.name.split(" ")[0];
  const amount = formatCurrency(customer.amount);
  const date = result.paymentDate;

  const englishReplies = {
    promise_to_pay: date
      ? `Thank you, ${name}. I have noted your payment commitment for ${date}. Could you also share an approximate time so we can follow up for confirmation?`
      : `Thank you, ${name}. I will send a secure payment link for ${amount}. We will receive confirmation once the payment is complete.`,
    unable_to_pay: date
      ? `I understand, ${name}. I have noted your situation and recorded your payment commitment for ${date}.`
      : `I understand, ${name}. What is a realistic date for you to make the payment? I can record that date and schedule the follow-up.`,
    needs_time: date
      ? `Thank you, ${name}. I have recorded your payment commitment for ${date}. We will follow up then for payment confirmation.`
      : `Understood, ${name}. How many more days do you need? Please share a specific payment date so I can record the commitment.`,
    dispute: `I understand, ${name}. I am escalating this payment concern to the merchant for verification. We will not repeat the payment request until the verification is complete.`,
    callback: `Certainly, ${name}. I have noted your callback request. What time would be convenient for you?`,
    payment_details: `${name}, your outstanding amount is ${amount}. I will share the payment details and a secure payment link.`,
    unclear: `${name}, I did not fully understand your response. Can you pay today, or would you like to share a convenient payment date?`,
  };

  if (language === "Telugu") {
    const teluguReplies = {
      promise_to_pay: date
        ? `${name} గారు, మీరు ${date}న చెల్లిస్తానని చెప్పారు. చెల్లింపు నిర్ధారణ కోసం సుమారు సమయం కూడా చెప్పండి.`
        : `${name} గారు, ${amount} కోసం సురక్షిత చెల్లింపు లింక్ పంపిస్తాము. చెల్లింపు పూర్తయిన తర్వాత నిర్ధారణ వస్తుంది.`,
      unable_to_pay: date
        ? `${name} గారు, మీ పరిస్థితిని నమోదు చేశాము. ${date} చెల్లింపు వాగ్దానాన్ని రికార్డ్ చేస్తున్నాము.`
        : `${name} గారు, మీ పరిస్థితి మాకు అర్థమైంది. మీరు చెల్లించగలిగే వాస్తవమైన తేదీ చెప్పండి; దానిని నమోదు చేస్తాము.`,
      needs_time: date
        ? `${name} గారు, ${date} చెల్లింపు వాగ్దానాన్ని నమోదు చేశాము. ఆ రోజు చెల్లింపు నిర్ధారణ కోసం ఫాలో అప్ చేస్తాము.`
        : `${name} గారు, మీకు ఇంకా ఎన్ని రోజులు కావాలి? దయచేసి ఒక నిర్దిష్ట చెల్లింపు తేదీ చెప్పండి.`,
      dispute: `${name} గారు, మీ చెల్లింపు సమస్యను వ్యాపారి ధృవీకరణ కోసం ఎస్కలేట్ చేస్తున్నాము. ధృవీకరణ పూర్తయ్యే వరకు మళ్లీ చెల్లింపు అభ్యర్థన చేయము.`,
      callback: `${name} గారు, మీ కాల్‌బ్యాక్ అభ్యర్థనను నమోదు చేశాము. మీకు అనుకూలమైన సమయం చెప్పండి.`,
      payment_details: `${name} గారు, మీ బకాయి మొత్తం ${amount}. చెల్లింపు వివరాలు మరియు సురక్షిత చెల్లింపు లింక్ పంపిస్తాము.`,
      unclear: `${name} గారు, మీ సమాధానం పూర్తిగా అర్థం కాలేదు. మీరు ఈ రోజు చెల్లించగలరా, లేదా అనుకూలమైన చెల్లింపు తేదీ చెప్పగలరా?`,
    };
    return teluguReplies[result.intent];
  }

  return englishReplies[result.intent];
}

function createOpeningPrompt(customer, previousPromiseDate = null) {
  const name = customer.name.split(" ")[0];
  const amount = formatCurrency(customer.amount);

  if (previousPromiseDate) {
    return customer.language === "Telugu"
      ? `${name} గారు, నమస్కారం. మన మునుపటి సంభాషణలో మీరు ${previousPromiseDate}న చెల్లింపు చేస్తానని చెప్పారు. ప్రస్తుత పరిస్థితిని ధృవీకరించగలరా?`
      : `Hi ${name}, during our previous conversation you mentioned that you would make the payment on ${previousPromiseDate}. Could you please confirm the current status?`;
  }

  return customer.language === "Telugu"
    ? `${customer.name} గారు, మీ ${amount} చెల్లింపు బకాయిగా ఉంది. మీరు ఎప్పుడు చెల్లించగలరు?`
    : `Hello ${customer.name}. Your payment of ${amount} is pending. When will you be able to make the payment?`;
}

// Try browser SpeechRecognition first
async function recordWithWebSpeech(languageCode) {
  const SpeechRecognitionImpl =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognitionImpl) {
    return { text: "", error: "unsupported" };
  }

  return new Promise((resolve) => {
    const recognition = new SpeechRecognitionImpl();
    recognition.lang = languageCode;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    let settled = false;
    const finish = (text, error) => {
      if (settled) return;
      settled = true;
      try {
        recognition.stop();
      } catch (_err) {
        // already stopped, ignore
      }
      resolve({ text, error });
    };

    recognition.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim() || "";
      finish(text, text ? null : "no-speech");
    };

    recognition.onerror = (event) => {
      console.warn("SpeechRecognition error:", event.error);
      finish("", event.error || "unknown");
    };

    recognition.onend = () => {
      finish("", "no-speech");
    };

    try {
      recognition.start();
    } catch (err) {
      console.warn("SpeechRecognition failed to start:", err);
      finish("", "start-failed");
    }
  });
}

// Record microphone audio using MediaRecorder
async function recordAudioWithMediaRecorder(durationMs = 4500) {
  if (
    !navigator?.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === "undefined"
  ) {
    return { blob: null, error: "unsupported" };
  }

  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    console.warn("Microphone access failed for MediaRecorder:", err);
    return {
      blob: null,
      error: err.name === "NotAllowedError" ? "not-allowed" : "start-failed",
    };
  }

  return new Promise((resolve) => {
    try {
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";

      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      const audioChunks = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };

      const cleanupTracks = () => {
        if (stream) {
          stream.getTracks().forEach((track) => track.stop());
        }
      };

      mediaRecorder.onstop = () => {
        cleanupTracks();
        const recordedBlob = new Blob(audioChunks, {
          type: mediaRecorder.mimeType || mimeType || "audio/webm",
        });
        resolve({ blob: recordedBlob, error: null });
      };

      mediaRecorder.onerror = (event) => {
        cleanupTracks();
        console.error("MediaRecorder error:", event.error);
        resolve({ blob: null, error: "recorder-error" });
      };

      mediaRecorder.start();

      setTimeout(() => {
        if (mediaRecorder.state !== "inactive") {
          try {
            mediaRecorder.stop();
          } catch (_e) {
            cleanupTracks();
          }
        }
      }, durationMs);
    } catch (err) {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      console.error("Failed to start MediaRecorder:", err);
      resolve({ blob: null, error: "start-failed" });
    }
  });
}

// Transcribe audio using backend POST /api/stt (Sarvam)
async function transcribeViaSarvam(audioBlob, languageCode) {
  try {
    const formData = new FormData();
    const ext = audioBlob.type.includes("mp4") ? "mp4" : "webm";
    formData.append("audio", audioBlob, `speech.${ext}`);
    formData.append("language_code", languageCode);

    const res = await fetch("/api/stt", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      throw new Error(`STT server returned status ${res.status}`);
    }

    const data = await res.json();
    if (data.success && data.transcript?.trim()) {
      return { text: data.transcript.trim(), error: null };
    }
    return { text: "", error: "no-speech" };
  } catch (err) {
    console.error("Sarvam STT fallback error:", err);
    return { text: "", error: "stt-failed" };
  }
}

// Master STT handler: Try Web Speech API first; fall back seamlessly to MediaRecorder + Sarvam STT
async function recordAndTranscribe(languageCode, onStatusChange) {
  // 1. First attempt: Web Speech API
  onStatusChange?.("listening-webspeech");
  const webSpeechResult = await recordWithWebSpeech(languageCode);

  if (webSpeechResult.text) {
    return { text: webSpeechResult.text, source: "webspeech", error: null };
  }

  // If user explicitly denied microphone permission, don't re-prompt
  if (webSpeechResult.error === "not-allowed") {
    return { text: "", source: "webspeech", error: "not-allowed" };
  }

  // 2. Fallback attempt: MediaRecorder + Sarvam STT
  console.log(
    "Web Speech API did not return text. Falling back to Sarvam STT...",
    webSpeechResult.error,
  );
  onStatusChange?.("listening-sarvam");

  const { blob, error: recordError } = await recordAudioWithMediaRecorder(4500);

  if (recordError || !blob || blob.size === 0) {
    return { text: "", source: "sarvam", error: recordError || "no-speech" };
  }

  onStatusChange?.("transcribing-sarvam");
  const sarvamResult = await transcribeViaSarvam(blob, languageCode);

  if (sarvamResult.text) {
    return { text: sarvamResult.text, source: "sarvam", error: null };
  }

  return {
    text: "",
    source: "sarvam",
    error: sarvamResult.error || "no-speech",
  };
}

function getAudioPayload(audio) {
  if (typeof audio === "string") return { data: audio, mimeType: "" };

  if (audio && typeof audio === "object") {
    return {
      data: audio.audio || audio.data || audio.audio_data || "",
      mimeType: audio.mime_type || audio.mimeType || audio.content_type || "",
    };
  }

  return { data: "", mimeType: "" };
}

function detectAudioMimeType(bytes, advertisedMimeType) {
  if (advertisedMimeType) return advertisedMimeType;
  const header = String.fromCharCode(...bytes.slice(0, 12));

  if (header.startsWith("RIFF") && header.slice(8, 12) === "WAVE") {
    return "audio/wav";
  }
  if (header.startsWith("OggS")) return "audio/ogg";
  if (header.startsWith("ID3") || (bytes[0] === 0xff && bytes[1] === 0xfb)) {
    return "audio/mpeg";
  }
  if (header.slice(4, 8) === "ftyp") return "audio/mp4";

  throw new Error("Could not determine the audio format returned by TTS");
}

function createAudioSource(audio) {
  const { data, mimeType } = getAudioPayload(audio);
  if (typeof data !== "string" || !data) {
    throw new Error("TTS response contains no playable audio data");
  }

  console.log("TTS audio data type:", typeof data);
  console.log("TTS audio data length:", data.length);

  if (data.startsWith("data:")) {
    return { source: data, objectUrl: "" };
  }

  const base64 = data.replace(/^data:[^;]+;base64,/, "");
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const detectedMimeType = detectAudioMimeType(bytes, mimeType);
  const blob = new Blob([bytes], { type: detectedMimeType });

  return { source: URL.createObjectURL(blob), objectUrl: true };
}

async function speak(text, languageCode) {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: languageCode }),
    });
    if (!res.ok) {
      throw new Error(`TTS request failed with status ${res.status}`);
    }
    const data = await res.json();
    console.log("TTS response:", data);

    if (data?.audios?.[0]) {
      const { source, objectUrl } = createAudioSource(data.audios[0]);
      const audio = new Audio(source);
      const cleanup = () => {
        if (objectUrl) URL.revokeObjectURL(source);
      };

      audio.addEventListener("play", () => console.log("TTS playback started"));
      audio.addEventListener("ended", () => {
        console.log("TTS playback ended");
        cleanup();
      });
      audio.addEventListener("error", () => {
        console.error("TTS playback error", audio.error);
        cleanup();
      });

      try {
        await audio.play();
        return true;
      } catch (playbackError) {
        console.error("TTS playback error", playbackError);
        cleanup();
        return false;
      }
    }
    throw new Error("TTS response did not include audio");
  } catch (err) {
    console.error("TTS failed", err);
    return false;
  }
}

const MIC_ERROR_MESSAGES = {
  unsupported:
    "Voice input is not supported on this browser. Try Chrome/Edge or use the demo response.",
  "not-allowed":
    "Microphone access was blocked. Allow mic permission or use the demo response.",
  "no-speech":
    "Didn't catch that — no speech detected. Try again or use the demo response.",
  "start-failed":
    "Couldn't start the microphone. Try again or use the demo response.",
  "stt-failed":
    "Voice transcription failed. Try again or use the demo response.",
  default: "Voice input failed. Try again or use the demo response.",
};

function Toggle({ enabled, onChange, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      aria-label={enabled ? "Disable setting" : "Enable setting"}
      className={`relative h-7 w-12 rounded-full transition ${enabled ? "bg-[#00baf2]" : "bg-slate-300"} ${
        disabled ? "cursor-not-allowed opacity-50" : ""
      }`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${enabled ? "left-6" : "left-1"}`}
      />
    </button>
  );
}

// Small shared shell so every new screen looks consistent with the rest of the app
function PhoneShell({ title, subtitle, onBack, children }) {
  return (
    <main className="h-screen bg-slate-100 p-4">
      <div className="mx-auto h-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-lg">
        <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-full p-2 text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft size={22} />
            </button>
          )}
          <div>
            <p className="text-sm text-slate-500">{subtitle}</p>
            <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          </div>
        </header>
        <section className="p-5">{children}</section>
      </div>
    </main>
  );
}

function App() {
  const [persistedState] = useState(loadSmartKhataState);
  const [screen, setScreen] = useState(() => {
    if (persistedState.screen === "agent" && !persistedState.selectedCustomer) {
      return "dashboard";
    }
    return persistedState.screen || "qr-scan";
  });
  const [customers, setCustomers] = useState(
    () => persistedState.customers || initialCustomers,
  );
  const [customerFollowUps, setCustomerFollowUps] = useState(
    () => persistedState.customerFollowUps || {},
  );
  const [allowCredit, setAllowCredit] = useState(
    () => persistedState.allowCredit ?? true,
  );
  const [aiFollowup, setAiFollowup] = useState(
    () => persistedState.aiFollowup ?? true,
  );
  const [selectedCustomer, setSelectedCustomer] = useState(() => {
    if (!persistedState.selectedCustomer) return null;
    const customerList = persistedState.customers || initialCustomers;
    return (
      customerList.find(
        (customer) => customer.id === persistedState.selectedCustomer.id,
      ) || null
    );
  });

  const initialSelectedFollowUp =
    selectedCustomer && persistedState.customerFollowUps?.[selectedCustomer.id]
      ? persistedState.customerFollowUps[selectedCustomer.id]?.latest ||
        persistedState.customerFollowUps[selectedCustomer.id]
      : null;

  const [agentStage, setAgentStage] = useState(() => {
    if (initialSelectedFollowUp?.agentStage) {
      return getRestoredAgentStage(initialSelectedFollowUp.agentStage);
    }
    return getRestoredAgentStage(persistedState.agentStage);
  });
  const [transcript, setTranscript] = useState(
    () =>
      initialSelectedFollowUp?.transcript ||
      (persistedState.selectedCustomer ? persistedState.transcript || "" : ""),
  );
  const [intent, setIntent] = useState(
    () =>
      initialSelectedFollowUp?.intent ||
      (persistedState.selectedCustomer ? persistedState.intent || null : null),
  );
  const [conversationResult, setConversationResult] = useState(
    () =>
      initialSelectedFollowUp?.conversationResult ||
      (persistedState.selectedCustomer
        ? persistedState.conversationResult || null
        : null),
  );
  const [agentReply, setAgentReply] = useState(
    () =>
      initialSelectedFollowUp?.agentReply ||
      (persistedState.selectedCustomer ? persistedState.agentReply || "" : ""),
  );
  const [recording, setRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState(""); // "" | "listening-webspeech" | "listening-sarvam" | "transcribing-sarvam"
  const isCapturingRef = useRef(false);
  const [micError, setMicError] = useState("");
  const [recoveredAmount, setRecoveredAmount] = useState(
    () => persistedState.recoveredAmount || 0,
  );
  const [followUpHistory, setFollowUpHistory] = useState(
    () => persistedState.followUpHistory || [],
  );
  const [promiseToPayDate, setPromiseToPayDate] = useState(
    () =>
      initialSelectedFollowUp?.promiseToPayDate ||
      (persistedState.selectedCustomer
        ? persistedState.promiseToPayDate || null
        : null),
  );
  const [nextAction, setNextAction] = useState(
    () =>
      initialSelectedFollowUp?.nextAction ||
      (persistedState.selectedCustomer ? persistedState.nextAction || "" : ""),
  );
  const [paymentLinkGenerated, setPaymentLinkGenerated] = useState(
    () =>
      initialSelectedFollowUp?.paymentLinkGenerated ??
      (persistedState.selectedCustomer
        ? persistedState.paymentLinkGenerated || false
        : false),
  );

  // ---- New: checkout / credit-request flow state ----
  const [checkoutAmount, setCheckoutAmount] = useState(500);
  const [requestName, setRequestName] = useState("");
  const [requestLanguage, setRequestLanguage] = useState("English");
  const [pendingRequest, setPendingRequest] = useState(null); // { name, amount, language }
  const [lastAddedCustomer, setLastAddedCustomer] = useState(null);

  useEffect(() => {
    const stateToPersist = {
      version: 1,
      screen,
      customers,
      customerFollowUps,
      allowCredit,
      aiFollowup,
      selectedCustomer,
      agentStage: getRestoredAgentStage(agentStage),
      transcript,
      intent,
      conversationResult,
      agentReply,
      recoveredAmount,
      followUpHistory,
      promiseToPayDate,
      nextAction,
      paymentLinkGenerated,
    };

    try {
      localStorage.setItem(
        SMART_KHATA_STORAGE_KEY,
        JSON.stringify(stateToPersist),
      );
    } catch (error) {
      console.warn("Could not save Smart Khata demo data.", error);
    }
  }, [
    agentReply,
    agentStage,
    aiFollowup,
    allowCredit,
    conversationResult,
    customerFollowUps,
    customers,
    followUpHistory,
    intent,
    nextAction,
    paymentLinkGenerated,
    promiseToPayDate,
    recoveredAmount,
    screen,
    selectedCustomer,
    transcript,
  ]);

  const totalOutstanding = customers
    .filter((c) => c.status !== "Paid")
    .reduce((total, c) => total + c.amount, 0);

  const overdueAmount = customers
    .filter((c) => c.status === "Overdue")
    .reduce((total, c) => total + c.amount, 0);

  const overdueCustomers = customers.filter(
    (c) => c.status === "Overdue" || c.status === "Promise to Pay",
  );

  const recordConversation = (customer, responseText, result, reply) => {
    const paymentDate = result.paymentDate || null;
    const action = result.nextAction || "";

    setPromiseToPayDate(paymentDate);
    setNextAction(action);

    // 1. If promise to pay / new payment date detected, update customer object
    if (paymentDate) {
      const updatedDueText = `Due on ${paymentDate}`;
      const updatedStatus = "Promise to Pay";

      setCustomers((prevCustomers) =>
        prevCustomers.map((c) =>
          c.id === customer.id
            ? {
                ...c,
                status: updatedStatus,
                due: updatedDueText,
                promisedDate: paymentDate,
              }
            : c,
        ),
      );

      setSelectedCustomer((prev) =>
        prev && prev.id === customer.id
          ? {
              ...prev,
              status: updatedStatus,
              due: updatedDueText,
              promisedDate: paymentDate,
            }
          : prev,
      );
    } else if (result.intent === "dispute") {
      setCustomers((prevCustomers) =>
        prevCustomers.map((c) =>
          c.id === customer.id
            ? {
                ...c,
                status: "Disputed",
                due: "Escalated for verification",
              }
            : c,
        ),
      );
      setSelectedCustomer((prev) =>
        prev && prev.id === customer.id
          ? {
              ...prev,
              status: "Disputed",
              due: "Escalated for verification",
            }
          : prev,
      );
    } else if (result.intent === "callback") {
      setCustomers((prevCustomers) =>
        prevCustomers.map((c) =>
          c.id === customer.id
            ? {
                ...c,
                status: "Callback",
                due: "Callback requested",
              }
            : c,
        ),
      );
      setSelectedCustomer((prev) =>
        prev && prev.id === customer.id
          ? {
              ...prev,
              status: "Callback",
              due: "Callback requested",
            }
          : prev,
      );
    }

    const newHistoryItem = {
      id: `${Date.now()}-${customer.id}`,
      customerId: customer.id,
      timestamp: new Date().toISOString(),
      transcript: responseText,
      intent: result.intent,
      agentReply: reply,
      paymentDate: paymentDate,
      paymentAmount: result.paymentAmount || null,
      nextAction: action,
      reasonForDelay: result.reasonForDelay || null,
      callbackRequested: Boolean(result.callbackRequested),
      confidence: result.confidence || 0.8,
      status: paymentDate
        ? "Promise to Pay"
        : result.intent === "dispute"
          ? "Disputed"
          : "Followed Up",
    };

    const latestFollowUp = {
      customerId: customer.id,
      transcript: responseText,
      intent: result.intent,
      conversationResult: result,
      agentReply: reply,
      promiseToPayDate: paymentDate,
      paymentAmount: result.paymentAmount || null,
      nextAction: action,
      reasonForDelay: result.reasonForDelay || null,
      callbackRequested: Boolean(result.callbackRequested),
      confidence: result.confidence || 0.8,
      lastFollowUpAt: new Date().toISOString(),
      agentStage: "response",
      paymentLinkGenerated: false,
    };

    setCustomerFollowUps((prev) => {
      const existing = prev[customer.id] || {};
      const existingHistory = Array.isArray(existing.history)
        ? existing.history
        : existing.transcript
          ? [
              {
                id: `legacy-${customer.id}`,
                customerId: customer.id,
                timestamp:
                  existing.lastFollowUpAt ||
                  existing.completedAt ||
                  new Date().toISOString(),
                transcript: existing.transcript,
                intent: existing.intent,
                agentReply: existing.agentReply,
                paymentDate: existing.promiseToPayDate,
                paymentAmount: existing.paymentAmount,
                nextAction: existing.nextAction,
                status: existing.promiseToPayDate
                  ? "Promise to Pay"
                  : "Followed Up",
              },
            ]
          : [];

      return {
        ...prev,
        [customer.id]: {
          history: [...existingHistory, newHistoryItem],
          latest: latestFollowUp,
        },
      };
    });

    setFollowUpHistory((history) =>
      [
        ...history,
        {
          ...newHistoryItem,
          customerName: customer.name,
          completedAt: newHistoryItem.timestamp,
        },
      ].slice(-50),
    );
  };

  const resetDemoData = () => {
    try {
      localStorage.removeItem(SMART_KHATA_STORAGE_KEY);
    } catch (error) {
      console.warn("Could not clear Smart Khata demo data.", error);
    }
    setScreen("qr-scan");
    setCustomers(initialCustomers);
    setCustomerFollowUps({});
    setAllowCredit(true);
    setAiFollowup(true);
    setSelectedCustomer(null);
    setAgentStage("ready");
    setTranscript("");
    setIntent(null);
    setConversationResult(null);
    setAgentReply("");
    setRecoveredAmount(0);
    setFollowUpHistory([]);
    setPromiseToPayDate(null);
    setNextAction("");
    setPaymentLinkGenerated(false);
    setCheckoutAmount(500);
    setRequestName("");
    setRequestLanguage("English");
    setPendingRequest(null);
    setLastAddedCustomer(null);
  };

  const handleFollowUp = (customer) => {
    if (!aiFollowup) {
      alert("AI follow-up is currently disabled in Smart Khata settings.");
      return;
    }

    const followUpData = customerFollowUps[customer.id];
    const latestFollowUp = followUpData?.latest || followUpData;

    setSelectedCustomer(customer);
    if (latestFollowUp) {
      setAgentStage(getRestoredAgentStage(latestFollowUp.agentStage));
      setTranscript(latestFollowUp.transcript || "");
      setIntent(latestFollowUp.intent || null);
      setConversationResult(latestFollowUp.conversationResult || null);
      setAgentReply(latestFollowUp.agentReply || "");
      setPromiseToPayDate(latestFollowUp.promiseToPayDate || null);
      setNextAction(latestFollowUp.nextAction || "");
      setPaymentLinkGenerated(latestFollowUp.paymentLinkGenerated || false);
    } else {
      setAgentStage("ready");
      setTranscript("");
      setIntent(null);
      setConversationResult(null);
      setAgentReply("");
      setPromiseToPayDate(null);
      setNextAction("");
      setPaymentLinkGenerated(false);
    }
    setMicError("");
    setScreen("agent");
  };

  const continueFollowUp = () => {
    setAgentStage("ready");
    setTranscript("");
    setIntent(null);
    setConversationResult(null);
    setAgentReply("");
    setPaymentLinkGenerated(false);
    setMicError("");
  };

  const startAgent = async () => {
    if (!selectedCustomer) return;

    setAgentStage("started");
    const languageCode = LANGUAGE_CODES[selectedCustomer.language] || "en-IN";
    const previousPromiseDate =
      selectedCustomer.promisedDate || promiseToPayDate || null;

    try {
      const response = await fetch("/api/ai-followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: selectedCustomer.name,
          amount: selectedCustomer.amount,
          languageCode,
          previousPromiseDate,
        }),
      });
      if (!response.ok) {
        throw new Error(
          `AI follow-up request failed with status ${response.status}`,
        );
      }

      const data = await response.json();
      if (!data?.text) {
        throw new Error("AI follow-up response did not include text");
      }

      await speak(data.text, languageCode);
    } catch (err) {
      console.error("AI follow-up failed", err);
    }
  };

  const captureRealResponse = async () => {
    if (isCapturingRef.current) return;
    isCapturingRef.current = true;
    setRecording(true);
    setRecordingStatus("listening-webspeech");
    setMicError("");
    const languageCode = LANGUAGE_CODES[selectedCustomer.language] || "en-IN";

    try {
      const { text, error } = await recordAndTranscribe(
        languageCode,
        (status) => setRecordingStatus(status),
      );

      if (!text) {
        if (error === "no-speech") {
          const detectedResult = understandCustomerResponse("");
          const reply = createAgentReply(
            detectedResult,
            selectedCustomer,
            selectedCustomer.language,
          );
          setTranscript("No response detected");
          setIntent(detectedResult.intent);
          setConversationResult(detectedResult);
          setAgentReply(reply);
          recordConversation(
            selectedCustomer,
            "No response detected",
            detectedResult,
            reply,
          );
          setAgentStage("response");
          speak(reply, languageCode);
          return;
        }
        setMicError(MIC_ERROR_MESSAGES[error] || MIC_ERROR_MESSAGES.default);
        return;
      }

      const detectedResult = understandCustomerResponse(text);
      const reply = createAgentReply(
        detectedResult,
        selectedCustomer,
        selectedCustomer.language,
      );
      setTranscript(text);
      setIntent(detectedResult.intent);
      setConversationResult(detectedResult);
      setAgentReply(reply);
      recordConversation(selectedCustomer, text, detectedResult, reply);
      setAgentStage("response");

      speak(reply, languageCode);
    } finally {
      setRecording(false);
      setRecordingStatus("");
      isCapturingRef.current = false;
    }
  };

  const simulateCustomerResponse = async () => {
    const demoTranscript =
      selectedCustomer.language === "Telugu"
        ? "నేను రేపు చెల్లిస్తాను."
        : "I will pay tomorrow.";
    const detectedResult = understandCustomerResponse(demoTranscript);
    const reply = createAgentReply(
      detectedResult,
      selectedCustomer,
      selectedCustomer.language,
    );
    setTranscript(demoTranscript);
    setIntent(detectedResult.intent);
    setConversationResult(detectedResult);
    setAgentReply(reply);
    recordConversation(selectedCustomer, demoTranscript, detectedResult, reply);
    setAgentStage("response");
    const languageCode = LANGUAGE_CODES[selectedCustomer.language] || "en-IN";
    await speak(reply, languageCode);
  };

  const sendPaymentLink = () => {
    setPaymentLinkGenerated(true);
    setAgentStage("link-sent");
  };

  const completePayment = () => {
    if (!selectedCustomer) return;
    setRecoveredAmount((prev) => prev + selectedCustomer.amount);

    const paidCustomer = {
      ...selectedCustomer,
      amount: 0,
      status: "Paid",
      due: "Payment received",
      promisedDate: null,
    };

    setSelectedCustomer(paidCustomer);
    setCustomers((current) =>
      current.map((c) => (c.id === selectedCustomer.id ? paidCustomer : c)),
    );

    // Save Paid status in follow-up history
    const newHistoryItem = {
      id: `${Date.now()}-${selectedCustomer.id}`,
      customerId: selectedCustomer.id,
      timestamp: new Date().toISOString(),
      transcript: "Payment marked as completed",
      intent: "payment_completed",
      agentReply: "Payment verified and recorded.",
      paymentDate: null,
      paymentAmount: selectedCustomer.amount,
      nextAction: "None - Payment Settled",
      reasonForDelay: null,
      callbackRequested: false,
      confidence: 1.0,
      status: "Paid",
    };

    setCustomerFollowUps((prev) => {
      const existing = prev[selectedCustomer.id] || {};
      const existingHistory = Array.isArray(existing.history)
        ? existing.history
        : [];
      return {
        ...prev,
        [selectedCustomer.id]: {
          history: [...existingHistory, newHistoryItem],
          latest: {
            customerId: selectedCustomer.id,
            transcript: "Payment marked as completed",
            intent: "payment_completed",
            conversationResult: null,
            agentReply: "Payment completed.",
            promiseToPayDate: null,
            paymentAmount: selectedCustomer.amount,
            nextAction: "Payment received",
            lastFollowUpAt: new Date().toISOString(),
            agentStage: "response",
            paymentLinkGenerated: false,
          },
        },
      };
    });

    setScreen("paid");
  };

  const logNonPaymentAction = () => {
    setScreen("dashboard");
  };

  // ---- New: checkout / credit-request handlers ----

  const restartScan = () => {
    setCheckoutAmount(500);
    setRequestName("");
    setRequestLanguage("English");
    setPendingRequest(null);
    setLastAddedCustomer(null);
    setScreen("qr-scan");
  };

  const goToAmountEntry = () => setScreen("enter-amount");
  const confirmAmount = () => setScreen("checkout");

  const payNow = () => setScreen("payment-success-direct");

  const requestPayLater = () => {
    if (!allowCredit) return; // safety check even though the button is hidden in this case
    setScreen("credit-request");
  };

  const submitCreditRequest = () => {
    setPendingRequest({
      name: requestName.trim() || "New Customer",
      amount: checkoutAmount,
      language: requestLanguage,
    });
    setScreen("merchant-approval");
  };

  const approveCredit = () => {
    if (!pendingRequest) return;
    const newCustomer = {
      id: Math.max(...customers.map((c) => c.id), 0) + 1,
      name: pendingRequest.name,
      amount: pendingRequest.amount,
      due: "Due in 5 days",
      status: "Upcoming",
      language: pendingRequest.language,
    };
    setCustomers((current) => [...current, newCustomer]);
    setLastAddedCustomer(newCustomer);
    setPendingRequest(null);
    setScreen("credit-added");
  };

  const rejectCredit = () => {
    setPendingRequest(null);
    setScreen("request-rejected");
  };

  // -------------------------
  // QR SCAN
  // -------------------------
  if (screen === "qr-scan") {
    return (
      <PhoneShell title="Scan & Pay" subtitle="Paytm">
        <div className="rounded-2xl bg-[#002E6E] p-8 text-center text-white">
          <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-2xl bg-white">
            <QrCode size={110} className="text-[#002E6E]" />
          </div>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Store size={16} />
            <p className="text-sm font-medium">ABC Kirana</p>
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Scan this QR to pay the merchant
          </p>
        </div>

        <button
          type="button"
          onClick={goToAmountEntry}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white"
        >
          <ScanLine size={18} />
          Simulate QR Scan
        </button>

        <button
          type="button"
          onClick={() => setScreen("dashboard")}
          className="mt-3 w-full text-center text-xs text-slate-400 underline"
        >
          Skip to merchant dashboard
        </button>
      </PhoneShell>
    );
  }

  // -------------------------
  // ENTER AMOUNT
  // -------------------------
  if (screen === "enter-amount") {
    return (
      <PhoneShell
        title="Enter Amount"
        subtitle="Paying ABC Kirana"
        onBack={() => setScreen("qr-scan")}
      >
        <div className="flex flex-col items-center py-8">
          <span className="text-sm text-slate-500">Enter amount</span>
          <div className="mt-2 flex items-center gap-1">
            <span className="text-3xl font-bold text-slate-900">₹</span>
            <input
              type="number"
              value={checkoutAmount}
              onChange={(e) => setCheckoutAmount(Number(e.target.value) || 0)}
              className="w-40 border-b-2 border-[#00baf2] text-center text-4xl font-bold text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={confirmAmount}
          disabled={checkoutAmount <= 0}
          className="mt-4 w-full rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white disabled:opacity-50"
        >
          Continue
        </button>
      </PhoneShell>
    );
  }

  // -------------------------
  // CHECKOUT — Pay Now vs Request Pay Later
  // -------------------------
  if (screen === "checkout") {
    return (
      <PhoneShell
        title="Confirm Payment"
        subtitle="ABC Kirana"
        onBack={() => setScreen("enter-amount")}
      >
        <div className="rounded-2xl bg-[#e8f7fc] p-6 text-center">
          <p className="text-sm text-slate-500">Amount to pay</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {formatCurrency(checkoutAmount)}
          </p>
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={payNow}
            className="w-full rounded-xl bg-[#002E6E] py-3.5 font-semibold text-white"
          >
            Pay Now
          </button>

          {allowCredit ? (
            <button
              type="button"
              onClick={requestPayLater}
              className="w-full rounded-xl border-2 border-[#00baf2] py-3.5 font-semibold text-[#008fc4]"
            >
              Request Pay Later
            </button>
          ) : (
            <p className="text-center text-xs text-slate-400">
              Pay Later is not available for this merchant right now.
            </p>
          )}
        </div>
      </PhoneShell>
    );
  }

  // -------------------------
  // CREDIT REQUEST (customer side)
  // -------------------------
  if (screen === "credit-request") {
    return (
      <PhoneShell
        title="Request Pay Later"
        subtitle="ABC Kirana"
        onBack={() => setScreen("checkout")}
      >
        <div className="rounded-2xl bg-[#e8f7fc] p-4">
          <p className="text-sm text-slate-600">
            You're requesting{" "}
            <span className="font-semibold">
              {formatCurrency(checkoutAmount)}
            </span>{" "}
            as credit, approved by the merchant.
          </p>
        </div>

        <div className="mt-5">
          <label className="text-sm font-medium text-slate-700">
            Your name
          </label>
          <input
            type="text"
            value={requestName}
            onChange={(e) => setRequestName(e.target.value)}
            placeholder="e.g. Ramesh Kumar"
            className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#00baf2] focus:outline-none"
          />
        </div>

        <div className="mt-4">
          <label className="text-sm font-medium text-slate-700">
            Preferred language
          </label>
          <div className="mt-2 flex gap-2">
            {["English", "Telugu"].map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setRequestLanguage(lang)}
                className={`flex-1 rounded-xl border py-2.5 text-sm font-medium ${
                  requestLanguage === lang
                    ? "border-[#00baf2] bg-[#e8f7fc] text-[#008fc4]"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={submitCreditRequest}
          className="mt-6 w-full rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white"
        >
          Send Request to Merchant
        </button>
      </PhoneShell>
    );
  }

  // -------------------------
  // MERCHANT APPROVAL
  // -------------------------
  if (screen === "merchant-approval" && pendingRequest) {
    return (
      <PhoneShell title="Credit Request" subtitle="Paytm for Business">
        <div className="rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-50 p-3 text-[#00baf2]">
              <CreditCard size={22} />
            </div>
            <div>
              <p className="font-bold text-slate-900">{pendingRequest.name}</p>
              <p className="text-sm text-slate-500">wants to Pay Later</p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm text-slate-600">Amount</span>
            <span className="text-xl font-bold text-slate-900">
              {formatCurrency(pendingRequest.amount)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-slate-600">Language</span>
            <span className="font-semibold text-slate-900">
              {pendingRequest.language}
            </span>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={rejectCredit}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 py-3.5 font-semibold text-red-600"
          >
            <XCircle size={18} />
            Reject
          </button>
          <button
            type="button"
            onClick={approveCredit}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white"
          >
            <CheckCircle2 size={18} />
            Approve
          </button>
        </div>
      </PhoneShell>
    );
  }

  // -------------------------
  // CREDIT ADDED CONFIRMATION
  // -------------------------
  if (screen === "credit-added" && lastAddedCustomer) {
    return (
      <PhoneShell title="Credit Added" subtitle="Smart Khata">
        <div className="rounded-2xl bg-green-50 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="text-green-600" size={30} />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-green-800">
            {formatCurrency(lastAddedCustomer.amount)} added
          </h2>
          <p className="mt-2 text-sm text-green-700">
            {lastAddedCustomer.name}'s credit entry has been created in Smart
            Khata.
          </p>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">Due date</span>
            <span className="font-semibold text-slate-900">
              {lastAddedCustomer.due}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setScreen("dashboard")}
          className="mt-6 w-full rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white"
        >
          Go to Smart Khata Dashboard
        </button>
      </PhoneShell>
    );
  }

  // -------------------------
  // REQUEST REJECTED
  // -------------------------
  if (screen === "request-rejected") {
    return (
      <PhoneShell title="Request Declined" subtitle="ABC Kirana">
        <div className="rounded-2xl bg-red-50 p-6 text-center">
          <XCircle className="mx-auto text-red-500" size={36} />
          <p className="mt-3 font-semibold text-red-700">
            Pay Later request declined
          </p>
          <p className="mt-1 text-sm text-red-600">
            Please pay now to complete the transaction.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScreen("checkout")}
          className="mt-6 w-full rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white"
        >
          Back to Checkout
        </button>
      </PhoneShell>
    );
  }

  // -------------------------
  // PAY NOW — DIRECT SUCCESS
  // -------------------------
  if (screen === "payment-success-direct") {
    return (
      <PhoneShell title="Payment Successful" subtitle="ABC Kirana">
        <div className="rounded-2xl bg-green-50 p-6 text-center">
          <CheckCircle2 className="mx-auto text-green-600" size={40} />
          <h2 className="mt-3 text-2xl font-bold text-green-800">
            {formatCurrency(checkoutAmount)} paid
          </h2>
          <p className="mt-1 text-sm text-green-700">
            Payment completed successfully.
          </p>
        </div>
        <button
          type="button"
          onClick={restartScan}
          className="mt-6 w-full rounded-xl bg-[#00baf2] py-3.5 font-semibold text-white"
        >
          New Scan
        </button>
      </PhoneShell>
    );
  }

  // -------------------------
  // SMART KHATA SETTINGS
  // -------------------------
  if (screen === "settings") {
    return (
      <main className="h-screen bg-slate-100 p-4">
        <div className="mx-auto h-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-lg">
          <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <button
              type="button"
              onClick={() => setScreen("dashboard")}
              className="rounded-full p-2 text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft size={22} />
            </button>
            <div>
              <p className="text-sm text-slate-500">Paytm for Business</p>
              <h1 className="text-xl font-bold text-slate-900">
                Smart Khata Settings
              </h1>
            </div>
          </header>

          <section className="p-5">
            <div className="rounded-2xl bg-[#e8f7fc] p-4">
              <h2 className="font-bold text-slate-900">
                Manage your customer credit
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Track customer receivables and automate follow-up for overdue
                payments.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-b border-slate-100 pb-5">
              <div className="pr-4">
                <div className="flex items-center gap-2">
                  <CreditCard size={20} className="text-[#00baf2]" />
                  <h3 className="font-semibold text-slate-900">
                    Allow Customer Credit
                  </h3>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  Create and track credit entries approved by you.
                </p>
              </div>
              <Toggle
                enabled={allowCredit}
                onChange={() => {
                  const next = !allowCredit;
                  setAllowCredit(next);
                  if (!next) setAiFollowup(false);
                }}
              />
            </div>

            <div
              className={`flex items-center justify-between py-5 ${!allowCredit ? "opacity-50" : ""}`}
            >
              <div className="pr-4">
                <div className="flex items-center gap-2">
                  <Bot size={20} className="text-[#00baf2]" />
                  <h3 className="font-semibold text-slate-900">
                    Enable AI Follow-up
                  </h3>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  For approved overdue payments, the AI agent can conduct
                  multilingual follow-up conversations.
                </p>
              </div>
              <Toggle
                enabled={aiFollowup}
                disabled={!allowCredit}
                onChange={() => allowCredit && setAiFollowup(!aiFollowup)}
              />
            </div>

            {aiFollowup && allowCredit && (
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-sm font-semibold text-slate-900">
                  AI actions are controlled
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  The agent can send a payment link, record a promise-to-pay,
                  schedule a callback, or escalate the case to the merchant.
                </p>
              </div>
            )}

            {!allowCredit && (
              <div className="rounded-xl border border-orange-100 bg-orange-50 p-4">
                <p className="text-sm font-semibold text-orange-800">
                  Customer credit is disabled
                </p>
                <p className="mt-1 text-xs leading-5 text-orange-700">
                  Customers will see only the Pay Now option.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setScreen("dashboard")}
              className="mt-8 w-full rounded-xl bg-[#00baf2] py-3 font-semibold text-white transition hover:bg-[#00a9db]"
            >
              Continue to Smart Khata
            </button>
          </section>
        </div>
      </main>
    );
  }

  // -------------------------
  // AI AGENT SCREEN
  // -------------------------
  if (screen === "agent" && selectedCustomer) {
    const meta = intent ? INTENT_META[intent] : null;
    const customerFollowUpData = customerFollowUps[selectedCustomer.id];
    const historyList = Array.isArray(customerFollowUpData?.history)
      ? customerFollowUpData.history
      : [];
    const latestFollowUp = customerFollowUpData?.latest || null;

    return (
      <main className="h-screen bg-slate-100 p-4">
        <div className="mx-auto h-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-lg">
          <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <button
              type="button"
              onClick={() => setScreen("dashboard")}
              className="rounded-full p-2 text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft size={22} />
            </button>
            <div>
              <p className="text-sm text-slate-500">AI Recovery Agent</p>
              <h1 className="text-xl font-bold text-slate-900">
                Customer Follow-up
              </h1>
            </div>
          </header>

          <section className="p-5">
            <div className="rounded-2xl bg-[#e8f7fc] p-5">
              <p className="text-sm text-slate-500">Selected customer</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {selectedCustomer.name}
              </h2>
              <div className="mt-5 flex items-center justify-between">
                <span className="text-sm text-slate-600">
                  Outstanding amount
                </span>
                <span className="text-xl font-bold text-slate-900">
                  {formatCurrency(selectedCustomer.amount)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-slate-600">Expected payment</span>
                <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#008fc4]" />
                  {selectedCustomer.promisedDate || selectedCustomer.due}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-slate-600">Status</span>
                <span
                  className={`font-semibold ${
                    selectedCustomer.status === "Paid"
                      ? "text-green-600"
                      : selectedCustomer.status === "Promise to Pay"
                        ? "text-blue-700"
                        : "text-red-600"
                  }`}
                >
                  {selectedCustomer.status}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-slate-600">Language</span>
                <span className="font-semibold text-slate-900">
                  {selectedCustomer.language}
                </span>
              </div>
            </div>

            {agentStage === "ready" && (
              <>
                {historyList.length > 0 && (
                  <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                      <History size={16} className="text-[#008fc4]" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Follow-up History ({historyList.length})
                      </h3>
                    </div>
                    <div className="mt-3 divide-y divide-slate-100 max-h-56 overflow-y-auto space-y-3 pr-1">
                      {[...historyList].reverse().map((item, idx) => (
                        <div key={item.id || idx} className="pt-2 text-xs">
                          <div className="flex items-center justify-between text-slate-500">
                            <span className="font-medium text-slate-800">
                              {new Date(item.timestamp).toLocaleDateString(
                                "en-IN",
                                {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-semibold text-[10px] ${
                                item.status === "Promise to Pay"
                                  ? "bg-blue-50 text-blue-700"
                                  : item.status === "Paid"
                                    ? "bg-green-50 text-green-700"
                                    : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {item.status || "Followed Up"}
                            </span>
                          </div>
                          <p className="mt-1.5 text-slate-700 italic">
                            "{item.transcript}"
                          </p>
                          {item.paymentDate && (
                            <p className="mt-1 font-semibold text-blue-800">
                              📅 Promised: {item.paymentDate}
                            </p>
                          )}
                          {item.agentReply && (
                            <p className="mt-1 text-slate-500">
                              <span className="font-semibold text-slate-700">
                                AI:
                              </span>{" "}
                              {item.agentReply}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-6 rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-blue-50 p-3 text-[#00baf2]">
                      <Bot size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">
                        {historyList.length > 0
                          ? "Continue Conversation"
                          : "Recovery Agent Ready"}
                      </h3>
                      <p className="text-sm text-slate-500">
                        {selectedCustomer.promisedDate
                          ? `Context: Promised on ${selectedCustomer.promisedDate}`
                          : "Context loaded securely"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-500">
                      ALLOWED ACTIONS
                    </p>
                    <div className="mt-3 space-y-2 text-sm text-slate-700">
                      <p>• Send payment link</p>
                      <p>• Record promise to pay</p>
                      <p>• Schedule callback</p>
                      <p>• Escalate to merchant</p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startAgent}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00baf2] py-4 font-semibold text-white transition hover:bg-[#00a9db]"
                >
                  <Bot size={18} />
                  {historyList.length > 0
                    ? "Continue AI Follow-up"
                    : "Start AI Follow-up"}
                </button>
              </>
            )}

            {agentStage === "started" && (
              <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 animate-pulse rounded-full bg-[#00baf2]" />
                  <div>
                    <p className="font-semibold text-blue-900">
                      AI agent is active
                    </p>
                    <p className="mt-1 text-sm text-blue-800">
                      Speaking in {selectedCustomer.language}
                    </p>
                  </div>
                </div>

                <p className="mt-4 rounded-xl bg-white p-3 text-sm leading-6 text-slate-700">
                  "
                  {createOpeningPrompt(
                    selectedCustomer,
                    selectedCustomer.promisedDate || promiseToPayDate,
                  )}
                  "
                </p>

                <button
                  type="button"
                  onClick={captureRealResponse}
                  disabled={recording}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00baf2] py-3 text-sm font-semibold text-[#008fc4] disabled:opacity-75 transition"
                >
                  {recordingStatus === "transcribing-sarvam" ? (
                    <>
                      <Loader2
                        size={16}
                        className="animate-spin text-[#008fc4]"
                      />
                      <span>Transcribing via Sarvam AI…</span>
                    </>
                  ) : recordingStatus === "listening-sarvam" ? (
                    <>
                      <Mic
                        size={16}
                        className="animate-bounce text-amber-600"
                      />
                      <span className="text-amber-700">
                        Listening (Sarvam Cloud STT)…
                      </span>
                    </>
                  ) : recordingStatus === "listening-webspeech" || recording ? (
                    <>
                      <Mic size={16} className="animate-pulse text-[#008fc4]" />
                      <span>Listening (Browser STT)…</span>
                    </>
                  ) : (
                    <>
                      <Mic size={16} />
                      <span>Tap to speak (real mic)</span>
                    </>
                  )}
                </button>

                {micError && (
                  <p className="mt-2 text-center text-xs text-red-600">
                    {micError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={simulateCustomerResponse}
                  className="mt-2 w-full text-center text-xs text-slate-400 underline"
                >
                  Use scripted response instead (demo fallback)
                </button>
              </div>
            )}

            {agentStage === "response" && (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-500">
                    LATEST CUSTOMER RESPONSE
                  </p>
                  {promiseToPayDate && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
                      Promise: {promiseToPayDate}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-slate-800">"{transcript}"</p>

                <div className="mt-4 rounded-xl bg-blue-50 p-3">
                  <p className="text-xs font-semibold text-blue-700">
                    AI UNDERSTANDING
                  </p>
                  <p className="mt-1 text-sm text-slate-700">{meta?.label}</p>
                  <p className="mt-1 text-xs text-slate-500">{meta?.desc}</p>
                  {conversationResult && (
                    <div className="mt-3 space-y-1 border-t border-blue-100 pt-3 text-xs text-slate-600">
                      <p>
                        <span className="font-semibold">Next action:</span>{" "}
                        {conversationResult.nextAction}
                      </p>
                      <p>
                        <span className="font-semibold">Payment date:</span>{" "}
                        {conversationResult.paymentDate || "Not provided"}
                      </p>
                      <p>
                        <span className="font-semibold">Payment amount:</span>{" "}
                        {conversationResult.paymentAmount
                          ? formatCurrency(conversationResult.paymentAmount)
                          : "Not provided"}
                      </p>
                      {conversationResult.reasonForDelay && (
                        <p>
                          <span className="font-semibold">Reason:</span>{" "}
                          {conversationResult.reasonForDelay}
                        </p>
                      )}
                      <p>
                        <span className="font-semibold">Confidence:</span>{" "}
                        {Math.round(conversationResult.confidence * 100)}%
                      </p>
                    </div>
                  )}
                </div>

                {agentReply && (
                  <div className="mt-4 rounded-xl border border-green-100 bg-green-50 p-3">
                    <p className="text-xs font-semibold text-green-700">
                      AI RESPONSE
                    </p>
                    <p className="mt-1 text-sm leading-6 text-green-900">
                      {agentReply}
                    </p>
                  </div>
                )}

                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={continueFollowUp}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00baf2] py-3 text-sm font-semibold text-[#008fc4] hover:bg-blue-50 transition"
                  >
                    <Bot size={16} />
                    Continue AI Follow-up
                  </button>

                  {conversationResult?.nextAction === "Send payment link" ||
                  intent === "payment_details" ? (
                    <button
                      type="button"
                      onClick={sendPaymentLink}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00baf2] py-3 font-semibold text-white"
                    >
                      <Send size={18} />
                      Send Paytm Payment Link
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={logNonPaymentAction}
                      className="w-full rounded-xl bg-slate-700 py-3 font-semibold text-white"
                    >
                      Log action & return to dashboard
                    </button>
                  )}
                </div>
              </div>
            )}

            {agentStage === "link-sent" && (
              <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="text-green-600" size={24} />
                  <div>
                    <p className="font-semibold text-green-800">
                      Payment link sent successfully
                    </p>
                    <p className="mt-1 text-sm text-green-700">
                      Waiting for customer payment confirmation.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={completePayment}
                  className="mt-4 w-full rounded-xl bg-green-600 py-3 font-semibold text-white"
                >
                  Simulate Payment Received
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }

  // -------------------------
  // PAYMENT SUCCESS SCREEN
  // -------------------------
  if (screen === "paid") {
    return (
      <main className="h-screen bg-slate-100 p-4">
        <div className="mx-auto h-full max-w-md rounded-2xl bg-white shadow-lg">
          <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <button
              type="button"
              onClick={() => setScreen("dashboard")}
              className="rounded-full p-2 text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft size={22} />
            </button>
            <div>
              <p className="text-sm text-slate-500">Smart Khata</p>
              <h1 className="text-xl font-bold text-slate-900">
                Payment received
              </h1>
            </div>
          </header>

          <section className="p-5">
            <div className="rounded-2xl bg-green-50 p-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="text-green-600" size={36} />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-green-800">
                {formatCurrency(recoveredAmount)} recovered
              </h2>
              <p className="mt-2 text-sm text-green-700">
                {selectedCustomer?.name}'s Smart Khata entry is now marked as
                paid.
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">Payment status</span>
                <span className="font-semibold text-green-600">PAID</span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-slate-500">Cash unlocked</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(recoveredAmount)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCustomer(null);
                setAgentStage("ready");
                setScreen("dashboard");
              }}
              className="mt-6 w-full rounded-xl bg-[#00baf2] py-3 font-semibold text-white"
            >
              Back to dashboard
            </button>
          </section>
        </div>
      </main>
    );
  }

  // -------------------------
  // DASHBOARD
  // -------------------------
  return (
    <main className="h-screen bg-slate-100 p-4">
      <div className="mx-auto h-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-lg">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <p className="text-sm text-slate-500">Paytm for Business</p>
            <h1 className="text-xl font-bold text-slate-900">ABC Kirana</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restartScan}
              className="rounded-full bg-slate-100 p-3 text-slate-700"
              title="Simulate a new customer QR scan"
            >
              <QrCode size={20} />
            </button>
            <button
              type="button"
              onClick={resetDemoData}
              className="rounded-full bg-slate-100 p-3 text-slate-700"
              title="Reset demo data"
              aria-label="Reset demo data"
            >
              <Delete size={20} />
            </button>
            <button
              type="button"
              className="rounded-full bg-slate-100 p-3 text-slate-700"
            >
              <Bell size={20} />
            </button>
          </div>
        </header>

        <section className="bg-[#e8f7fc] px-5 py-6">
          <p className="text-sm font-medium text-slate-600">Smart Khata</p>
          <h2 className="mt-2 text-4xl font-bold text-slate-900">
            {formatCurrency(totalOutstanding)}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Total pending receivables
          </p>
          <button
            type="button"
            onClick={() => setScreen("settings")}
            className="mt-5 flex w-full items-center justify-between rounded-xl bg-[#00baf2] px-4 py-3 font-semibold text-white"
          >
            <span>Open Smart Khata</span>
            <ChevronRight size={20} />
          </button>
        </section>

        <section className="grid grid-cols-2 gap-3 px-5 py-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 inline-flex rounded-xl bg-blue-50 p-2 text-blue-600">
              <CircleDollarSign size={20} />
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Total outstanding</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 inline-flex rounded-xl bg-red-50 p-2 text-red-600">
              <Clock3 size={20} />
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(overdueAmount)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Overdue</p>
          </div>
        </section>

        <section className="px-5 pb-10">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              Customers needing attention
            </h3>
            <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">
              {overdueCustomers.length}
            </span>
          </div>

          {overdueCustomers.length === 0 ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-center">
              <CheckCircle2 className="mx-auto text-green-600" size={32} />
              <p className="mt-2 font-semibold text-green-800">
                No overdue customers
              </p>
              <p className="mt-1 text-sm text-green-700">
                Your receivables are currently on track.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {customers
                .filter((c) => c.status !== "Paid")
                .map((customer) => {
                  const followUpData = customerFollowUps[customer.id];
                  const latest =
                    followUpData?.latest ||
                    (followUpData?.transcript ? followUpData : null);

                  return (
                    <div
                      key={customer.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            {customer.name}
                          </p>
                          <p className="mt-1 text-sm text-slate-500 flex items-center gap-1">
                            {customer.promisedDate ? (
                              <>
                                <Calendar
                                  size={13}
                                  className="text-[#008fc4]"
                                />
                                <span>
                                  Expected:{" "}
                                  <strong className="text-slate-700">
                                    {customer.promisedDate}
                                  </strong>
                                </span>
                              </>
                            ) : (
                              customer.due
                            )}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-slate-900">
                            {formatCurrency(customer.amount)}
                          </p>
                          <p
                            className={`mt-1 text-xs font-semibold ${
                              customer.status === "Overdue"
                                ? "text-red-600"
                                : customer.status === "Promise to Pay"
                                  ? "text-blue-700"
                                  : customer.status === "Due today"
                                    ? "text-orange-600"
                                    : "text-slate-500"
                            }`}
                          >
                            {customer.status}
                          </p>
                        </div>
                      </div>

                      {latest?.agentReply && (
                        <div className="mt-3 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">
                            Latest AI status:{" "}
                          </span>
                          <span>"{latest.transcript}"</span>
                        </div>
                      )}

                      {customer.status === "Overdue" ||
                      customer.status === "Promise to Pay" ? (
                        <button
                          type="button"
                          onClick={() => handleFollowUp(customer)}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00baf2] py-3 text-sm font-semibold text-[#008fc4] hover:bg-blue-50 transition"
                        >
                          <Bot size={17} />
                          {customer.status === "Promise to Pay" || latest
                            ? "Continue AI follow-up"
                            : "Start AI follow-up"}
                        </button>
                      ) : (
                        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs text-slate-500">
                          <AlertTriangle size={16} />
                          AI follow-up starts after the due date passes
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default App;
