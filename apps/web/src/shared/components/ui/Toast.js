import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconFermer } from '../icons/Icons';
import './Toast.css';

/**
 * Notifications éphémères (« toasts ») pour confirmer une action :
 *
 *   const toast = useToast();
 *   toast.success('Observation enregistrée.');
 *   toast.error('Échec de l’envoi.', { title: 'Paiement' });
 *
 * Les erreurs restent plus longtemps ; survoler ou mettre le focus sur une
 * notification suspend sa disparition. Pour une information à garder sous
 * les yeux (identifiants créés, erreur de chargement), préférer <Alert>.
 */
const ToastContext = createContext(null);

const DUREES = { success: 4500, info: 5000, warning: 7000, danger: 8000 };
const MAX_VISIBLES = 4;
const SYMBOLES = { info: 'i', success: '✓', warning: '!', danger: '!' };

let compteur = 0;

function Toast({ toast, onDismiss }) {
  const [enPause, setEnPause] = useState(false);
  const restant = useRef(toast.duration);
  const debut = useRef(0);

  useEffect(() => {
    if (enPause || !toast.duration) return undefined;
    debut.current = Date.now();
    const minuteur = setTimeout(() => onDismiss(toast.id), restant.current);
    return () => {
      clearTimeout(minuteur);
      restant.current -= Date.now() - debut.current;
    };
  }, [enPause, toast.id, toast.duration, onDismiss]);

  const urgent = toast.tone === 'danger' || toast.tone === 'warning';

  return (
    <div
      className={`ui-toast ui-toast-${toast.tone}`}
      // La zone parente est déjà « polite » ; les erreurs interrompent.
      role={urgent ? 'alert' : undefined}
      onMouseEnter={() => setEnPause(true)}
      onMouseLeave={() => setEnPause(false)}
      onFocus={() => setEnPause(true)}
      onBlur={() => setEnPause(false)}
    >
      <span className="ui-toast-symbole" aria-hidden="true">
        {SYMBOLES[toast.tone]}
      </span>
      <div className="ui-toast-corps">
        {toast.title && <p className="ui-toast-titre">{toast.title}</p>}
        <p className="ui-toast-message">{toast.message}</p>
      </div>
      <button
        type="button"
        className="ui-toast-fermer"
        onClick={() => onDismiss(toast.id)}
        aria-label="Fermer la notification"
      >
        <IconFermer size={16} />
      </button>
    </div>
  );
}

Toast.propTypes = {
  toast: PropTypes.shape({
    id: PropTypes.number.isRequired,
    tone: PropTypes.string.isRequired,
    title: PropTypes.node,
    message: PropTypes.node.isRequired,
    duration: PropTypes.number,
  }).isRequired,
  onDismiss: PropTypes.func.isRequired,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((liste) => liste.filter((t) => t.id !== id));
  }, []);

  const afficher = useCallback((tone, message, options = {}) => {
    compteur += 1;
    const id = compteur;
    const duration = options.duration === undefined ? DUREES[tone] : options.duration;
    setToasts((liste) =>
      [...liste.filter((t) => t.message !== message), { id, tone, message, title: options.title, duration }].slice(
        -MAX_VISIBLES
      )
    );
    return id;
  }, []);

  const api = useMemo(
    () => ({
      success: (message, options) => afficher('success', message, options),
      info: (message, options) => afficher('info', message, options),
      warning: (message, options) => afficher('warning', message, options),
      error: (message, options) => afficher('danger', message, options),
      dismiss,
    }),
    [afficher, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <section className="ui-toasts" aria-label="Notifications" aria-live="polite">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </section>
    </ToastContext.Provider>
  );
}

ToastProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export function useToast() {
  const contexte = useContext(ToastContext);
  if (!contexte) {
    throw new Error('useToast() doit être utilisé à l’intérieur d’un <ToastProvider>.');
  }
  return contexte;
}
