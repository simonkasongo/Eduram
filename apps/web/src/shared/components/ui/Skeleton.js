import PropTypes from 'prop-types';
import './Skeleton.css';

/**
 * Squelettes de chargement : la forme du contenu à venir s'affiche tout de
 * suite, ce qui évite les sauts de mise en page et paraît plus rapide qu'un
 * texte « Chargement… ». Le texte reste annoncé aux lecteurs d'écran.
 */
export function Skeleton({ width = '100%', height = 14, radius, circle = false, className = '' }) {
  return (
    <span
      className={`ui-skeleton ${className}`.trim()}
      style={{
        width: circle ? height : width,
        height,
        borderRadius: circle ? '50%' : radius,
      }}
      aria-hidden="true"
    />
  );
}

Skeleton.propTypes = {
  width: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  height: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  radius: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  circle: PropTypes.bool,
  className: PropTypes.string,
};

// Largeurs variées pour imiter un vrai paragraphe.
const LARGEURS = ['100%', '92%', '96%', '78%', '88%', '64%'];

export function SkeletonText({ lines = 3 }) {
  return (
    <span className="ui-skeleton-texte" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '60%' : LARGEURS[i % LARGEURS.length]} />
      ))}
    </span>
  );
}

SkeletonText.propTypes = { lines: PropTypes.number };

function SkeletonTable({ rows = 5, columns = 4 }) {
  return (
    <div className="ui-skeleton-table" aria-hidden="true">
      <div className="ui-skeleton-table-ligne ui-skeleton-table-entete">
        {Array.from({ length: columns }, (_, c) => (
          <Skeleton key={c} width="55%" height={10} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div className="ui-skeleton-table-ligne" key={r}>
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton key={c} width={LARGEURS[(r + c) % LARGEURS.length]} />
          ))}
        </div>
      ))}
    </div>
  );
}

SkeletonTable.propTypes = { rows: PropTypes.number, columns: PropTypes.number };

function SkeletonCards({ count = 6 }) {
  return (
    <div className="ui-skeleton-cartes" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="ui-skeleton-carte" key={i}>
          <Skeleton width={44} height={44} radius={10} />
          <Skeleton width="60%" height={16} />
          <SkeletonText lines={2} />
        </div>
      ))}
    </div>
  );
}

SkeletonCards.propTypes = { count: PropTypes.number };

function SkeletonList({ count = 4 }) {
  return (
    <div className="ui-skeleton-liste" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="ui-skeleton-element" key={i}>
          <div className="ui-skeleton-element-entete">
            <Skeleton width="38%" height={16} />
            <Skeleton width={72} height={22} radius={999} />
          </div>
          <SkeletonText lines={2} />
        </div>
      ))}
    </div>
  );
}

SkeletonList.propTypes = { count: PropTypes.number };

function SkeletonStats({ count = 3 }) {
  return (
    <div className="ui-skeleton-stats" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="ui-skeleton-stat" key={i}>
          <Skeleton width={72} height={30} />
          <Skeleton width="50%" height={12} />
        </div>
      ))}
    </div>
  );
}

SkeletonStats.propTypes = { count: PropTypes.number };

const VARIANTES = {
  table: SkeletonTable,
  cards: SkeletonCards,
  list: SkeletonList,
  stats: SkeletonStats,
};

/**
 * Bloc de chargement annoncé (role="status"). `variant` choisit la forme :
 * table, cards, list ou stats ; les autres props sont transmises.
 */
export function LoadingState({ label = 'Chargement…', variant = 'list', ...reste }) {
  const Forme = VARIANTES[variant];
  return (
    <div className="ui-loading" role="status" aria-live="polite" aria-busy="true">
      <span className="ui-visuellement-cache">{label}</span>
      <Forme {...reste} />
    </div>
  );
}

LoadingState.propTypes = {
  label: PropTypes.string,
  variant: PropTypes.oneOf(Object.keys(VARIANTES)),
};

/**
 * Page entière en chargement : en-tête puis contenu. À utiliser quand la
 * page ne peut rien afficher avant d'avoir ses données.
 */
export function PageSkeleton({ label, variant = 'list', ...reste }) {
  return (
    <div className="app-page">
      <div className="ui-skeleton-entete" aria-hidden="true">
        <Skeleton width={110} height={11} />
        <Skeleton width="42%" height={34} />
        <Skeleton width="58%" height={14} />
      </div>
      <LoadingState label={label} variant={variant} {...reste} />
    </div>
  );
}

PageSkeleton.propTypes = {
  label: PropTypes.string,
  variant: PropTypes.oneOf(Object.keys(VARIANTES)),
};
