import { useState, useRef, useEffect } from "react";
import {
  Send,
  Image,
  Mic,
  Eye,
  Cpu,
  Menu,
  X,
  Copy,
  Trash2,
  Download,
  Upload,
  Play,
  Pause,
  Globe,
  Zap,
  Bot,
  Settings,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";

type Role = "user" | "assistant";

interface Message {
  role: Role;
  content: string;
  id: string;
}

interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  description: string;
  capabilities: string[];
}

const MODELS = [
  { id: "gpt-4o", name: "GPT-4o", provider: "OpenAI", color: "from-blue-500 to-cyan-500" },
  { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "OpenAI", color: "from-blue-400 to-sky-400" },
  { id: "o1-mini", name: "o1 Mini", provider: "OpenAI", color: "from-indigo-500 to-blue-500" },
  { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", provider: "Google", color: "from-green-500 to-emerald-500" },
  { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", provider: "Google", color: "from-teal-500 to-green-500" },
];

const VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];
const SIZES = ["1024x1024", "1792x1024", "1024x1792"];

type Tab = "chat" | "image" | "voice" | "vision" | "models";

interface TabDef {
  id: Tab;
  icon: React.ElementType;
  label: string;
}

const TABS: TabDef[] = [
  { id: "chat", icon: Bot, label: "Chat" },
  { id: "image", icon: Image, label: "Image Studio" },
  { id: "voice", icon: Volume2, label: "Voice AI" },
  { id: "vision", icon: Eye, label: "Vision AI" },
  { id: "models", icon: Cpu, label: "Models" },
];

export default function AkinAI() {
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  // Chat state
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm Akin AI, your advanced AI assistant. I can help you with coding, writing, analysis, creative projects, and much more. I have access to multiple AI models including GPT-4o and Gemini. What would you like to explore today?",
      id: "welcome",
    },
  ]);
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<string>("gpt-4o");
  const [webSearch, setWebSearch] = useState<boolean>(false);
  const [systemPrompt, setSystemPrompt] = useState<string>("");
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Image state
  const [imgPrompt, setImgPrompt] = useState<string>("");
  const [imgSize, setImgSize] = useState<string>("1024x1024");
  const [imgQuality, setImgQuality] = useState<string>("standard");
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [imgLoading, setImgLoading] = useState<boolean>(false);

  // Voice state
  const [ttsText, setTtsText] = useState<string>("");
  const [ttsVoice, setTtsVoice] = useState<string>("alloy");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [ttsLoading, setTtsLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Vision state
  const [visionImage, setVisionImage] = useState<string | null>(null);
  const [visionPrompt, setVisionPrompt] = useState<string>("");
  const [visionResult, setVisionResult] = useState<string>("");
  const [visionLoading, setVisionLoading] = useState<boolean>(false);

  // Models state
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (activeTab === "models") {
      fetchModels();
    }
  }, [activeTab]);

  const fetchModels = async () => {
    try {
      const data = await api.get<ModelInfo[]>("/api/ai/models");
      setAvailableModels(data ?? []);
    } catch {
      toast.error("Failed to load models");
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg: Message = { role: "user", content: input.trim(), id: Date.now().toString() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const isGemini = selectedModel.startsWith("gemini");
    const allMessages = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));

    try {
      let content = "";

      if (isGemini) {
        // Call Gemini directly from frontend
        const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_API_KEY || "";
        const sys = systemPrompt || "You are Akin AI powered by Google Gemini. You are helpful, intelligent, and knowledgeable.";
        const contents = allMessages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        }));
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${GOOGLE_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: sys }] },
              contents,
              generationConfig: { temperature: 0.7, topK: 40, topP: 0.95, maxOutputTokens: 8192 },
            }),
          }
        );
        const geminiData = await geminiRes.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[]; error?: { message?: string } };
        if (!geminiRes.ok || geminiData.error) throw new Error(geminiData.error?.message || "Gemini error");
        content = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || "";
      } else {
        const result = await api.post<{ content: string }>("/api/ai/chat", {
          messages: allMessages,
          model: selectedModel,
          stream: false,
          webSearch: webSearch,
          systemPrompt: systemPrompt || undefined,
        });
        content = result?.content ?? "";
      }

      const aiMsg: Message = {
        role: "assistant",
        content,
        id: Date.now().toString() + "_ai",
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to get response";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const generateImage = async () => {
    if (!imgPrompt.trim()) return;
    setImgLoading(true);
    try {
      const result = await api.post<{ images: string[] }>("/api/ai/image/generate", {
        prompt: imgPrompt,
        size: imgSize,
        quality: imgQuality,
        n: 1,
      });
      setGeneratedImages((prev) => [...(result?.images ?? []), ...prev]);
      toast.success("Image generated!");
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to generate image";
      toast.error(message);
    } finally {
      setImgLoading(false);
    }
  };

  const generateTTS = async () => {
    if (!ttsText.trim()) return;
    setTtsLoading(true);
    try {
      const res = await api.raw("/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: ttsText, voice: ttsVoice }),
      });
      if (!res.ok) throw new Error("TTS failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      toast.success("Audio generated!");
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to generate audio";
      toast.error(message);
    } finally {
      setTtsLoading(false);
    }
  };

  const analyzeVision = async () => {
    if (!visionImage) return;
    setVisionLoading(true);
    try {
      const result = await api.post<{ content: string }>("/api/ai/vision", {
        image: visionImage,
        prompt: visionPrompt || "Analyze this image in detail.",
      });
      setVisionResult(result?.content ?? "");
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to analyze image";
      toast.error(message);
    } finally {
      setVisionLoading(false);
    }
  };

  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => setVisionImage(reader.result as string);
    reader.readAsDataURL(file);
  };

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success("Copied!");
  };

  const toggleAudio = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const selectedModelInfo = MODELS.find((m) => m.id === selectedModel);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
  };

  return (
    <div className="flex h-screen bg-[#070710] text-white overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 bg-black/60 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={`fixed lg:relative z-30 h-full w-64 bg-[#0d0d1a] border-r border-white/5 flex flex-col transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Logo */}
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">
                Akin AI
              </h1>
              <p className="text-[10px] text-white/30">Advanced AI Platform</p>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="ml-auto lg:hidden text-white/40 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-violet-600/20 to-blue-600/20 text-violet-300 border border-violet-500/20 shadow-sm"
                  : "text-white/50 hover:text-white/80 hover:bg-white/5"
              }`}
            >
              <tab.icon className="w-4 h-4 shrink-0" />
              {tab.label}
              {activeTab === tab.id ? (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-400" />
              ) : null}
            </button>
          ))}
        </nav>

        {/* Model indicator */}
        <div className="p-3 border-t border-white/5">
          <div
            className={`px-3 py-2 rounded-lg bg-gradient-to-r ${
              selectedModelInfo?.color ?? "from-violet-600 to-blue-600"
            } bg-opacity-10`}
            style={{ background: "rgba(124, 58, 237, 0.1)" }}
          >
            <p className="text-[10px] text-white/40 mb-0.5">Active Model</p>
            <p className="text-sm font-medium text-white/80">{selectedModelInfo?.name}</p>
            <p className="text-[10px] text-white/30">{selectedModelInfo?.provider}</p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-14 border-b border-white/5 bg-[#0a0a15]/80 backdrop-blur-sm flex items-center px-4 gap-3 shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-white/50 hover:text-white"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            {(() => {
              const tabDef = TABS.find((t) => t.id === activeTab);
              if (!tabDef) return null;
              const TabIcon = tabDef.icon;
              return <TabIcon className="w-4 h-4 text-violet-400" />;
            })()}
            <h2 className="font-semibold text-white/80">
              {TABS.find((t) => t.id === activeTab)?.label}
            </h2>
          </div>

          {activeTab === "chat" ? (
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setWebSearch(!webSearch)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  webSearch
                    ? "bg-blue-600/20 text-blue-300 border border-blue-500/30"
                    : "bg-white/5 text-white/40 hover:text-white/60"
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> Web
              </button>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-1.5 rounded-lg bg-white/5 text-white/40 hover:text-white/60"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  setMessages([
                    {
                      role: "assistant",
                      content: "Chat cleared. How can I help you?",
                      id: Date.now().toString(),
                    },
                  ])
                }
                className="p-1.5 rounded-lg bg-white/5 text-white/40 hover:text-white/60"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </header>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {/* CHAT TAB */}
          {activeTab === "chat" ? (
            <div className="h-full flex flex-col">
              {/* Settings panel */}
              {showSettings ? (
                <div className="border-b border-white/5 bg-[#0d0d1a] p-4 space-y-3">
                  <div className="flex gap-3 flex-wrap">
                    <div>
                      <label className="text-xs text-white/40 mb-1 block">Model</label>
                      <select
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                        className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500/50"
                      >
                        {MODELS.map((m) => (
                          <option key={m.id} value={m.id} style={{ background: "#0d0d1a" }}>
                            {m.name} ({m.provider})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-white/40 mb-1 block">System Prompt</label>
                    <textarea
                      value={systemPrompt}
                      onChange={(e) => setSystemPrompt(e.target.value)}
                      placeholder="Override AI personality..."
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50 resize-none h-16 placeholder:text-white/20"
                    />
                  </div>
                </div>
              ) : null}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} group`}
                  >
                    {msg.role === "assistant" ? (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center mr-2 shrink-0 mt-0.5 shadow-lg shadow-violet-500/20">
                        <Zap className="w-4 h-4 text-white" />
                      </div>
                    ) : null}
                    <div className={msg.role === "user" ? "max-w-[65%]" : "max-w-[80%]"}>
                      <div
                        className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                          msg.role === "user"
                            ? "bg-gradient-to-br from-violet-600 to-blue-600 text-white rounded-br-sm shadow-lg shadow-violet-500/20"
                            : "bg-[#141425] border border-white/5 text-white/85 rounded-bl-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                      <div
                        className={`mt-1 flex ${
                          msg.role === "user" ? "justify-end" : "justify-start"
                        } opacity-0 group-hover:opacity-100 transition-opacity`}
                      >
                        <button
                          onClick={() => copyMessage(msg.content)}
                          className="text-xs text-white/30 hover:text-white/60 flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {loading ? (
                  <div className="flex items-start gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shrink-0 shadow-lg shadow-violet-500/20">
                      <Zap className="w-4 h-4 text-white" />
                    </div>
                    <div className="bg-[#141425] border border-white/5 px-4 py-3 rounded-2xl rounded-bl-sm">
                      <div className="flex gap-1 items-center">
                        <div
                          className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                          style={{ animationDelay: "0ms" }}
                        />
                        <div
                          className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                          style={{ animationDelay: "150ms" }}
                        />
                        <div
                          className="w-2 h-2 rounded-full bg-violet-400 animate-bounce"
                          style={{ animationDelay: "300ms" }}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="p-4 border-t border-white/5 bg-[#0a0a15]/50">
                {/* Model selector chips */}
                <div className="flex gap-1.5 mb-3 flex-wrap">
                  {MODELS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedModel(m.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                        selectedModel === m.id
                          ? `bg-gradient-to-r ${m.color} text-white shadow-sm`
                          : "bg-white/5 text-white/40 hover:text-white/60"
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1 relative">
                    <textarea
                      ref={textareaRef}
                      value={input}
                      onChange={handleTextareaChange}
                      onKeyDown={handleKeyDown}
                      placeholder="Ask Akin AI anything... (Enter to send, Shift+Enter for newline)"
                      className="w-full bg-[#141425] border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-violet-500/40 resize-none min-h-[44px] max-h-[120px] placeholder:text-white/20"
                      rows={1}
                    />
                  </div>
                  <button
                    onClick={sendMessage}
                    disabled={!input.trim() || loading}
                    className="h-11 w-11 rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-violet-500/20 transition-all"
                  >
                    <Send className="w-4 h-4 text-white" />
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* IMAGE STUDIO TAB */}
          {activeTab === "image" ? (
            <div className="h-full overflow-y-auto p-6">
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-[#0d0d1a] border border-white/5 rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-white/80 flex items-center gap-2">
                    <Image className="w-4 h-4 text-violet-400" /> Generate Image
                  </h3>
                  <textarea
                    value={imgPrompt}
                    onChange={(e) => setImgPrompt(e.target.value)}
                    placeholder="Describe the image you want to create..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-violet-500/40 resize-none h-24 placeholder:text-white/20"
                  />
                  <div className="flex gap-3 flex-wrap">
                    <div className="flex-1 min-w-[140px]">
                      <label className="text-xs text-white/40 mb-1 block">Size</label>
                      <select
                        value={imgSize}
                        onChange={(e) => setImgSize(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50"
                        style={{ background: "#141425" }}
                      >
                        {SIZES.map((s) => (
                          <option key={s} value={s} style={{ background: "#0d0d1a" }}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex-1 min-w-[120px]">
                      <label className="text-xs text-white/40 mb-1 block">Quality</label>
                      <select
                        value={imgQuality}
                        onChange={(e) => setImgQuality(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50"
                        style={{ background: "#141425" }}
                      >
                        <option value="standard" style={{ background: "#0d0d1a" }}>Standard</option>
                        <option value="hd" style={{ background: "#0d0d1a" }}>HD</option>
                      </select>
                    </div>
                  </div>
                  <button
                    onClick={generateImage}
                    disabled={!imgPrompt.trim() || imgLoading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-medium text-sm disabled:opacity-40 hover:shadow-lg hover:shadow-violet-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    {imgLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" /> Generate Image
                      </>
                    )}
                  </button>
                </div>

                {generatedImages.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {generatedImages.map((url, i) => (
                      <div
                        key={i}
                        className="relative group rounded-2xl overflow-hidden border border-white/5"
                      >
                        <img
                          src={url}
                          alt={`Generated ${i + 1}`}
                          className="w-full aspect-square object-cover"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <a
                            href={url}
                            download={`akin-ai-${i}.png`}
                            className="px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white flex items-center gap-1.5 backdrop-blur-sm"
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* VOICE AI TAB */}
          {activeTab === "voice" ? (
            <div className="h-full overflow-y-auto p-6">
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-[#0d0d1a] border border-white/5 rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-white/80 flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-violet-400" /> Text to Speech
                  </h3>
                  <textarea
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Enter text to convert to speech..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-violet-500/40 resize-none h-32 placeholder:text-white/20"
                  />
                  <div>
                    <label className="text-xs text-white/40 mb-2 block">Voice</label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {VOICES.map((v) => (
                        <button
                          key={v}
                          onClick={() => setTtsVoice(v)}
                          className={`py-2 px-2 rounded-lg text-xs font-medium capitalize transition-all ${
                            ttsVoice === v
                              ? "bg-gradient-to-r from-violet-600 to-blue-600 text-white"
                              : "bg-white/5 text-white/50 hover:text-white/70 hover:bg-white/8"
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={generateTTS}
                    disabled={!ttsText.trim() || ttsLoading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-medium text-sm disabled:opacity-40 hover:shadow-lg hover:shadow-violet-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    {ttsLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" /> Generate Audio
                      </>
                    )}
                  </button>

                  {audioUrl ? (
                    <div className="bg-white/5 rounded-xl p-4 flex items-center gap-4">
                      <button
                        onClick={toggleAudio}
                        className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shrink-0 hover:shadow-lg hover:shadow-violet-500/20 transition-all"
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 text-white" />
                        ) : (
                          <Play className="w-4 h-4 text-white ml-0.5" />
                        )}
                      </button>
                      <div className="flex-1">
                        <div className="flex items-center gap-0.5 h-8">
                          {Array.from({ length: 32 }).map((_, i) => (
                            <div
                              key={i}
                              className="flex-1 rounded-full bg-gradient-to-t from-violet-600 to-blue-400"
                              style={{
                                height: `${20 + Math.sin(i * 0.8) * 14 + Math.sin(i * 0.3) * 8}%`,
                                opacity: isPlaying ? 0.8 : 0.4,
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <a
                        href={audioUrl}
                        download="akin-ai-voice.mp3"
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                      >
                        <Download className="w-4 h-4 text-white/50" />
                      </a>
                      <audio
                        ref={audioRef}
                        src={audioUrl}
                        onEnded={() => setIsPlaying(false)}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* VISION AI TAB */}
          {activeTab === "vision" ? (
            <div className="h-full overflow-y-auto p-6">
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-[#0d0d1a] border border-white/5 rounded-2xl p-6 space-y-4">
                  <h3 className="font-semibold text-white/80 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-violet-400" /> Vision Analysis
                  </h3>

                  <div
                    className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center cursor-pointer hover:border-violet-500/30 transition-colors"
                    onClick={() => document.getElementById("vision-upload")?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files[0];
                      if (file && file.type.startsWith("image/")) handleImageUpload(file);
                    }}
                  >
                    {visionImage ? (
                      <img
                        src={visionImage}
                        alt="Uploaded"
                        className="max-h-48 mx-auto rounded-lg object-contain"
                      />
                    ) : (
                      <>
                        <Upload className="w-10 h-10 text-white/20 mx-auto mb-3" />
                        <p className="text-white/40 text-sm">
                          Drag and drop or click to upload image
                        </p>
                        <p className="text-white/20 text-xs mt-1">PNG, JPG, WEBP supported</p>
                      </>
                    )}
                  </div>
                  <input
                    id="vision-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f);
                    }}
                  />

                  <textarea
                    value={visionPrompt}
                    onChange={(e) => setVisionPrompt(e.target.value)}
                    placeholder="Ask something about the image... (optional)"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-violet-500/40 resize-none h-20 placeholder:text-white/20"
                  />
                  <button
                    onClick={analyzeVision}
                    disabled={!visionImage || visionLoading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-medium text-sm disabled:opacity-40 hover:shadow-lg hover:shadow-violet-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    {visionLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" /> Analyze Image
                      </>
                    )}
                  </button>
                </div>

                {visionResult ? (
                  <div className="bg-[#0d0d1a] border border-white/5 rounded-2xl p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center">
                        <Zap className="w-3 h-3 text-white" />
                      </div>
                      <h4 className="font-medium text-white/70 text-sm">Analysis</h4>
                      <button
                        onClick={() => copyMessage(visionResult)}
                        className="ml-auto text-xs text-white/30 hover:text-white/60 flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>
                    <p className="text-sm text-white/75 leading-relaxed whitespace-pre-wrap">
                      {visionResult}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* MODELS TAB */}
          {activeTab === "models" ? (
            <div className="h-full overflow-y-auto p-6">
              <div className="max-w-3xl mx-auto">
                <div className="grid gap-4 sm:grid-cols-2">
                  {(availableModels.length > 0
                    ? availableModels
                    : MODELS.map((m) => ({ ...m, description: "", capabilities: [] as string[] }))
                  ).map((model) => (
                    <div
                      key={model.id}
                      className="bg-[#0d0d1a] border border-white/5 rounded-2xl p-5 hover:border-violet-500/20 transition-all cursor-pointer"
                      onClick={() => {
                        setSelectedModel(model.id);
                        setActiveTab("chat");
                        toast.success(`Switched to ${model.name}`);
                      }}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-white/85">{model.name}</h3>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium mt-1 ${
                              model.provider === "OpenAI"
                                ? "bg-blue-600/20 text-blue-300"
                                : "bg-green-600/20 text-green-300"
                            }`}
                          >
                            {model.provider}
                          </span>
                        </div>
                        {selectedModel === model.id ? (
                          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center">
                            <Zap className="w-3 h-3 text-white" />
                          </div>
                        ) : null}
                      </div>
                      {model.description ? (
                        <p className="text-xs text-white/40 mb-3">{model.description}</p>
                      ) : null}
                      {model.capabilities && model.capabilities.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {model.capabilities.map((cap) => (
                            <span
                              key={cap}
                              className="px-2 py-0.5 bg-white/5 rounded-full text-[10px] text-white/40 capitalize"
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
