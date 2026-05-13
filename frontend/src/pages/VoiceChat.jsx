import React, { useState, useRef } from 'react';
import axios from 'axios';
import { Mic, Square, Volume2, Loader2, Bot, User } from 'lucide-react';

const VoiceChat = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState([
    {
      user: null,
      ai: "Merhaba! Ben Müşteri Asistanı. Bana aşağıdaki gibi sorular sorabilirsiniz:\n\n• \"1 numaralı siparişim kargoya verildi mi?\"\n• \"MacBook Pro M3 stoklarınızda var mı?\"\n• \"Siparişim ne zaman elime ulaşır?\"\n\nSize nasıl yardımcı olabilirim?",
      audio: null
    }
  ]);
  const mediaRecorder = useRef(null);
  const audioChunks = useRef([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream);
      audioChunks.current = [];
      
      mediaRecorder.current.ondataavailable = (event) => {
        audioChunks.current.push(event.data);
      };
      
      mediaRecorder.current.onstop = async () => {
        const audioBlob = new Blob(audioChunks.current, { type: 'audio/webm' });
        await handleAudioSubmit(audioBlob);
      };
      
      mediaRecorder.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing mic:", err);
      alert("Mikrofon erişimine izin vermeniz gerekiyor.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current) {
      mediaRecorder.current.stop();
      setIsRecording(false);
    }
  };

  const handleAudioSubmit = async (audioBlob) => {
    setIsLoading(true);
    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.webm");

    try {
      // 1. Transcribe (SST)
      const transcribeRes = await axios.post('http://127.0.0.1:8000/voice/transcribe/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const userText = transcribeRes.data.text;
      
      // Update UI immediately
      setHistory(prev => [...prev, { user: userText, ai: "Düşünüyor...", audio: null }]);
      
      // 2. Chat (LLM)
      const chatRes = await axios.post('http://127.0.0.1:8000/chat/', {
        message: userText,
        customer_phone: "5551234567"
      });
      const aiReply = chatRes.data.reply;
      
      // Update UI with AI reply immediately
      setHistory(prev => {
        const newHist = [...prev];
        newHist[newHist.length - 1].ai = aiReply;
        return newHist;
      });

      // 3. Text to Speech (TTS)
      const ttsRes = await axios.post('http://127.0.0.1:8000/voice/tts/', {
        message: aiReply
      });
      const audioUrl = ttsRes.data.audio_url;
      
      setHistory(prev => {
        const newHist = [...prev];
        newHist[newHist.length - 1].audio = audioUrl;
        return newHist;
      });

      if (audioUrl && typeof audioUrl === 'string') {
        const audio = new Audio(audioUrl);
        audio.play();
      }
    } catch (error) {
      console.error("Voice chat error:", error);
      alert("Ses işlenirken veya API çağrısında bir hata oluştu.");
      setHistory(prev => {
        const newHist = [...prev];
        if (newHist.length > 0 && newHist[newHist.length - 1].ai === "Düşünüyor...") {
            newHist[newHist.length - 1].ai = "Hata oluştu.";
        }
        return newHist;
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto flex flex-col h-full">
      <div className="bg-orange-600 px-6 py-6 rounded-t-3xl shadow flex items-center gap-4 text-white">
        <Volume2 size={32} />
        <div>
          <h2 className="text-2xl font-bold">Sesli Asistan (AI)</h2>
          <p className="text-orange-100">Sesli olarak stok ve sipariş bilgisi alabilirsiniz</p>
        </div>
      </div>
      
      <div className="flex-1 bg-white border-x border-slate-200 p-6 overflow-y-auto space-y-6">
        {history.length === 0 && !isLoading && (
          <div className="text-center text-slate-400 mt-10">
            <p>Sohbete başlamak için aşağıdaki mikrofon butonuna basın ve konuşun.</p>
          </div>
        )}
        
        {history.map((item, idx) => (
          <div key={idx} className="space-y-4">
            {item.user && (
              <div className="flex justify-end gap-3">
                <div className="bg-orange-100 text-orange-800 p-4 rounded-2xl rounded-tr-none max-w-[80%] shadow-sm">
                  <p className="text-sm">{item.user}</p>
                </div>
                <div className="w-8 h-8 rounded-full bg-orange-200 flex items-center justify-center shrink-0">
                  <User size={16} className="text-orange-700" />
                </div>
              </div>
            )}
            
            <div className="flex justify-start gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                <Bot size={16} className="text-slate-700" />
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl rounded-tl-none max-w-[80%] shadow-sm">
                <p className="text-sm whitespace-pre-wrap text-slate-800">
                  {item.ai}
                  {item.ai === "Düşünüyor..." && <Loader2 className="inline ml-2 animate-spin text-slate-400" size={14} />}
                </p>
              </div>
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="flex justify-center items-center py-4 text-orange-600">
            <Loader2 className="animate-spin" size={32} />
            <span className="ml-2 text-sm font-medium">AI yanıt veriyor...</span>
          </div>
        )}
      </div>

      <div className="bg-white p-6 border-t border-slate-200 rounded-b-3xl shadow flex justify-center">
        {!isRecording ? (
          <button 
            onClick={startRecording}
            disabled={isLoading}
            className="w-20 h-20 bg-orange-600 rounded-full flex items-center justify-center text-white hover:bg-orange-700 transition shadow-lg hover:scale-105 disabled:opacity-50 disabled:scale-100"
          >
            <Mic size={32} />
          </button>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex gap-2 items-center">
              <span className="flex w-3 h-3 bg-red-500 rounded-full animate-ping"></span>
              <span className="text-red-500 text-sm font-medium">Dinleniyor...</span>
            </div>
            <button 
              onClick={stopRecording}
              className="w-20 h-20 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600 transition shadow-lg hover:scale-105"
            >
              <Square size={24} fill="currentColor" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VoiceChat;
