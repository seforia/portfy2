import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ChevronLeft, X } from 'lucide-react';
import { useOnboarding } from '../OnboardingContext';

interface TutorialStep {
  icon: string;
  title: string;
  description: string;
  tip: string;
}

export function Tutorial() {
  const { t } = useTranslation();
  const { isFirstTime, markTutorialCompleted, markTutorialSkipped, saveTutorialProgress, currentStep: savedStep } = useOnboarding();
  const [currentStep, setCurrentStep] = useState(savedStep || 0);
  const [showSkipConfirm, setShowSkipConfirm] = useState(false);

  useEffect(() => {
    setCurrentStep(savedStep || 0);
  }, [savedStep]);

  if (!isFirstTime) return null;

  const steps: TutorialStep[] = [
    {
      icon: '🎯',
      title: t('tutorial.step1Title'),
      description: t('tutorial.step1Desc'),
      tip: t('tutorial.step1Tip')
    },
    {
      icon: '📊',
      title: t('tutorial.step2Title'),
      description: t('tutorial.step2Desc'),
      tip: t('tutorial.step2Tip')
    },
    {
      icon: '🤖',
      title: t('tutorial.step3Title'),
      description: t('tutorial.step3Desc'),
      tip: t('tutorial.step3Tip')
    },
    {
      icon: '📈',
      title: t('tutorial.step4Title'),
      description: t('tutorial.step4Desc'),
      tip: t('tutorial.step4Tip')
    },
    {
      icon: '📚',
      title: t('tutorial.step5Title'),
      description: t('tutorial.step5Desc'),
      tip: t('tutorial.step5Tip')
    }
  ];

  const handleNext = async () => {
    if (currentStep < steps.length - 1) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      await saveTutorialProgress(nextStep);
    } else {
      await handleFinish();
    }
  };

  const handlePrev = async () => {
    if (currentStep > 0) {
      const prevStep = currentStep - 1;
      setCurrentStep(prevStep);
      await saveTutorialProgress(prevStep);
    }
  };

  const handleFinish = async () => {
    await markTutorialCompleted();
  };

  const handleSkipClick = () => {
    setShowSkipConfirm(true);
  };

  const handleConfirmSkip = async () => {
    await markTutorialSkipped();
    setShowSkipConfirm(false);
  };

  const handleCancelSkip = () => {
    setShowSkipConfirm(false);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-gradient-to-br from-blue-900 to-purple-900 rounded-2xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden">
          {/* Header */}
          <div className="relative h-32 bg-gradient-to-r from-purple-600 to-blue-600 flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(255,255,255,0.3),transparent)]"></div>
            </div>
            <div className="text-6xl animate-bounce">{steps[currentStep].icon}</div>
            <button
              onClick={handleSkipClick}
              className="absolute top-4 right-4 text-white hover:bg-white/20 p-2 rounded-lg transition"
            >
              <X size={24} />
            </button>
          </div>

          {/* Content */}
          <div className="p-8">
            <h2 className="text-3xl font-bold text-white mb-4">{steps[currentStep].title}</h2>
            <p className="text-lg text-gray-200 mb-6 leading-relaxed">{steps[currentStep].description}</p>
            
            {/* Tip Box */}
            <div className="bg-blue-900/40 border border-blue-500/30 rounded-lg p-4 mb-8">
              <p className="text-sm text-blue-100">{steps[currentStep].tip}</p>
            </div>

            {/* Progress */}
            <div className="flex gap-2 mb-8">
              {steps.map((_, idx) => (
                <div
                  key={idx}
                  className={`h-2 flex-1 rounded-full transition-all ${
                    idx <= currentStep ? 'bg-blue-400' : 'bg-gray-600'
                  }`}
                />
              ))}
            </div>

            {/* Navigation */}
            <div className="flex justify-between items-center">
              <div className="text-gray-300 text-sm">
                {currentStep + 1} / {steps.length}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handlePrev}
                  disabled={currentStep === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition"
                >
                  <ChevronLeft size={20} />
                  {t('tutorial.prev')}
                </button>

                <button
                  onClick={handleNext}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
                >
                  {currentStep === steps.length - 1 ? t('tutorial.finish') : t('tutorial.next')}
                  {currentStep < steps.length - 1 && <ChevronRight size={20} />}
                </button>
              </div>
            </div>

            {/* Skip Link */}
            <div className="text-center mt-6">
              <button
                onClick={handleSkipClick}
                className="text-gray-400 hover:text-gray-200 text-sm transition"
              >
                {t('tutorial.skip')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Skip Confirmation Modal */}
      {showSkipConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60]">
          <div className="bg-gray-900 rounded-xl shadow-2xl max-w-sm w-full mx-4 overflow-hidden border border-gray-700">
            <div className="bg-gradient-to-r from-amber-600 to-orange-600 p-6">
              <h3 className="text-2xl font-bold text-white">{t('tutorial.skipConfirmTitle')}</h3>
            </div>
            
            <div className="p-6">
              <p className="text-gray-300 mb-8 leading-relaxed">{t('tutorial.skipConfirmMessage')}</p>
              
              <div className="flex gap-3">
                <button
                  onClick={handleCancelSkip}
                  className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition font-medium"
                >
                  {t('tutorial.skipConfirmNo')}
                </button>
                <button
                  onClick={handleConfirmSkip}
                  className="flex-1 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition font-medium"
                >
                  {t('tutorial.skipConfirmYes')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
