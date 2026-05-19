import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';

const ONBOARDING_KEY = 'borsaarena_onboarding';
const LEGACY_ONBOARDING_KEY = 'borsaarena_onboarding';

function getOnboardingKey(userId: string | null | undefined) {
  return userId ? `${ONBOARDING_KEY}_${userId}` : `${ONBOARDING_KEY}_guest`;
}

interface OnboardingState {
  tutorialCompleted: boolean;
  tutorialSkipped: boolean;
  currentStep: number;
}

function loadState(storageKey: string): OnboardingState {
  try {
    const raw = localStorage.getItem(storageKey) || (storageKey === `${ONBOARDING_KEY}_guest` ? localStorage.getItem(LEGACY_ONBOARDING_KEY) : null);
    if (raw) return JSON.parse(raw);
  } catch { }
  return { tutorialCompleted: false, tutorialSkipped: false, currentStep: 0 };
}

function saveState(storageKey: string, state: OnboardingState) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch { }
}

interface OnboardingContextType {
  isFirstTime: boolean;
  tutorialCompleted: boolean;
  tutorialSkipped: boolean;
  currentStep: number;
  setCurrentStep: (step: number) => void;
  markTutorialCompleted: () => void;
  markTutorialSkipped: () => void;
  saveTutorialProgress: (step: number) => void;
  loading: boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<OnboardingState>({ tutorialCompleted: false, tutorialSkipped: false, currentStep: 0 });
  const [loaded, setLoaded] = useState(false);
  const storageKey = getOnboardingKey(user?.id);

  useEffect(() => {
    const s = loadState(storageKey);
    setState(s);
    saveState(storageKey, s);
    setLoaded(true);
  }, [storageKey]);

  const isFirstTime = loaded && !state.tutorialCompleted && !state.tutorialSkipped;

  const update = (partial: Partial<OnboardingState>) => {
    setState(prev => {
      const next = { ...prev, ...partial };
      saveState(storageKey, next);
      return next;
    });
  };

  const markTutorialCompleted = () => update({ tutorialCompleted: true, tutorialSkipped: false, currentStep: 0 });

  const markTutorialSkipped = () => update({ tutorialCompleted: false, tutorialSkipped: true, currentStep: 0 });

  const saveTutorialProgress = (step: number) => update({ currentStep: step });

  return (
    <OnboardingContext.Provider
      value={{
        isFirstTime,
        tutorialCompleted: state.tutorialCompleted,
        tutorialSkipped: state.tutorialSkipped,
        currentStep: state.currentStep,
        setCurrentStep: (step: number) => update({ currentStep: step }),
        markTutorialCompleted,
        markTutorialSkipped,
        saveTutorialProgress,
        loading: !loaded,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboarding must be used within OnboardingProvider');
  return context;
}
