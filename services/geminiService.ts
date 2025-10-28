import { GoogleGenAI, Modality } from "@google/genai";
import { Language } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to decode base64 string to Uint8Array
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper to write string to DataView
const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

// Helper to create a WAV blob from raw PCM data (Int16)
const createWavBlob = (pcmData: Int16Array, numChannels: number, sampleRate: number): Blob => {
    const SIZEOF_INT16 = 2;
    const headerLength = 44;
    const dataLength = pcmData.length * SIZEOF_INT16;
    const buffer = new ArrayBuffer(headerLength + dataLength);
    const view = new DataView(buffer);

    // RIFF chunk descriptor
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeString(view, 8, 'WAVE');

    // FMT sub-chunk
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size
    view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * SIZEOF_INT16, true); // ByteRate
    view.setUint16(32, numChannels * SIZEOF_INT16, true); // BlockAlign
    view.setUint16(34, 16, true); // BitsPerSample

    // DATA sub-chunk
    writeString(view, 36, 'data');
    view.setUint32(40, dataLength, true);

    // Write PCM data
    for (let i = 0; i < pcmData.length; i++) {
        view.setInt16(headerLength + i * 2, pcmData[i], true);
    }

    return new Blob([view], { type: 'audio/wav' });
};


export const generateScript = async (pdfText: string, language: Language): Promise<string> => {
  let prompt = `
    Based on the following text extracted from a single PDF page, create a clear, concise, and engaging narration script.
    The script should explain the key points of the text in a way that is easy to understand for a general audience.
    The script should be narration-only. Do not include scene directions or titles.
    The narration must be in ${language}.

    PDF Page Content:
    ---
    ${pdfText.substring(0, 4000)} 
    ---
  `;

  if (language === Language.HINDI) {
    prompt += `\nThe script must be in simple, everyday conversational Hindi. Avoid using complex, formal, or pure Hindi (shuddh Hindi) words. The goal is for anyone to understand it easily, like a teacher explaining to a student.`;
  }

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error generating script:", error);
    throw new Error("Failed to generate video script. Please check the content and try again.");
  }
};

export const generateAudio = async (script: string): Promise<Blob> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: script }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, // A pleasant, standard voice
          },
        },
      },
    });
    
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("No audio data received from API.");
    }

    const decodedPcmBytes = decode(base64Audio);
    // The raw data is int16, so we create a view on the buffer
    const pcmData = new Int16Array(decodedPcmBytes.buffer);

    // The API returns audio at 24000 sample rate
    const wavBlob = createWavBlob(pcmData, 1, 24000);
    return wavBlob;
  } catch(error) {
    console.error("Error generating audio:", error);
    if (error instanceof Error) {
        throw new Error(`Audio generation failed: ${error.message}`);
    }
    throw new Error("An unknown error occurred during audio generation.");
  }
};

export const answerQuestion = async (context: string, question: string): Promise<string> => {
    const prompt = `
        Based *only* on the provided text from a document page, answer the following question.
        If the answer is not in the text, state that the information is not available in the provided document excerpt.
        Keep your answer concise and to the point.

        Document Content:
        ---
        ${context.substring(0, 8000)}
        ---

        Question:
        ---
        ${question}
        ---
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-pro',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error answering question:", error);
        throw new Error("Failed to get an answer. The AI model might be temporarily unavailable.");
    }
};
