import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import { IconFermer } from '../icons/Icons';
import './Modal.css';

const SELECTEUR_FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Fenêtre modale : rendue dans <body>, focus piégé à l'intérieur, Échap et
 * clic sur le voile ferment, le focus revient ensuite à l'élément d'origine.
 */
function Modal({ open, onClose, title, description, children, footer, size = 'md', initialFocusRef }) {
  const idTitre = useId();
  const idDescription = useId();
  const panneau = useRef(null);
  // Toujours la dernière version de onClose, sans réinstaller les écouteurs.
  const fermer = useRef(onClose);
  fermer.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const precedent = document.activeElement;
    document.body.classList.add('app-defilement-bloque');

    const cible =
      initialFocusRef?.current || panneau.current?.querySelector(SELECTEUR_FOCUSABLE) || panneau.current;
    cible?.focus();

    const auClavier = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        fermer.current();
        return;
      }
      if (event.key !== 'Tab' || !panneau.current) return;
      const elements = [...panneau.current.querySelectorAll(SELECTEUR_FOCUSABLE)];
      if (elements.length === 0) {
        event.preventDefault();
        return;
      }
      const premier = elements[0];
      const dernier = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === premier) {
        event.preventDefault();
        dernier.focus();
      } else if (!event.shiftKey && document.activeElement === dernier) {
        event.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener('keydown', auClavier);

    return () => {
      document.removeEventListener('keydown', auClavier);
      document.body.classList.remove('app-defilement-bloque');
      if (precedent && typeof precedent.focus === 'function') precedent.focus();
    };
  }, [open, initialFocusRef]);

  if (!open) return null;

  return createPortal(
    <div className="ui-modal-voile" onMouseDown={(event) => event.target === event.currentTarget && fermer.current()}>
      <div
        ref={panneau}
        className={`ui-modal ui-modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitre}
        aria-describedby={description ? idDescription : undefined}
        tabIndex={-1}
      >
        <div className="ui-modal-entete">
          <h2 className="ui-modal-titre" id={idTitre}>
            {title}
          </h2>
          <button type="button" className="ui-modal-fermer" onClick={onClose} aria-label="Fermer">
            <IconFermer size={20} />
          </button>
        </div>
        {description && (
          <p className="ui-modal-description" id={idDescription}>
            {description}
          </p>
        )}
        {children && <div className="ui-modal-corps">{children}</div>}
        {footer && <div className="ui-modal-pied">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

Modal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  title: PropTypes.node.isRequired,
  description: PropTypes.node,
  children: PropTypes.node,
  footer: PropTypes.node,
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  initialFocusRef: PropTypes.shape({ current: PropTypes.any }),
};

export default Modal;
