import { Children, cloneElement, forwardRef, isValidElement, useId } from 'react';
import PropTypes from 'prop-types';
import './Field.css';

/**
 * Champ de formulaire : libellé visible, aide et message d'erreur reliés au
 * contrôle (id, aria-describedby, aria-invalid). L'enfant unique est le
 * contrôle (Input, Select, Textarea ou tout élément natif).
 */
export function Field({ label, hint, error, required = false, children, className = '' }) {
  const idAuto = useId();
  const controle = Children.only(children);
  const id = (isValidElement(controle) && controle.props.id) || `champ-${idAuto}`;
  const idAide = hint ? `${id}-aide` : null;
  const idErreur = error ? `${id}-erreur` : null;
  const decrit = [controle.props['aria-describedby'], idAide, idErreur].filter(Boolean).join(' ');

  return (
    <div className={`ui-field ${error ? 'ui-field-erreur' : ''} ${className}`.trim()}>
      <label className="ui-field-label" htmlFor={id}>
        {label}
        {required && (
          <span className="ui-field-requis" aria-hidden="true">
            {' '}*
          </span>
        )}
      </label>
      {cloneElement(controle, {
        id,
        required: required || controle.props.required,
        'aria-describedby': decrit || undefined,
        'aria-invalid': error ? true : controle.props['aria-invalid'],
      })}
      {hint && (
        <p className="ui-field-aide" id={idAide}>
          {hint}
        </p>
      )}
      {error && (
        <p className="ui-field-message-erreur" id={idErreur}>
          {error}
        </p>
      )}
    </div>
  );
}

Field.propTypes = {
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  error: PropTypes.node,
  required: PropTypes.bool,
  children: PropTypes.element.isRequired,
  className: PropTypes.string,
};

export const Input = forwardRef(function Input({ className = '', ...reste }, ref) {
  return <input ref={ref} className={`ui-input ${className}`.trim()} {...reste} />;
});

Input.propTypes = { className: PropTypes.string };

export const Select = forwardRef(function Select({ className = '', children, ...reste }, ref) {
  return (
    <select ref={ref} className={`ui-input ui-select ${className}`.trim()} {...reste}>
      {children}
    </select>
  );
});

Select.propTypes = { className: PropTypes.string, children: PropTypes.node };

export const Textarea = forwardRef(function Textarea({ className = '', ...reste }, ref) {
  return <textarea ref={ref} className={`ui-input ui-textarea ${className}`.trim()} {...reste} />;
});

Textarea.propTypes = { className: PropTypes.string };
