import { forwardRef } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import './Button.css';

/**
 * Bouton de l'application. Avec `to`, rend un lien de navigation ; avec
 * `href`, un lien externe ; sinon un <button> (type="button" par défaut).
 */
const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    icon = null,
    block = false,
    to,
    href,
    type = 'button',
    disabled = false,
    className = '',
    children,
    ...reste
  },
  ref
) {
  const classes = [
    'btn',
    `btn-${variant}`,
    size !== 'md' && `btn-${size}`,
    block && 'btn-block',
    loading && 'btn-loading',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const contenu = (
    <>
      {loading ? <span className="btn-spinner" aria-hidden="true" /> : icon}
      {children}
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} {...reste}>
        {contenu}
      </Link>
    );
  }
  if (href) {
    return (
      <a ref={ref} href={href} className={classes} {...reste}>
        {contenu}
      </a>
    );
  }
  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...reste}
    >
      {contenu}
    </button>
  );
});

Button.propTypes = {
  variant: PropTypes.oneOf(['primary', 'secondary', 'accent', 'ghost', 'danger']),
  size: PropTypes.oneOf(['sm', 'md']),
  loading: PropTypes.bool,
  icon: PropTypes.node,
  block: PropTypes.bool,
  to: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  href: PropTypes.string,
  type: PropTypes.oneOf(['button', 'submit', 'reset']),
  disabled: PropTypes.bool,
  className: PropTypes.string,
  children: PropTypes.node,
};

export default Button;
