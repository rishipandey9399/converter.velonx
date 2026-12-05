import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

export interface FileHandoffPayload {
  files: File[];
  targetFormat?: string;
  note?: string;
}

interface FileHandoffContextValue {
  handoff: FileHandoffPayload | null;
  setHandoff: (payload: FileHandoffPayload | null) => void;
  consumeHandoff: () => FileHandoffPayload | null;
}

const FileHandoffContext = createContext<FileHandoffContextValue | null>(null);

export function FileHandoffProvider({ children }: { children: ReactNode }) {
  const [handoff, setHandoffState] = useState<FileHandoffPayload | null>(null);

  const setHandoff = useCallback((payload: FileHandoffPayload | null) => {
    setHandoffState(payload);
  }, []);

  const consumeHandoff = useCallback(() => {
    const current = handoff;
    if (current) setHandoffState(null);
    return current;
  }, [handoff]);

  return (
    <FileHandoffContext.Provider value={{ handoff, setHandoff, consumeHandoff }}>
      {children}
    </FileHandoffContext.Provider>
  );
}

export function useFileHandoff(): FileHandoffContextValue {
  const ctx = useContext(FileHandoffContext);
  if (!ctx) throw new Error('useFileHandoff must be used within FileHandoffProvider');
  return ctx;
}
