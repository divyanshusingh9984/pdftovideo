
import React, { useRef } from 'react';
import { UploadCloudIcon } from './Icon';

interface FileUploadProps {
  onFileChange: (file: File) => void;
  disabled: boolean;
  selectedFile: File | null;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileChange, disabled, selectedFile }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onFileChange(event.target.files[0]);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onFileChange(event.dataTransfer.files[0]);
      event.dataTransfer.clearData();
    }
  };

  return (
    <div className="w-full">
      <label
        htmlFor="file-upload"
        className={`flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer transition-colors
        ${disabled ? 'bg-slate-800 border-slate-700 text-slate-500' : 'bg-slate-800 border-slate-600 hover:bg-slate-700 hover:border-slate-500'}`}
        onDragOver={disabled ? undefined : handleDragOver}
        onDrop={disabled ? undefined : handleDrop}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <UploadCloudIcon className="w-10 h-10 mb-3" />
          {selectedFile ? (
            <>
              <p className="mb-2 text-sm text-sky-400">
                <span className="font-semibold">{selectedFile.name}</span>
              </p>
              <p className="text-xs text-slate-400">Click or drag to replace</p>
            </>
          ) : (
            <>
              <p className="mb-2 text-sm text-slate-400">
                <span className="font-semibold">Click to upload</span> or drag and drop
              </p>
              <p className="text-xs text-slate-500">PDF file (MAX. 20MB)</p>
            </>
          )}
        </div>
        <input
          id="file-upload"
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept=".pdf"
          onChange={handleFileChange}
          disabled={disabled}
        />
      </label>
    </div>
  );
};

export default FileUpload;
