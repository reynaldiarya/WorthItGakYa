import { Database, RotateCcw, Scale } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Alternatives } from './components/Alternatives';
import { Results } from './components/Results';
import { Sources } from './components/Sources';
import { StepNavigation } from './components/StepNavigation';
import { WeightEditor } from './components/WeightEditor';
import { catalog } from './lib/catalog';
import { defaultReferenceYear } from './lib/data';
import {
  criterionFieldId,
  maxOffers,
  minOffers,
  newCriterion,
  newDecision,
  newOffer,
  offerFieldId,
  validateOffer,
  validateSettings,
  valueField,
} from './lib/decision';
import { loadDecision, resetStoredDecision, saveDecision } from './lib/storage';

import type { Criterion, Offer, Step } from './lib/decision';

const defaultYear = defaultReferenceYear(catalog.years, new Date().getFullYear());
const newId = () => crypto.getRandomValues(new Uint32Array(2)).join('-');

export default function App() {
  const [decision, setDecision] = useState(() => loadDecision(catalog, defaultYear));
  const [reached, setReached] = useState(decision.step);
  const [showSources, setShowSources] = useState(false);
  const [showOfferErrors, setShowOfferErrors] = useState(false);
  const [showSettingsErrors, setShowSettingsErrors] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ id: string }>();
  const resetDialog = useRef<HTMLDialogElement>(null);
  const { offers, criteria, step } = decision;
  const activeOffer = offers.find(({ id }) => id === decision.activeOffer) ?? offers[0];
  const offerValidation = offers.map((offer) => ({
    offer,
    errors: validateOffer(catalog, offer, criteria),
  }));
  const allOfferErrors = Object.assign({}, ...offerValidation.map(({ errors }) => errors));
  const settingsErrors = showSettingsErrors ? validateSettings(decision) : {};
  const valueErrors = Object.fromEntries(
    offers.flatMap((offer) =>
      criteria.flatMap(({ id }) => {
        const key = offerFieldId(offer.id, valueField(id));
        return allOfferErrors[key] ? [[key, allOfferErrors[key]]] : [];
      })
    )
  );

  useEffect(() => saveDecision(decision), [decision]);
  useEffect(() => {
    if (!focusRequest) return;
    const requested = document.getElementById(focusRequest.id);
    if (requested) {
      const details = requested.closest('details');
      if (details) details.open = true;
      requested.focus();
    }
  }, [focusRequest]);

  function updateOffer(id: string, patch: Partial<Offer>) {
    setDecision((current) => ({
      ...current,
      offers: current.offers.map((offer) => (offer.id === id ? { ...offer, ...patch } : offer)),
    }));
  }

  function addOffer() {
    if (offers.length >= maxOffers) return;
    const offer = newOffer(newId(), defaultYear);
    setDecision((current) => ({
      ...current,
      offers: [...current.offers, offer],
      activeOffer: offer.id,
    }));
    setFocusRequest({ id: offerFieldId(offer.id, 'name') });
  }

  function removeOffer() {
    if (offers.length <= minOffers) return;
    const index = offers.findIndex(({ id }) => id === activeOffer.id);
    const remaining = offers.filter(({ id }) => id !== activeOffer.id);
    const next = remaining[Math.min(index, remaining.length - 1)].id;
    setDecision((current) => ({ ...current, offers: remaining, activeOffer: next }));
    setFocusRequest({ id: `tab-${next}` });
  }

  function updateCriterion(id: string, patch: Partial<Criterion>) {
    setDecision((current) => ({
      ...current,
      criteria: current.criteria.map((criterion) =>
        criterion.id === id ? { ...criterion, ...patch } : criterion
      ),
    }));
  }

  function addCriterion() {
    const criterion = newCriterion(newId());
    setDecision((current) => ({ ...current, criteria: [...current.criteria, criterion] }));
    setFocusRequest({ id: criterionFieldId(criterion.id, 'name') });
  }

  function removeCriterion(id: string) {
    if (criteria.length <= 1) return;
    const index = criteria.findIndex((criterion) => criterion.id === id);
    const remaining = criteria.filter((criterion) => criterion.id !== id);
    setDecision((current) => ({
      ...current,
      criteria: remaining,
      offers: current.offers.map((offer) => {
        const values = { ...offer.values };
        delete values[id];
        return { ...offer, values };
      }),
    }));
    setFocusRequest({
      id: criterionFieldId(remaining[Math.min(index, remaining.length - 1)].id, 'name'),
    });
  }

  function navigate(next: Step) {
    if (next > step) {
      setShowOfferErrors(true);
      if (next === 3) setShowSettingsErrors(true);
      const invalid = offerValidation.find(({ errors }) => Object.keys(errors).length > 0);
      if (invalid) {
        const firstField = Object.keys(invalid.errors)[0];
        if (step === 2 && firstField in valueErrors) {
          setFocusRequest({ id: firstField });
        } else {
          setDecision((current) => ({ ...current, step: 1, activeOffer: invalid.offer.id }));
          setFocusRequest({ id: firstField });
        }
        return;
      }
      if (next === 3) {
        const firstError = Object.keys(validateSettings(decision))[0];
        if (firstError) {
          setDecision((current) => ({ ...current, step: 2 }));
          setFocusRequest({ id: firstError });
          return;
        }
      }
    }
    setReached((current) => (current > next ? current : next));
    setDecision((current) => ({ ...current, step: next }));
    setFocusRequest({ id: 'step-title' });
  }

  function toggleSources(visible: boolean) {
    setShowSources(visible);
    setFocusRequest({ id: visible ? 'sources-title' : 'step-title' });
  }

  function reset() {
    resetDialog.current?.close();
    resetStoredDecision();
    setDecision(newDecision(defaultYear));
    setReached(1);
    setShowSources(false);
    setShowOfferErrors(false);
    setShowSettingsErrors(false);
    setFocusRequest({ id: 'step-title' });
  }

  return (
    <>
      <a className="skip-link no-print" href="#main">
        Lewati ke isi
      </a>
      <header className="no-print border-b border-line bg-panel">
        <div className="site-width flex min-h-16 items-center justify-between gap-2 py-2">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="brand-mark">
              <Scale className="size-[21px]" aria-hidden="true" strokeWidth={1.8} />
            </span>
            <span className="text-[15px] font-extrabold tracking-tight sm:text-lg">
              Worth It Gak Ya?
            </span>
          </div>
          <button
            type="button"
            className="button button-plain header-source"
            onClick={() => toggleSources(!showSources)}
            aria-pressed={showSources}
          >
            <Database className="size-4" aria-hidden="true" /> Sumber data
          </button>
        </div>
      </header>

      <main id="main" className="site-width grow pt-4 pb-10 sm:pt-6" tabIndex={-1}>
        {showSources ? (
          <Sources catalog={catalog} onBack={() => toggleSources(false)} />
        ) : (
          <>
            {step === 1 && (
              <section className="intro workbench no-print" aria-labelledby="intro-title">
                <div>
                  <h1 id="intro-title" className="intro-title">
                    Tawaran ini <em>layak diambil?</em>
                  </h1>
                  <p className="page-description max-w-[66ch] text-pretty">
                    Bandingkan gaji, biaya hidup, dan prioritas karier dengan metode SAW.
                  </p>
                </div>
                <div className="intro-art" aria-hidden="true" />
              </section>
            )}
            <StepNavigation step={step} reached={reached} onNavigate={navigate} />
            <div className="mt-5 sm:mt-6">
              {step === 1 && (
                <Alternatives
                  catalog={catalog}
                  active={activeOffer}
                  offers={offers}
                  criteria={criteria}
                  errors={showOfferErrors ? allOfferErrors : {}}
                  onSelect={(activeOffer) =>
                    setDecision((current) => ({ ...current, activeOffer }))
                  }
                  onAdd={addOffer}
                  onRemove={removeOffer}
                  onUpdate={(patch) => updateOffer(activeOffer.id, patch)}
                  onNext={() => navigate(2)}
                />
              )}
              {step === 2 && (
                <WeightEditor
                  decision={decision}
                  errors={{ ...(showSettingsErrors ? valueErrors : {}), ...settingsErrors }}
                  onUpdateCriterion={updateCriterion}
                  onThreshold={(key, value) =>
                    setDecision((current) => ({
                      ...current,
                      thresholds: { ...current.thresholds, [key]: value },
                    }))
                  }
                  onValue={(offerId, criterionId, value) =>
                    setDecision((current) => ({
                      ...current,
                      offers: current.offers.map((offer) =>
                        offer.id === offerId
                          ? { ...offer, values: { ...offer.values, [criterionId]: value } }
                          : offer
                      ),
                    }))
                  }
                  onAdd={addCriterion}
                  onRemove={removeCriterion}
                  onBack={() => navigate(1)}
                  onNext={() => navigate(3)}
                />
              )}
              {step === 3 && (
                <Results decision={decision} catalog={catalog} onBack={() => navigate(2)} />
              )}
            </div>
          </>
        )}
      </main>
      <footer className="border-t border-line bg-panel">
        <div className="site-width flex flex-wrap items-center justify-between gap-3 py-4">
          <p className="max-w-2xl text-xs leading-relaxed text-muted">
            Angka hanya acuan. Verifikasi UMK pada SK gubernur dan harga kos pada kondisi
            sebenarnya.
          </p>
          <button
            type="button"
            className="button button-plain no-print text-xs"
            onClick={() => resetDialog.current?.showModal()}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" /> Reset isian
          </button>
        </div>
      </footer>

      <dialog
        ref={resetDialog}
        aria-labelledby="reset-title"
        aria-describedby="reset-description"
        className="panel no-print m-auto w-[calc(100%-2rem)] max-w-sm p-6 text-ink backdrop:bg-black/55"
      >
        <h2 id="reset-title" className="text-lg font-extrabold tracking-tight">
          Reset semua isian?
        </h2>
        <p id="reset-description" className="mt-2 text-sm leading-relaxed text-muted">
          Semua tawaran, perubahan kriteria, dan pengaturan skor akan dihapus dari peramban ini.
        </p>
        <form method="dialog" className="mt-5 flex justify-end gap-2">
          <button className="button button-secondary" autoFocus>
            Batal
          </button>
          <button type="button" className="button button-danger" onClick={reset}>
            Reset isian
          </button>
        </form>
      </dialog>
    </>
  );
}
