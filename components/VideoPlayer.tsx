import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Slide } from '../types';
import * as geminiService from '../services/geminiService';
import { PlayIcon, PauseIcon, SkipBackIcon, SkipForwardIcon, DownloadIcon, TeacherAvatarIcon, MessageCircleQuestionIcon } from './Icon';

interface SlideshowPlayerProps {
  slides: Slide[];
}

const SlideshowPlayer: React.FC<SlideshowPlayerProps> = ({ slides }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [highlightedWordIndex, setHighlightedWordIndex] = useState(-1);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const currentSlide = slides[currentIndex];
  const scriptWords = useMemo(() => currentSlide.script.split(' '), [currentSlide.script]);

  const resetQnA = () => {
    setQuestion('');
    setAnswer(null);
    setIsAnswering(false);
    setError(null);
  };

  useEffect(() => {
    if (audioRef.current) {
        audioRef.current.src = currentSlide.audioUrl;
        resetQnA();
        setHighlightedWordIndex(-1);
        if (isPlaying) {
            audioRef.current.play().catch(e => console.error("Audio playback failed:", e));
        }
    }
  }, [currentIndex, currentSlide.audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        resetQnA();
        audioRef.current.play().catch(e => console.error("Audio playback failed:", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const { currentTime, duration } = audioRef.current;
    if (isNaN(duration)) return;
    const progress = currentTime / duration;
    const wordIndex = Math.floor(progress * scriptWords.length) - 1;
    setHighlightedWordIndex(wordIndex);
  };

  const handleEnded = () => {
    if (currentIndex < slides.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setIsPlaying(false);
      setHighlightedWordIndex(scriptWords.length);
    }
  };
  
  const handlePrevious = () => setCurrentIndex((prev) => Math.max(0, prev - 1));
  const handleNext = () => setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1));

  const handleDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const handleImageDownload = async (imageUrl: string, filename: string) => {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    handleDownload(blob, filename);
  }

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isAnswering) return;
    
    setIsAnswering(true);
    setAnswer(null);
    setError(null);

    try {
      const result = await geminiService.answerQuestion(currentSlide.text, question);
      setAnswer(result);
    } catch(err: any) {
      setError(err.message || "An unknown error occurred while answering.");
    } finally {
      setIsAnswering(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4">
        <div className="bg-slate-950 rounded-lg overflow-hidden shadow-2xl border border-slate-700">
            <h2 className="text-xl font-bold text-center py-4 bg-slate-800 text-sky-400">Your Presentation is Ready!</h2>
            <div className="aspect-video bg-black flex items-center justify-center relative">
                <img src={currentSlide.image} alt={`Slide ${currentSlide.pageNumber}`} className="max-w-full max-h-full object-contain" />
                <div className="absolute bottom-4 right-4 w-20 h-20 bg-slate-800 rounded-full border-2 border-sky-400 shadow-lg">
                    <TeacherAvatarIcon className="w-full h-full" />
                </div>
            </div>

            <div className="bg-slate-900 p-4 min-h-[100px] max-h-48 overflow-y-auto border-y border-slate-700">
                <p className="text-lg text-slate-300 leading-relaxed font-serif">
                    {scriptWords.map((word, index) => (
                        <span key={index} className={`transition-colors duration-150 ${index <= highlightedWordIndex ? 'text-sky-300 font-medium' : 'text-slate-400'}`}>
                            {word}{' '}
                        </span>
                    ))}
                </p>
            </div>

            <div className="bg-slate-800/50 p-4 flex items-center justify-between">
                <p className="font-mono text-sm text-slate-300">
                    Page {currentIndex + 1} / {slides.length}
                </p>
                <div className="flex items-center space-x-4">
                    <button onClick={handlePrevious} disabled={currentIndex === 0} className="disabled:opacity-50 transition-colors hover:text-sky-400">
                        <SkipBackIcon className="w-6 h-6"/>
                    </button>
                    <button onClick={() => setIsPlaying(!isPlaying)} className="bg-sky-500 rounded-full p-2 text-white hover:bg-sky-400 transition-transform transform hover:scale-110">
                        {isPlaying ? <PauseIcon className="w-8 h-8"/> : <PlayIcon className="w-8 h-8"/>}
                    </button>
                    <button onClick={handleNext} disabled={currentIndex === slides.length - 1} className="disabled:opacity-50 transition-colors hover:text-sky-400">
                        <SkipForwardIcon className="w-6 h-6"/>
                    </button>
                </div>
                <div className="w-24"></div>
            </div>
            
            {!isPlaying && (
                <div className="p-4 space-y-4 border-t border-slate-700 bg-slate-800/30 transition-all duration-300">
                    <h3 className="flex items-center text-lg font-semibold text-slate-200">
                        <MessageCircleQuestionIcon className="w-6 h-6 mr-2 text-sky-400"/>
                        Ask a Question
                    </h3>
                    <form onSubmit={handleAskQuestion} className="flex items-center space-x-2">
                        <input 
                            type="text" 
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder="Ask about this page..."
                            disabled={isAnswering}
                            className="w-full bg-slate-700 border border-slate-600 rounded-md px-3 py-2 text-white placeholder-slate-400 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none transition-colors disabled:opacity-50"
                        />
                        <button type="submit" disabled={isAnswering || !question.trim()} className="bg-sky-600 hover:bg-sky-500 text-white font-semibold px-4 py-2 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                            {isAnswering ? '...' : 'Ask'}
                        </button>
                    </form>

                    {isAnswering && <p className="text-slate-400 text-center">Finding an answer...</p>}
                    {error && <p className="text-red-400 bg-red-900/50 p-3 rounded-md">{error}</p>}
                    {answer && (
                        <div className="p-4 bg-slate-700/50 rounded-md border border-slate-600">
                           <p className="text-slate-300 whitespace-pre-wrap">{answer}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
        
        <div className="bg-slate-800/50 p-6 rounded-lg border border-slate-700">
            <h3 className="text-lg font-semibold text-slate-200 mb-4">Download Assets</h3>
            <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                {slides.map(slide => (
                    <div key={slide.pageNumber} className="flex items-center justify-between bg-slate-700/50 p-3 rounded-md">
                        <p className="font-medium text-slate-300">Page {slide.pageNumber}</p>
                        <div className="flex items-center space-x-3">
                             <button onClick={() => handleImageDownload(slide.image, `Page_${slide.pageNumber}.png`)} className="flex items-center space-x-1.5 bg-slate-600 hover:bg-slate-500 px-3 py-1.5 rounded-md text-xs font-semibold">
                                <DownloadIcon className="w-4 h-4" />
                                <span>IMAGE (PNG)</span>
                            </button>
                             <button onClick={() => handleDownload(slide.audioBlob, `Page_${slide.pageNumber}_audio.wav`)} className="flex items-center space-x-1.5 bg-slate-600 hover:bg-slate-500 px-3 py-1.5 rounded-md text-xs font-semibold">
                                <DownloadIcon className="w-4 h-4" />
                                <span>AUDIO (WAV)</span>
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
        
        <audio ref={audioRef} onEnded={handleEnded} onTimeUpdate={handleTimeUpdate} className="hidden" />
    </div>
  );
};

export default SlideshowPlayer;
