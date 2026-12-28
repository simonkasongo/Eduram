# Eduram

Plateforme **fullstack** de gestion scolaire pour les écoles de la République démocratique du Congo.

Le dépôt contient **deux applications** et **un contrat partagé** :

| Couche | Dossier | Rôle |
|--------|---------|------|
| **Frontend** | `apps/web` | Interface React (Create React App) |
| **Backend** | `apps/api` | API Express (JSON, JWT, RBAC) |
| **Partagé** | `packages/shared` | Rôles, permissions, catalogues (notes, bulletins, paiement…) |

```
Navigateur  →  Frontend (React, :3000)
                    │
                    │  /api  (proxy en local, URL distante en production)
                    ▼
              Backend (Express, :4000)
                    │
                    ▼
              Base de données
              • Local  : SQL Server LocalDB
              • Prod   : PostgreSQL Neon (Vercel)
```

## Structure fullstack

```
eduram/
├── apps/
│   ├── web/                 # FRONTEND
│   │   └── src/
│   │       ├── app/         # Shell, auth, routes protégées, modules
│   │       ├── features/    # Pages métier (notes, finances, bulletins…)
│   │       └── shared/      # Client API, RBAC, composants, hors-ligne
│   └── api/                 # BACKEND
│       └── src/
│           ├── modules/     # Routes par domaine
│           ├── db/          # Schéma, seed, connexion
│           ├── middleware/  # JWT, permissions
│           └── services/    # Notifications, configuration des modules
├── packages/
│   └── shared/              # Source de vérité des rôles / permissions
├── COMPTES_DEMO.txt         # Identifiants de test par type de compte
├── package.json             # Workspaces npm (monorepo)
└── README.md
```

Après modification de `packages/shared`, régénérer le miroir frontend :

```bash
npm run sync:rbac
```

---

## Prérequis (développement local)

- Node.js ≥ 20
- SQL Server LocalDB `(localdb)\MSSQLLocalDB`
- ODBC Driver 17 ou 18 for SQL Server
- `sqlcmd` dans le PATH

## Démarrage local

```bash
# À la racine du dépôt
npm install

sqlcmd -S "(localdb)\MSSQLLocalDB" -Q "IF DB_ID('Eduram') IS NULL CREATE DATABASE Eduram;"

npm run db:migrate
npm run db:seed

# Terminal 1 — backend
npm run dev:api

# Terminal 2 — frontend
npm run dev:web
```

- Frontend : http://localhost:3000
- Backend  : http://localhost:4000/api/health

Les comptes de test sont listés dans **[COMPTES_DEMO.txt](./COMPTES_DEMO.txt)**.  
Mot de passe commun : `Demo123!`

## Tests

```bash
npm test
```

---

## 1. Déposer Eduram sur GitHub

Le projet est déjà un dépôt Git. Il reste à le publier sur GitHub.

### 1.1 Créer le dépôt distant

Sur [github.com/new](https://github.com/new) :

- Nom : `eduram`
- Visibilité : privée (recommandé) ou publique
- **Ne pas** cocher « Add a README » (le dépôt local en a déjà un)

### 1.2 Premier envoi

Dans un terminal, à la racine d’`eduram` :

```bash
git add .
git status
git commit -m "Publier Eduram (frontend, backend, contrat partagé)."
git branch -M main
git remote add origin https://github.com/VOTRE_COMPTE/eduram.git
git push -u origin main
```

Avec GitHub CLI (`gh`) :

```bash
gh repo create eduram --private --source=. --remote=origin --push
```

### 1.3 Ne jamais pousser les secrets

Le fichier `.gitignore` exclut déjà `.env`. Vérifiez avant le push :

```bash
git status
```

Aucun `apps/api/.env` ni mot de passe de production ne doit apparaître.

---

## 2. Déployer sur Vercel (fullstack)

Vercel héberge le **frontend** (site statique) et le **backend** (fonction serverless).  
La base de production est **PostgreSQL Neon**, créée **depuis Vercel** (Storage).

LocalDB / ODBC ne fonctionnent pas sur Vercel. Le backend de production doit parler à Neon (`DATABASE_URL`).

### 2.1 Importer le dépôt

1. Aller sur [vercel.com](https://vercel.com) et se connecter avec GitHub.
2. **Add New… → Project** → sélectionner `eduram`.
3. Créer **deux** projets Vercel à partir du même dépôt :

| Projet Vercel | Root Directory | Framework |
|---------------|----------------|-----------|
| `eduram-web` (frontend) | `apps/web` | Create React App |
| `eduram-api` (backend)  | `apps/api` | Other |

### 2.2 Base PostgreSQL Neon (depuis Vercel)

1. Ouvrir le projet **`eduram-api`** sur Vercel.
2. Onglet **Storage** → **Create Database** → **Neon Postgres**.
3. Région : la plus proche (ex. Francfort).
4. Valider. Vercel **injecte tout seul** `DATABASE_URL` et `DATABASE_URL_UNPOOLED` dans le projet `eduram-api`. Tu n’as **rien à coller**.
5. Pour vérifier : projet **`eduram-api`** → **Settings → Environment Variables**. Tu dois voir `DATABASE_URL` (cadenas / gérée par Storage). Ne la recopie pas dans `eduram-web` : seul le backend s’en sert.
6. Relier la base à `eduram-web` (Storage → Connect) n’est **pas** nécessaire.

### 2.3 Variables d’environnement

**Backend (`eduram-api`) — Production, Preview, Development :**

| Variable | Valeur |
|----------|--------|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | chaîne longue aléatoire (jamais `eduram-dev-secret`) |
| `JWT_EXPIRES_IN` | `8h` |
| `DATABASE_URL` | **ne pas créer à la main** — déjà injectée par Storage / Neon |
| `CORS_ORIGIN` | URL HTTPS du frontend, ex. `https://eduram-web.vercel.app` |

**Frontend (`eduram-web`) :**

| Variable | Valeur |
|----------|--------|
| `REACT_APP_API_URL` | facultatif : `apps/web/vercel.json` envoie déjà `/api` vers `eduram-api` |
| `REACT_APP_AFFICHER_COMPTES_DEMO` | facultatif : `true` pour afficher les comptes démo sur la page de connexion (déploiement de démonstration). Absent = masqués en production ; toujours visibles avec `npm start`. |

Après chaque changement de variable : **Deployments → … → Redeploy**.

`CORS_ORIGIN` : URL du frontend **sans slash final** (`https://eduram-web.vercel.app`).

### 2.4 Frontend — build Vercel

Dans le projet `eduram-web` :

- Framework Preset : **Create React App**
- Root Directory : `apps/web`
- Build Command : `npm run build`
- Output Directory : `build`
- Install Command : depuis la racine du monorepo, Vercel doit installer les workspaces :

```
cd ../.. && npm install
```

Si le preset CRA depuis `apps/web` ne voit pas `@eduram/shared`, définissez plutôt :

- Root Directory : `.` (racine du monorepo)
- Build Command : `npm run build --workspace=@eduram/web`
- Output Directory : `apps/web/build`

Le fichier `apps/web/vercel.json` envoie `/api/...` vers le backend (`eduram-api`) et le reste des URLs vers `index.html` (React Router).

### 2.5 Backend — Express sur Vercel

En local, `src/index.js` continue d’appeler `app.listen()`.  
Sur Vercel, le point d’entrée est `apps/api/api/index.js` (déjà dans le dépôt) :

```js
import { createApp } from '../src/app.js';
export default createApp();
```

Le fichier `apps/api/vercel.json` redirige toutes les requêtes vers cette fonction :

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/api" }]
}
```

### 2.6 Porter le schéma vers PostgreSQL (Neon)

Le code le fait déjà : `DATABASE_URL` (injectée par Vercel Storage) bascule l’API sur PostgreSQL ; sans cette variable, le local reste sur SQL Server / ODBC.

Fichiers concernés :

- `apps/api/src/db/schema.postgres.sql` — schéma Neon
- `apps/api/src/db/pool.js` — `pg` si `DATABASE_URL`, sinon ODBC
- `apps/api/src/db/sqlPostgres.js` — traduction T-SQL (`?`, `TOP`, `OUTPUT INSERTED`, …) vers PostgreSQL

**Une fois**, appliquer le schéma (et éventuellement le seed) sur Neon.

**Option A — depuis votre PC**, avec la chaîne **unpooled** (Settings Vercel → Environment Variables → `DATABASE_URL_UNPOOLED`, ou dashboard Neon → Connection string → « direct ») :

```bash
# À la racine du dépôt. Collez l’URL entre guillemets.
set DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require
# migrate et seed effacent la base : sur une base distante, ils exigent
# une confirmation qui nomme la base visée.
set EDURAM_CONFIRMER_BASE=neondb
npm run db:migrate
npm run db:seed
```

Sous PowerShell :

```powershell
$env:DATABASE_URL = "postgresql://...neon.tech/neondb?sslmode=require"
$env:EDURAM_CONFIRMER_BASE = "neondb"
npm run db:migrate
npm run db:seed
```

`db:migrate` recrée une base vide. Pour ajouter les nouvelles tables à une base existante sans toucher aux données : `npm run db:maj` (base distante : préciser `EDURAM_CONFIRMER_BASE=<nom>`).

**Option B — SQL Editor Neon** : dashboard Neon (lien depuis Vercel → Storage → Open in Neon) → **SQL Editor** → coller le contenu de `apps/api/src/db/schema.postgres.sql` → Run. Puis lancer le seed (option A) pour les comptes démo.

Sans migrate, `/api/health` peut répondre `ok` (simple `SELECT 1`) alors que login échoue : les tables n’existent pas encore.

### 2.7 Vérifier le déploiement

1. Ouvrir `https://eduram-api.vercel.app/api/health` → `{ "status": "ok" }`
2. Ouvrir `https://eduram-web.vercel.app`
3. Se connecter avec un compte de [COMPTES_DEMO.txt](./COMPTES_DEMO.txt) **uniquement si le seed a été exécuté contre Neon**

En cas d’erreur CORS : `CORS_ORIGIN` du backend doit être **exactement** l’URL du frontend (sans slash final).

### 2.8 Mises à jour suivantes

```bash
git add .
git commit -m "Décrire le changement."
git push origin main
```

Vercel redéploie automatiquement frontend et backend.

---

## Rôles et sécurité

Les permissions vivent dans `packages/shared` (backend) et sont recopiées dans `apps/web/src/shared/rbac`.  
Les routes API utilisent `exigerPermissions` / `exigerRoles`.
