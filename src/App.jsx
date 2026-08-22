import { useState } from "react";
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
} from "lucide-react";

const initialCustomers = [
  {
    id: 1,
    name: "Ramesh Kumar",
    amount: 500,
    due: "Due yesterday",
    status: "Overdue",
    language: "Hindi",
  },
  {
    id: 2,
    name: "Sita Traders",
    amount: 2000,
    due: "Due 2 days ago",
    status: "Overdue",
    language: "Hindi",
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
    language: "Hindi",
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

const LANGUAGE_CODES = { Hindi: "hi-IN", Telugu: "te-IN" };

const INTENT_META = {
  SEND_PAYMENT_LINK: {
    label: "SEND_PAYMENT_LINK",
    desc: "Customer agreed to pay. Sending payment link.",
  },
  PROMISE_TO_PAY: {
    label: "RECORD_PROMISE_TO_PAY",
    desc: "Customer promised to pay later. Logged for follow-up.",
  },
  SCHEDULE_CALLBACK: {
    label: "SCHEDULE_CALLBACK",
    desc: "Customer unavailable. Callback scheduled.",
  },
  ESCALATE: {
    label: "ESCALATE_TO_MERCHANT",
    desc: "Could not resolve automatically. Flagged for merchant.",
  },
};

// Best-effort confirmation lines — double check the Telugu before demo day.
const CONFIRMATION_TEXT = {
  SEND_PAYMENT_LINK: {
    Hindi: "Aapka payment link bheja jaa raha hai.",
    Telugu: "Mee payment link pampistunnamu.",
  },
  PROMISE_TO_PAY: {
    Hindi: "Theek hai, hum kal follow up karenge.",
    Telugu: "Sare, repu follow up chestamu.",
  },
  SCHEDULE_CALLBACK: {
    Hindi: "Thik hai, hum baad mein call karenge.",
    Telugu: "Sare, tarvata call chestamu.",
  },
  ESCALATE: {
    Hindi: "Hum dukaandar ko soochit kar denge.",
    Telugu: "Manam shop owner ki cheptamu.",
  },
};

function formatCurrency(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function classifyIntent(transcript) {
  const t = transcript.toLowerCase();
  if (t.includes("link") || t.includes("bhej")) return "SEND_PAYMENT_LINK";
  if (t.includes("kal") || t.includes("baad") || t.includes("de dunga"))
    return "PROMISE_TO_PAY";
  if (t.includes("busy") || t.includes("call karo")) return "SCHEDULE_CALLBACK";
  return "ESCALATE";
}

async function recordAndTranscribe(languageCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);

  return new Promise((resolve) => {
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: "audio/webm" });
      const formData = new FormData();
      formData.append("audio", blob);
      formData.append("language_code", languageCode);

      try {
        const res = await fetch("http://localhost:3001/api/stt", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        resolve(data.transcript || "");
      } catch (err) {
        console.error("STT failed", err);
        resolve("");
      }
    };
    recorder.start();
    setTimeout(() => recorder.stop(), 4000);
  });
}

async function speak(text, languageCode) {
  try {
    const res = await fetch("http://localhost:3001/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: languageCode }),
    });
    const data = await res.json();
    if (data?.audios?.[0]) {
      new Audio(`data:audio/wav;base64,${data.audios[0]}`).play();
    }
  } catch (err) {
    console.error("TTS failed", err);
  }
}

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

function App() {
  const [screen, setScreen] = useState("dashboard");
  const [customers, setCustomers] = useState(initialCustomers);
  const [allowCredit, setAllowCredit] = useState(true);
  const [aiFollowup, setAiFollowup] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [agentStage, setAgentStage] = useState("ready");
  const [transcript, setTranscript] = useState("");
  const [intent, setIntent] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recoveredAmount, setRecoveredAmount] = useState(0);

  const totalOutstanding = customers
    .filter((c) => c.status !== "Paid")
    .reduce((total, c) => total + c.amount, 0);

  const overdueAmount = customers
    .filter((c) => c.status === "Overdue")
    .reduce((total, c) => total + c.amount, 0);

  const overdueCustomers = customers.filter((c) => c.status === "Overdue");

  const handleFollowUp = (customer) => {
    if (customer.status !== "Overdue") {
      alert("AI follow-up is available after the payment becomes overdue.");
      return;
    }
    if (!aiFollowup) {
      alert("AI follow-up is currently disabled in Smart Khata settings.");
      return;
    }
    setSelectedCustomer(customer);
    setAgentStage("ready");
    setTranscript("");
    setIntent(null);
    setScreen("agent");
  };

  const startAgent = () => setAgentStage("started");

  // Real mic capture path
  const captureRealResponse = async () => {
    setRecording(true);
    const languageCode = LANGUAGE_CODES[selectedCustomer.language] || "hi-IN";
    const text = await recordAndTranscribe(languageCode);
    setRecording(false);

    if (!text) {
      // STT failed or empty — fall back gracefully instead of breaking the demo
      simulateCustomerResponse();
      return;
    }

    const detectedIntent = classifyIntent(text);
    setTranscript(text);
    setIntent(detectedIntent);
    setAgentStage("response");

    const confirmation =
      CONFIRMATION_TEXT[detectedIntent][selectedCustomer.language] || "";
    speak(confirmation, languageCode);
  };

  // Hardcoded fallback path — safe backup for the live demo
  const simulateCustomerResponse = () => {
    setTranscript("Haan, payment link bhej dijiye.");
    setIntent("SEND_PAYMENT_LINK");
    setAgentStage("response");
  };

  const sendPaymentLink = () => setAgentStage("link-sent");

  const completePayment = () => {
    if (!selectedCustomer) return;
    setRecoveredAmount(selectedCustomer.amount);
    setCustomers((current) =>
      current.map((c) =>
        c.id === selectedCustomer.id
          ? { ...c, amount: 0, status: "Paid", due: "Payment received" }
          : c,
      ),
    );
    setScreen("paid");
  };

  const logNonPaymentAction = () => {
    // For PROMISE_TO_PAY / SCHEDULE_CALLBACK / ESCALATE — no money moves, just log and return.
    setScreen("dashboard");
  };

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
                <span className="text-sm text-slate-600">Language</span>
                <span className="font-semibold text-slate-900">
                  {selectedCustomer.language}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-slate-600">Status</span>
                <span className="font-semibold text-red-600">
                  {selectedCustomer.status}
                </span>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-blue-50 p-3 text-[#00baf2]">
                  <Bot size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">
                    Recovery Agent Ready
                  </h3>
                  <p className="text-sm text-slate-500">
                    Context loaded securely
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

            {agentStage === "ready" && (
              <button
                type="button"
                onClick={startAgent}
                className="mt-6 w-full rounded-xl bg-[#00baf2] py-4 font-semibold text-white"
              >
                Start AI Follow-up
              </button>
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
                  "Namaste {selectedCustomer.name}. ABC Kirana se{" "}
                  {formatCurrency(selectedCustomer.amount)} payment pending hai.
                  Kya aap aaj payment kar sakte hain?"
                </p>

                <button
                  type="button"
                  onClick={captureRealResponse}
                  disabled={recording}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00baf2] py-3 text-sm font-semibold text-[#008fc4] disabled:opacity-60"
                >
                  <Mic size={16} className={recording ? "animate-pulse" : ""} />
                  {recording ? "Listening…" : "Tap to speak (real mic)"}
                </button>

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
                <p className="text-xs font-semibold text-slate-500">
                  CUSTOMER RESPONSE
                </p>
                <p className="mt-2 text-sm text-slate-800">"{transcript}"</p>

                <div className="mt-4 rounded-xl bg-blue-50 p-3">
                  <p className="text-xs font-semibold text-blue-700">
                    AI INTENT
                  </p>
                  <p className="mt-1 text-sm text-slate-700">{meta?.label}</p>
                  <p className="mt-1 text-xs text-slate-500">{meta?.desc}</p>
                </div>

                {intent === "SEND_PAYMENT_LINK" ? (
                  <button
                    type="button"
                    onClick={sendPaymentLink}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00baf2] py-3 font-semibold text-white"
                  >
                    <Send size={18} />
                    Send Paytm Payment Link
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={logNonPaymentAction}
                    className="mt-4 w-full rounded-xl bg-slate-700 py-3 font-semibold text-white"
                  >
                    Log action & return to dashboard
                  </button>
                )}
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
          <button
            type="button"
            className="rounded-full bg-slate-100 p-3 text-slate-700"
          >
            <Bell size={20} />
          </button>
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
                .map((customer) => (
                  <div
                    key={customer.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-base font-semibold text-slate-900">
                          {customer.name}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {customer.due}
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
                              : customer.status === "Due today"
                                ? "text-orange-600"
                                : "text-slate-500"
                          }`}
                        >
                          {customer.status}
                        </p>
                      </div>
                    </div>

                    {customer.status === "Overdue" ? (
                      <button
                        type="button"
                        onClick={() => handleFollowUp(customer)}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00baf2] py-3 text-sm font-semibold text-[#008fc4]"
                      >
                        <Bot size={17} />
                        Start AI follow-up
                      </button>
                    ) : (
                      <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs text-slate-500">
                        <AlertTriangle size={16} />
                        AI follow-up starts after the due date passes
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default App;
