import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import HeroSection from './components/HeroSection';
import ResumeUploadCard from './components/ResumeUploadCard';
import JobDescriptionCard from './components/JobDescriptionCard';
import FeatureOptionGrid from './components/FeatureOptionGrid';
import PrimaryActionSection from './components/PrimaryActionSection';
import ResultPage from './components/ResultPage';

const DB_NAME = 'resume-assistant';
const DB_STORE = 'files';
const DB_KEY = 'resume';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => e.target.result.createObjectStore(DB_STORE);
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}
async function saveFileToDB(file) {
  const db = await openDB();
  const buf = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put({ buf, name: file.name, type: file.type }, DB_KEY);
    tx.oncomplete = resolve;
    tx.onerror = (e) => reject(e.target.error);
  });
}
async function loadFileFromDB() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).get(DB_KEY);
    req.onsuccess = (e) => {
      const r = e.target.result;
      resolve(r ? new File([r.buf], r.name, { type: r.type }) : null);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}
async function clearFileFromDB() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(DB_KEY);
    tx.oncomplete = resolve;
    tx.onerror = (e) => reject(e.target.error);
  });
}
// ─────────────────────────────────────────────────────────────


function classifyHttpError(status, message = '') {
  const info = {
    type: status === 429 ? 'quota' : 'server',
    title: status === 429 ? 'Rate limit reached' : 'Analysis failed',
    hint: message || `HTTP ${status}`,
  };
  const err = new Error(message);
  err.errorInfo = info;
  return err;
}

function classifyNetworkError(err) {
  if (err.message === 'Failed to fetch') {
    return { type: 'network', title: 'Unable to connect', hint: 'Check your connection and try again.' };
  }
  return { type: 'unknown', title: 'Request failed', hint: err.message };
}

// ─────────────────────────────────────────────────────────────

export default function App() {

  const [view, setView] = useState('input');

  const [resumeFile, setResumeFile] = useState(null);
  const [uploadState, setUploadState] = useState('idle');   // 'idle'|'uploading'|'success'
  const [uploadProgress, setUploadProgress] = useState(0);

  const [jd, setJd] = useState(() => localStorage.getItem('resume-assistant-jd') || '');
  const jdSaveTimer = useRef(null);

  const [selectedAction, setSelectedAction] = useState(null);

  const [errors, setErrors] = useState({ resume: false, jd: false, feature: false });
  const [shaking, setShaking] = useState({ resume: false, jd: false, feature: false });

  const [analysisState, setAnalysisState] = useState('idle'); // 'idle'|'analyzing'|'done'|'error'
  const [result, setResult] = useState('');
  const [error, setError] = useState(null); // { type, title, hint } | null

  useEffect(() => {
    loadFileFromDB()
      .then((file) => {
        if (file) {
          setResumeFile(file);
          setUploadState('success');
          setUploadProgress(100);
        }
      })
      .catch(() => {});
  }, []);

  const handleJdChange = (val) => {
    setJd(val);
    if (val.trim()) setErrors((e) => ({ ...e, jd: false }));
    clearTimeout(jdSaveTimer.current);
    jdSaveTimer.current = setTimeout(() => {
      localStorage.setItem('resume-assistant-jd', val);
    }, 500);
  };

  const handleJdDelete = () => {
    clearTimeout(jdSaveTimer.current);
    setJd('');
    localStorage.removeItem('resume-assistant-jd');
  };

  const handleFileSelect = useCallback((file) => {

    if (!file) {
      setResumeFile(null);
      setUploadState('idle');
      setUploadProgress(0);
      clearFileFromDB().catch(() => {});
      return;
    }

    setErrors((e) => ({ ...e, resume: false }));
    setResumeFile(file);
    setUploadState('success');
    setUploadProgress(100);
    saveFileToDB(file).catch(() => {});
  }, []);

  const handleSelectAction = (action) => {
    setSelectedAction(action);
    setErrors((e) => ({ ...e, feature: false }));
  };

  const triggerShake = (keys) => {
    setShaking((prev) => {
      const next = { ...prev };
      keys.forEach((k) => { next[k] = true; });
      return next;
    });
    setTimeout(() => setShaking({ resume: false, jd: false, feature: false }), 500);
  };

  const handleValidationFail = () => {
    const resumeOk = uploadState === 'success';
    const jdOk = jd.trim().length > 0;

    const newErrors = {
      resume: !resumeOk,
      jd: !jdOk,
      feature: !selectedAction,
    };
    setErrors(newErrors);
    const shakingKeys = Object.entries(newErrors).filter(([, v]) => v).map(([k]) => k);
    triggerShake(shakingKeys);
  };


  const handleStart = async () => {
    const action = selectedAction || 'match_score';

    setAnalysisState('analyzing');
    setResult('');
    setError(null);

    try {
      const formData = new FormData();
      formData.append('action', action);
      formData.append('resume', resumeFile);
      formData.append('jd', jd.trim());

      const res = await fetch('/api/analyze', { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok) {
        const err = classifyHttpError(res.status, data.error);

        throw err;
      }

      setAnalysisState('done');
      setResult(data.answer || '');

      setView('result');
    } catch (err) {
      console.error('[Analysis failed]', err);
      setAnalysisState('error');
      setError(err.errorInfo || classifyNetworkError(err));
      setView('result');
    }
  };

  const handleBack = () => {
    setView('input');
    setAnalysisState('idle');

  };


  if (view === 'result') {
    return (
      <ResultPage
        result={result}
        error={error}
        selectedAction={selectedAction}
        onBack={handleBack}
      />
    );
  }

  return (
    <div className="min-h-screen font-sans">
      <Header />
      <HeroSection />

      <main inert={analysisState === 'analyzing' ? '' : undefined} className="max-w-[1100px] mx-auto px-10 pb-32">

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <ResumeUploadCard
            uploadState={uploadState}
            uploadProgress={uploadProgress}
            resumeFile={resumeFile}
            onFileSelect={handleFileSelect}
            hasError={errors.resume}
            shaking={shaking.resume}
          />
          <JobDescriptionCard
            value={jd}
            onChange={handleJdChange}
            onDelete={handleJdDelete}
            hasError={errors.jd}
            shaking={shaking.jd}
          />
        </div>

        <FeatureOptionGrid
          selected={selectedAction}
          onSelect={handleSelectAction}
          hasError={errors.feature}
          shaking={shaking.feature}
        />

        <p className="mt-6 text-center text-sm text-stone-700">
          Your inputs are saved in this browser. Analysis sends both to Google Gemini.
          Remove personal details before continuing.
        </p>
        <PrimaryActionSection
          uploadState={uploadState}
          jd={jd}
          selectedAction={selectedAction}
          analysisState={analysisState}
          onStart={handleStart}
          onValidationFail={handleValidationFail}
        />

      </main>
    </div>
  );
}
