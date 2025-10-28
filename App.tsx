import React, { useState, useCallback, useMemo } from 'react';
import { Language, Status, Slide } from './types';
import * as geminiService from './services/geminiService';
import FileUpload from './components/FileUpload';
import LanguageSelector from './components/LanguageSelector';
import SlideshowPlayer from './components/VideoPlayer';
import Loader from './components/Loader';
import { PresentationIcon } from './components/Icon';

// Declare pdfjsLib on the window
declare const pdfjsLib: any;

interface PageData {
  text: string;
  image: string;
}

const App: React.FC = () => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<Language>(Language.ENGLISH);
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [status, setStatus] = useState<Status>(Status.IDLE);
  const [progressMessage, setProgressMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const isProcessing = useMemo(() => status !== Status.IDLE && status !== Status.SUCCESS && status !== Status.ERROR, [status]);

  const resetState = () => {
    setPdfFile(null);
    setSlides(null);
    setStatus(Status.IDLE);
    setError(null);
    setProgressMessage('');
  };

  const parsePdfPages = useCallback(async (file: File): Promise<PageData[]> => {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('PDF.js library is not loaded.');
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.3.136/pdf.worker.mjs`;

    const fileReader = new FileReader();
    return new Promise((resolve, reject) => {
      fileReader.onload = async (event) => {
        if (!event.target?.result) {
          return reject(new Error("Failed to read file"));
        }
        try {
          const typedArray = new Uint8Array(event.target.result as ArrayBuffer);
          const pdf = await pdfjsLib.getDocument(typedArray).promise;
          const pagesData: PageData[] = [];
          
          for (let i = 1; i <= pdf.numPages; i++) {
            setProgressMessage(`Parsing PDF... Page ${i}/${pdf.numPages}`);
            const page = await pdf.getPage(i);
            
            // Render page to image
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Could not get canvas context');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({ canvasContext: context, viewport: viewport }).promise;
            const image = canvas.toDataURL('image/png');

            // Extract text
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map((item: any) => item.str).join(' ');
            
            pagesData.push({ text: pageText, image: image });
          }
          resolve(pagesData);
        } catch (error) {
          console.error("Error parsing PDF:", error);
          reject(new Error("Could not parse the PDF file. It might be corrupted or in an unsupported format."));
        }
      };
      fileReader.onerror = () => reject(new Error("Error reading file"));
      fileReader.readAsArrayBuffer(file);
    });
  }, []);

  const handleGeneratePresentation = async () => {
    if (!pdfFile) {
      setError("Please upload a PDF file first.");
      return;
    }

    setStatus(Status.PARSING);
    setError(null);
    setSlides(null);
    setProgressMessage("Analyzing PDF...");

    try {
      const pages = await parsePdfPages(pdfFile);
      if (pages.length === 0) {
        throw new Error("Could not find any pages in the PDF.");
      }
      
      const generatedSlides: Slide[] = [];

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const pageNum = i + 1;

        if(!page.text.trim()){
            console.warn(`No text found on page ${pageNum}. Skipping script generation.`);
        }
        
        setStatus(Status.SCRIPTING);
        setProgressMessage(`Generating script for page ${pageNum}/${pages.length}...`);
        const script = page.text.trim() 
            ? await geminiService.generateScript(page.text, language)
            : "This page appears to contain no text, or only images.";

        setStatus(Status.GENERATING);
        setProgressMessage(`Generating audio for page ${pageNum}/${pages.length}...`);
        const audioBlob = await geminiService.generateAudio(script);
        const audioUrl = URL.createObjectURL(audioBlob);

        generatedSlides.push({
          pageNumber: pageNum,
          image: page.image,
          text: page.text,
          script: script,
          audioBlob: audioBlob,
          audioUrl: audioUrl,
        });
      }
      
      setSlides(generatedSlides);
      setStatus(Status.SUCCESS);
    } catch (err: any) {
      setError(err.message || "An unknown error occurred.");
      setStatus(Status.ERROR);
    }
  };

  const renderContent = () => {
    switch (status) {
      case Status.IDLE:
      case Status.ERROR:
        return null;
      case Status.SUCCESS:
        return slides && <SlideshowPlayer slides={slides} />;
      default:
        return <Loader message={progressMessage} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-cyan-300">
            PDF to Video Explainer
          </h1>
          <p className="mt-4 text-lg text-slate-400">
            Turn any PDF into an engaging narrated presentation, slide by slide.
          </p>
        </header>

        <main className="bg-slate-800/50 p-6 sm:p-8 rounded-2xl shadow-2xl border border-slate-700 space-y-6">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-slate-200">1. Upload your PDF</h2>
            <FileUpload onFileChange={setPdfFile} disabled={isProcessing} selectedFile={pdfFile} />
          </div>
          
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-slate-200">2. Select Language</h2>
            <LanguageSelector selectedLanguage={language} onLanguageChange={setLanguage} disabled={isProcessing} />
          </div>
          
          <div className="pt-4">
            {status === Status.SUCCESS ? (
              <button
                onClick={resetState}
                className="w-full flex items-center justify-center bg-sky-600 hover:bg-sky-500 text-white font-bold py-4 px-4 rounded-lg transition-transform duration-200 transform hover:scale-105 shadow-lg"
              >
                Create Another Presentation
              </button>
            ) : (
                <button
                    onClick={handleGeneratePresentation}
                    disabled={isProcessing || !pdfFile}
                    className="w-full flex items-center justify-center bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 text-white font-bold py-4 px-4 rounded-lg transition-transform duration-200 transform disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg disabled:shadow-none"
                >
                    <PresentationIcon className="w-6 h-6 mr-2" />
                    {isProcessing ? 'Generating...' : 'Generate Presentation'}
                </button>
            )}
          </div>
        </main>
        
        {error && (
            <div className="mt-6 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-lg text-center">
                <p><span className="font-bold">Error:</span> {error}</p>
            </div>
        )}

        <div className="mt-8">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default App;
