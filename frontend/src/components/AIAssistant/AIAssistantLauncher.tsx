import { lazy, Suspense, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAIAssistant } from '@/contexts/AIAssistantContext';
import styles from './AIAssistantLauncher.module.css';

const AIAssistant = lazy(() => import('./AIAssistant').then((module) => ({ default: module.AIAssistant })));

export function AIAssistantLauncher() {
  const { setIsOpen } = useAIAssistant();
  const [activated, setActivated] = useState(false);
  const launcher = (
    <button type="button" className={styles.button} aria-label="AI Assistant" onClick={() => {
      setIsOpen(true);
      setActivated(true);
    }}><Sparkles size={24} aria-hidden="true" /></button>
  );
  return activated ? <Suspense fallback={launcher}><AIAssistant /></Suspense> : launcher;
}
