
export enum Language {
  ENGLISH = 'English',
  HINDI = 'Hindi',
}

export enum Status {
  IDLE = 'idle',
  PARSING = 'parsing',
  SCRIPTING = 'scripting',
  GENERATING = 'generating',
  SUCCESS = 'success',
  ERROR = 'error',
}

export type Slide = {
  pageNumber: number;
  image: string;
  text: string;
  script: string;
  audioUrl: string;
  audioBlob: Blob;
};
