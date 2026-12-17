import { createContext, useContext } from 'react';

interface GuideHelpContextValue {
  openGuideHelp: () => void;
}

export const GuideHelpContext = createContext<GuideHelpContextValue>({
  openGuideHelp: () => undefined,
});

export function useGuideHelp() {
  return useContext(GuideHelpContext);
}
