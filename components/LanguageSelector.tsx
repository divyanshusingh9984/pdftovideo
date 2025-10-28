
import React from 'react';
import { Language } from '../types';

interface LanguageSelectorProps {
  selectedLanguage: Language;
  onLanguageChange: (language: Language) => void;
  disabled: boolean;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ selectedLanguage, onLanguageChange, disabled }) => {
  const languages = [Language.ENGLISH, Language.HINDI];

  return (
    <div className="flex w-full space-x-2">
      {languages.map((lang) => (
        <button
          key={lang}
          onClick={() => onLanguageChange(lang)}
          disabled={disabled}
          className={`w-full py-3 px-4 rounded-md font-semibold text-center transition-all duration-200
            ${selectedLanguage === lang
              ? 'bg-sky-500 text-white shadow-lg'
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          {lang}
        </button>
      ))}
    </div>
  );
};

export default LanguageSelector;
