/* Eduram - schéma SQL Server LocalDB */
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.EvenementCalendrier', 'U') IS NOT NULL DROP TABLE dbo.EvenementCalendrier;
IF OBJECT_ID('dbo.DemandeOuverture', 'U') IS NOT NULL DROP TABLE dbo.DemandeOuverture;
IF OBJECT_ID('dbo.FileSynchronisation', 'U') IS NOT NULL DROP TABLE dbo.FileSynchronisation;
IF OBJECT_ID('dbo.MessageSortant', 'U') IS NOT NULL DROP TABLE dbo.MessageSortant;
IF OBJECT_ID('dbo.TauxChange', 'U') IS NOT NULL DROP TABLE dbo.TauxChange;
IF OBJECT_ID('dbo.OperateurPaiement', 'U') IS NOT NULL DROP TABLE dbo.OperateurPaiement;
IF OBJECT_ID('dbo.Bulletin', 'U') IS NOT NULL DROP TABLE dbo.Bulletin;
IF OBJECT_ID('dbo.PieceJustificative', 'U') IS NOT NULL DROP TABLE dbo.PieceJustificative;
IF OBJECT_ID('dbo.DemandeRetraitEnfant', 'U') IS NOT NULL DROP TABLE dbo.DemandeRetraitEnfant;
IF OBJECT_ID('dbo.DemandeJustification', 'U') IS NOT NULL DROP TABLE dbo.DemandeJustification;
IF OBJECT_ID('dbo.DemandeReinscription', 'U') IS NOT NULL DROP TABLE dbo.DemandeReinscription;
IF OBJECT_ID('dbo.CampagneReinscription', 'U') IS NOT NULL DROP TABLE dbo.CampagneReinscription;
IF OBJECT_ID('dbo.RessourceClasse', 'U') IS NOT NULL DROP TABLE dbo.RessourceClasse;
IF OBJECT_ID('dbo.Ressource', 'U') IS NOT NULL DROP TABLE dbo.Ressource;
IF OBJECT_ID('dbo.DossierRessource', 'U') IS NOT NULL DROP TABLE dbo.DossierRessource;
IF OBJECT_ID('dbo.DeclenchementProtocole', 'U') IS NOT NULL DROP TABLE dbo.DeclenchementProtocole;
IF OBJECT_ID('dbo.ProtocoleAlerte', 'U') IS NOT NULL DROP TABLE dbo.ProtocoleAlerte;
IF OBJECT_ID('dbo.Intervention', 'U') IS NOT NULL DROP TABLE dbo.Intervention;
IF OBJECT_ID('dbo.Observation', 'U') IS NOT NULL DROP TABLE dbo.Observation;
IF OBJECT_ID('dbo.DescripteurSOI', 'U') IS NOT NULL DROP TABLE dbo.DescripteurSOI;
IF OBJECT_ID('dbo.ConfigurationModule', 'U') IS NOT NULL DROP TABLE dbo.ConfigurationModule;
IF OBJECT_ID('dbo.Paiement', 'U') IS NOT NULL DROP TABLE dbo.Paiement;
IF OBJECT_ID('dbo.Facture', 'U') IS NOT NULL DROP TABLE dbo.Facture;
IF OBJECT_ID('dbo.FraisScolaire', 'U') IS NOT NULL DROP TABLE dbo.FraisScolaire;
IF OBJECT_ID('dbo.AbonnementPlateforme', 'U') IS NOT NULL DROP TABLE dbo.AbonnementPlateforme;
IF OBJECT_ID('dbo.Notification', 'U') IS NOT NULL DROP TABLE dbo.Notification;
IF OBJECT_ID('dbo.Message', 'U') IS NOT NULL DROP TABLE dbo.Message;
IF OBJECT_ID('dbo.Annonce', 'U') IS NOT NULL DROP TABLE dbo.Annonce;
IF OBJECT_ID('dbo.Presence', 'U') IS NOT NULL DROP TABLE dbo.Presence;
IF OBJECT_ID('dbo.SoumissionDevoir', 'U') IS NOT NULL DROP TABLE dbo.SoumissionDevoir;
IF OBJECT_ID('dbo.Devoir', 'U') IS NOT NULL DROP TABLE dbo.Devoir;
IF OBJECT_ID('dbo.Evaluation', 'U') IS NOT NULL DROP TABLE dbo.Evaluation;
IF OBJECT_ID('dbo.EmploiDuTemps', 'U') IS NOT NULL DROP TABLE dbo.EmploiDuTemps;
IF OBJECT_ID('dbo.AttributionCours', 'U') IS NOT NULL DROP TABLE dbo.AttributionCours;
IF OBJECT_ID('dbo.Inscription', 'U') IS NOT NULL DROP TABLE dbo.Inscription;
IF OBJECT_ID('dbo.ParentEleve', 'U') IS NOT NULL DROP TABLE dbo.ParentEleve;
IF OBJECT_ID('dbo.ProfilEnseignant', 'U') IS NOT NULL DROP TABLE dbo.ProfilEnseignant;
IF OBJECT_ID('dbo.ProfilParent', 'U') IS NOT NULL DROP TABLE dbo.ProfilParent;
IF OBJECT_ID('dbo.ProfilEleve', 'U') IS NOT NULL DROP TABLE dbo.ProfilEleve;
IF OBJECT_ID('dbo.Cours', 'U') IS NOT NULL DROP TABLE dbo.Cours;
IF OBJECT_ID('dbo.Classe', 'U') IS NOT NULL DROP TABLE dbo.Classe;
IF OBJECT_ID('dbo.SectionOption', 'U') IS NOT NULL DROP TABLE dbo.SectionOption;
IF OBJECT_ID('dbo.Periode', 'U') IS NOT NULL DROP TABLE dbo.Periode;
IF OBJECT_ID('dbo.AnneeScolaire', 'U') IS NOT NULL DROP TABLE dbo.AnneeScolaire;
IF OBJECT_ID('dbo.JournalActivite', 'U') IS NOT NULL DROP TABLE dbo.JournalActivite;
IF OBJECT_ID('dbo.Utilisateur', 'U') IS NOT NULL DROP TABLE dbo.Utilisateur;
IF OBJECT_ID('dbo.Etablissement', 'U') IS NOT NULL DROP TABLE dbo.Etablissement;
IF OBJECT_ID('dbo.ReseauScolaire', 'U') IS NOT NULL DROP TABLE dbo.ReseauScolaire;
GO

/* Regroupement au-dessus de l'établissement : réseau conventionné, coordination
   ou sous-division provinciale de l'EPST. Facultatif : une école indépendante
   n'y est rattachée par aucun lien. */
CREATE TABLE dbo.ReseauScolaire (
  Id            INT IDENTITY(1,1) PRIMARY KEY,
  Nom           NVARCHAR(200) NOT NULL,
  Sigle         NVARCHAR(40)  NULL,
  Type          NVARCHAR(60)  NOT NULL,
  Province      NVARCHAR(80)  NULL,
  Ville         NVARCHAR(80)  NULL,
  Telephone     NVARCHAR(40)  NULL,
  Email         NVARCHAR(150) NULL,
  Statut        NVARCHAR(40)  NOT NULL CONSTRAINT DF_Reseau_Statut DEFAULT ('actif'),
  DateCreation  DATE          NOT NULL CONSTRAINT DF_Reseau_Date DEFAULT (CONVERT(date, GETDATE()))
);

CREATE TABLE dbo.Etablissement (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  ReseauScolaireId  INT NULL REFERENCES dbo.ReseauScolaire(Id),
  Nom               NVARCHAR(200) NOT NULL,
  Sigle             NVARCHAR(40)  NOT NULL,
  Type              NVARCHAR(60)  NOT NULL,
  StatutLegal       NVARCHAR(60)  NOT NULL CONSTRAINT DF_Etab_StatutLegal DEFAULT ('prive'),
  NumeroMinistere   NVARCHAR(80)  NULL,
  Province          NVARCHAR(80)  NOT NULL,
  Ville             NVARCHAR(80)  NOT NULL,
  Commune           NVARCHAR(80)  NULL,
  Adresse           NVARCHAR(250) NULL,
  Telephone         NVARCHAR(40)  NULL,
  Email             NVARCHAR(150) NULL,
  CouleurMarque     NVARCHAR(20)  NULL,
  DeviseReference   NVARCHAR(10)  NOT NULL CONSTRAINT DF_Etab_Devise DEFAULT ('USD'),
  DeviseSecondaire  NVARCHAR(10)  NULL CONSTRAINT DF_Etab_Devise2 DEFAULT ('CDF'),
  CanalNotification NVARCHAR(40)  NOT NULL CONSTRAINT DF_Etab_Canal DEFAULT ('sms'),
  PlanAbonnement    NVARCHAR(40)  NOT NULL CONSTRAINT DF_Etab_Plan DEFAULT ('essai'),
  Statut            NVARCHAR(40)  NOT NULL CONSTRAINT DF_Etab_Statut DEFAULT ('actif'),
  DateCreation      DATE          NOT NULL CONSTRAINT DF_Etab_Date DEFAULT (CONVERT(date, GETDATE())),
  CONSTRAINT CK_Etab_Devise CHECK (DeviseReference IN (N'USD', N'CDF') AND (DeviseSecondaire IS NULL OR DeviseSecondaire IN (N'USD', N'CDF'))),
  CONSTRAINT CK_Etab_Canal CHECK (CanalNotification IN (N'sms', N'whatsapp', N'email'))
);

/* Email et Telephone sont tous deux des identifiants de connexion possibles.
   En RDC le téléphone est souvent le seul canal fiable d'un tuteur : Email est
   donc facultatif, et l'unicité est portée par des index filtrés plus bas. */
CREATE TABLE dbo.Utilisateur (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NULL REFERENCES dbo.Etablissement(Id),
  Role              NVARCHAR(40)  NOT NULL,
  Email             NVARCHAR(150) NULL,
  MotDePasseHash    NVARCHAR(200) NOT NULL,
  Nom               NVARCHAR(80)  NOT NULL,
  Postnom           NVARCHAR(80)  NULL,
  Prenom            NVARCHAR(80)  NULL,
  Telephone         NVARCHAR(40)  NULL,
  TelephoneVerifie  BIT           NOT NULL CONSTRAINT DF_User_TelVerif DEFAULT (0),
  CanalPrefere      NVARCHAR(40)  NOT NULL CONSTRAINT DF_User_Canal DEFAULT ('sms'),
  PhotoUrl          NVARCHAR(300) NULL,
  StatutCompte      NVARCHAR(40)  NOT NULL CONSTRAINT DF_User_Statut DEFAULT ('actif'),
  DoitChangerMotDePasse BIT       NOT NULL CONSTRAINT DF_User_ChgMdp DEFAULT (0),
  DerniereConnexion DATETIME2     NULL,
  DateCreation      DATE          NOT NULL CONSTRAINT DF_User_Date DEFAULT (CONVERT(date, GETDATE())),
  CONSTRAINT CK_User_Role CHECK (Role IN (N'eleve', N'parent', N'enseignant', N'secretaire', N'econome', N'prefet_etudes', N'directeur_discipline', N'directeur', N'super_admin')),
  CONSTRAINT CK_User_Canal CHECK (CanalPrefere IN (N'sms', N'whatsapp', N'email'))
);

/* Demande d'ouverture d'un espace, déposée depuis le site public. Elle est
   vérifiée par l'équipe Eduram (numéro d'agrément, identité du demandeur)
   avant la création de l'établissement et du compte de son responsable. */
CREATE TABLE dbo.DemandeOuverture (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  Reference           NVARCHAR(30)  NOT NULL,
  Nom                 NVARCHAR(200) NOT NULL,
  Sigle               NVARCHAR(40)  NOT NULL,
  Type                NVARCHAR(60)  NOT NULL,
  StatutLegal         NVARCHAR(60)  NOT NULL,
  NumeroMinistere     NVARCHAR(80)  NOT NULL,
  Province            NVARCHAR(80)  NOT NULL,
  Ville               NVARCHAR(80)  NOT NULL,
  Commune             NVARCHAR(80)  NULL,
  Adresse             NVARCHAR(250) NULL,
  TelephoneEcole      NVARCHAR(40)  NULL,
  EmailEcole          NVARCHAR(150) NULL,
  EffectifEleves      INT           NULL,
  ResponsableNom      NVARCHAR(80)  NOT NULL,
  ResponsablePostnom  NVARCHAR(80)  NULL,
  ResponsablePrenom   NVARCHAR(80)  NOT NULL,
  ResponsableFonction NVARCHAR(40)  NOT NULL,
  ResponsableEmail    NVARCHAR(150) NOT NULL,
  ResponsableTelephone NVARCHAR(40) NOT NULL,
  Message             NVARCHAR(1000) NULL,
  Statut              NVARCHAR(20)  NOT NULL CONSTRAINT DF_DemOuv_Statut DEFAULT ('en_attente'),
  MotifRefus          NVARCHAR(500) NULL,
  DateDemande         DATETIME2     NOT NULL CONSTRAINT DF_DemOuv_Date DEFAULT (SYSUTCDATETIME()),
  DateTraitement      DATETIME2     NULL,
  TraiteParId         INT           NULL REFERENCES dbo.Utilisateur(Id),
  EtablissementId     INT           NULL REFERENCES dbo.Etablissement(Id),
  CONSTRAINT UQ_DemOuv_Reference UNIQUE (Reference),
  CONSTRAINT CK_DemOuv_Statut CHECK (Statut IN (N'en_attente', N'validee', N'refusee')),
  CONSTRAINT CK_DemOuv_Fonction CHECK (ResponsableFonction IN (N'prefet_etudes', N'directeur', N'promoteur', N'gestionnaire')),
  CONSTRAINT CK_DemOuv_Effectif CHECK (EffectifEleves IS NULL OR EffectifEleves > 0),
  CONSTRAINT CK_DemOuv_Traitement CHECK ((Statut = N'en_attente') OR DateTraitement IS NOT NULL),
  CONSTRAINT CK_DemOuv_Refus CHECK (Statut <> N'refusee' OR MotifRefus IS NOT NULL)
);

CREATE TABLE dbo.JournalActivite (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  UtilisateurId   INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Action          NVARCHAR(80)  NOT NULL,
  CibleType       NVARCHAR(80)  NULL,
  CibleId         NVARCHAR(80)  NULL,
  DateHeure       DATETIME2     NOT NULL CONSTRAINT DF_Journal_Date DEFAULT (SYSUTCDATETIME()),
  AdresseIP       NVARCHAR(60)  NULL
);

CREATE TABLE dbo.AnneeScolaire (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Libelle           NVARCHAR(20) NOT NULL,
  DateDebut         DATE NOT NULL,
  DateFin           DATE NOT NULL,
  Statut            NVARCHAR(40) NOT NULL CONSTRAINT DF_Annee_Statut DEFAULT ('en_cours'),
  CONSTRAINT CK_Annee_Dates CHECK (DateFin > DateDebut),
  CONSTRAINT CK_Annee_Statut CHECK (Statut IN (N'planifiee', N'en_cours', N'cloturee')),
  CONSTRAINT UQ_Annee UNIQUE (EtablissementId, Libelle)
);

CREATE TABLE dbo.Periode (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  AnneeScolaireId     INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  Type                NVARCHAR(40) NOT NULL,
  Numero              INT NOT NULL,
  DateDebut           DATE NOT NULL,
  DateFin             DATE NOT NULL,
  DateProclamation    DATE NULL,
  /* Maximum général de la période, au sens du bulletin EPST. */
  MaximaTotal         INT  NULL,
  Cloturee            BIT  NOT NULL CONSTRAINT DF_Periode_Cloture DEFAULT (0),
  CONSTRAINT CK_Periode_Dates CHECK (DateFin >= DateDebut),
  CONSTRAINT CK_Periode_Type CHECK (Type IN (N'trimestre', N'semestre', N'examen')),
  CONSTRAINT CK_Periode_Maxima CHECK (MaximaTotal IS NULL OR MaximaTotal > 0),
  CONSTRAINT UQ_Periode UNIQUE (AnneeScolaireId, Type, Numero)
);

CREATE TABLE dbo.SectionOption (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Nom               NVARCHAR(100) NOT NULL,
  Cycle             NVARCHAR(40) NOT NULL,
  CONSTRAINT UQ_Section UNIQUE (EtablissementId, Cycle, Nom)
);

CREATE TABLE dbo.Classe (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  AnneeScolaireId   INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  SectionOptionId   INT NULL REFERENCES dbo.SectionOption(Id),
  Niveau            NVARCHAR(80) NOT NULL,
  Nom               NVARCHAR(100) NOT NULL,
  TitulaireId       INT NULL REFERENCES dbo.Utilisateur(Id),
  CapaciteMax       INT NULL,
  Salle             NVARCHAR(40) NULL,
  CONSTRAINT CK_Classe_Capacite CHECK (CapaciteMax IS NULL OR CapaciteMax > 0),
  CONSTRAINT UQ_Classe UNIQUE (AnneeScolaireId, Nom)
);

CREATE TABLE dbo.Cours (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Nom               NVARCHAR(100) NOT NULL,
  Code              NVARCHAR(20) NOT NULL,
  /* Regroupement du bulletin EPST : branches principales, secondaires,
     activités pratiques, conduite. */
  Categorie         NVARCHAR(60)  NULL,
  /* Maximum de points attribué à la branche pour une période. */
  MaximaPeriode     INT NOT NULL CONSTRAINT DF_Cours_Maxima DEFAULT (20),
  OrdreBulletin     INT NULL,
  CONSTRAINT CK_Cours_Categorie CHECK (Categorie IS NULL OR Categorie IN (N'principale', N'secondaire', N'pratique', N'conduite')),
  CONSTRAINT CK_Cours_Maxima CHECK (MaximaPeriode > 0),
  CONSTRAINT UQ_Cours_Code UNIQUE (EtablissementId, Code)
);

CREATE TABLE dbo.ProfilEleve (
  UtilisateurId       INT PRIMARY KEY REFERENCES dbo.Utilisateur(Id),
  /* Copie de l'école de l'élève : chaque école numérote ses matricules. */
  EtablissementId     INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Matricule           NVARCHAR(40) NOT NULL,
  DateNaissance       DATE NULL,
  LieuNaissance       NVARCHAR(100) NULL,
  Sexe                CHAR(1) NULL,
  Adresse             NVARCHAR(250) NULL,
  OptionScolaire      NVARCHAR(100) NULL,
  ClasseActuelleId    INT NULL REFERENCES dbo.Classe(Id),
  StatutScolaire      NVARCHAR(40) NOT NULL CONSTRAINT DF_Eleve_Statut DEFAULT ('actif'),
  TuteurNom           NVARCHAR(80) NULL,
  TuteurPostnom       NVARCHAR(80) NULL,
  TuteurPrenom        NVARCHAR(80) NULL,
  TuteurTelephone     NVARCHAR(40) NULL,
  TuteurEmail         NVARCHAR(150) NULL,
  TuteurProfession    NVARCHAR(100) NULL,
  TuteurAdresse       NVARCHAR(250) NULL,
  TuteurLienParente   NVARCHAR(60) NULL,
  CONSTRAINT CK_Eleve_Sexe CHECK (Sexe IS NULL OR Sexe IN ('M', 'F')),
  CONSTRAINT UQ_Eleve_Matricule UNIQUE (EtablissementId, Matricule)
);

CREATE TABLE dbo.ProfilParent (
  UtilisateurId   INT PRIMARY KEY REFERENCES dbo.Utilisateur(Id),
  Profession      NVARCHAR(100) NULL,
  Adresse         NVARCHAR(250) NULL,
  CanalPrefere    NVARCHAR(40) NULL,
  CONSTRAINT CK_Parent_Canal CHECK (CanalPrefere IS NULL OR CanalPrefere IN (N'sms', N'whatsapp', N'email'))
);

CREATE TABLE dbo.ProfilEnseignant (
  UtilisateurId   INT PRIMARY KEY REFERENCES dbo.Utilisateur(Id),
  EtablissementId INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Matricule       NVARCHAR(40) NOT NULL,
  Diplome         NVARCHAR(150) NULL,
  Specialite      NVARCHAR(100) NULL,
  DateEmbauche    DATE NULL,
  StatutEmploi    NVARCHAR(40) NOT NULL CONSTRAINT DF_Ens_Statut DEFAULT ('actif'),
  CONSTRAINT CK_Ens_Statut CHECK (StatutEmploi IN (N'actif', N'conge', N'suspendu', N'parti')),
  CONSTRAINT UQ_Ens_Matricule UNIQUE (EtablissementId, Matricule)
);

CREATE TABLE dbo.ParentEleve (
  ParentId      INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  EleveId       INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  LienParente   NVARCHAR(60) NULL,
  PRIMARY KEY (ParentId, EleveId)
);

CREATE TABLE dbo.Inscription (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EleveId           INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  ClasseId          INT NOT NULL REFERENCES dbo.Classe(Id),
  AnneeScolaireId   INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  DateInscription   DATE NOT NULL,
  Statut            NVARCHAR(40) NOT NULL CONSTRAINT DF_Insc_Statut DEFAULT ('inscrit'),
  FraisTotalDus     DECIMAL(12,2) NULL,
  CONSTRAINT CK_Insc_Frais CHECK (FraisTotalDus IS NULL OR FraisTotalDus >= 0),
  CONSTRAINT UQ_Inscription UNIQUE (EleveId, AnneeScolaireId)
);

CREATE TABLE dbo.AttributionCours (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EnseignantId      INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  CoursId           INT NOT NULL REFERENCES dbo.Cours(Id),
  ClasseId          INT NOT NULL REFERENCES dbo.Classe(Id),
  AnneeScolaireId   INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  Coefficient       DECIMAL(5,2) NOT NULL CONSTRAINT DF_Attr_Coef DEFAULT (1),
  VolumeHoraireHebdo INT NULL,
  CONSTRAINT CK_Attr_Coef CHECK (Coefficient > 0),
  CONSTRAINT CK_Attr_Volume CHECK (VolumeHoraireHebdo IS NULL OR VolumeHoraireHebdo >= 0),
  CONSTRAINT UQ_Attribution UNIQUE (CoursId, ClasseId, AnneeScolaireId)
);

CREATE TABLE dbo.EmploiDuTemps (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  ClasseId            INT NOT NULL REFERENCES dbo.Classe(Id),
  AttributionCoursId  INT NOT NULL REFERENCES dbo.AttributionCours(Id),
  JourSemaine         NVARCHAR(20) NOT NULL,
  HeureDebut          TIME NOT NULL,
  HeureFin            TIME NOT NULL,
  Salle               NVARCHAR(40) NULL,
  CONSTRAINT CK_Edt_Jour CHECK (JourSemaine IN (N'lundi', N'mardi', N'mercredi', N'jeudi', N'vendredi', N'samedi', N'dimanche')),
  CONSTRAINT CK_Edt_Heures CHECK (HeureFin > HeureDebut)
);

/* Dates importantes de l'établissement (congés, examens, réunions, dates du
   calendrier officiel), marquées dans l'agenda avec un message explicatif. */
CREATE TABLE dbo.EvenementCalendrier (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Titre             NVARCHAR(150) NOT NULL,
  Message           NVARCHAR(2000) NULL,
  Categorie         NVARCHAR(30)  NOT NULL,
  DateDebut         DATE          NOT NULL,
  DateFin           DATE          NOT NULL,
  PublicCible       NVARCHAR(20)  NOT NULL CONSTRAINT DF_Evt_Public DEFAULT ('tous'),
  ClasseId          INT           NULL REFERENCES dbo.Classe(Id),
  CreeParId         INT           NULL REFERENCES dbo.Utilisateur(Id),
  DateCreation      DATETIME2     NOT NULL CONSTRAINT DF_Evt_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_Evt_Dates CHECK (DateFin >= DateDebut),
  CONSTRAINT CK_Evt_Categorie CHECK (Categorie IN (N'conge', N'ferie', N'examen', N'reunion', N'evenement', N'epst', N'administratif')),
  CONSTRAINT CK_Evt_Public CHECK (PublicCible IN (N'tous', N'personnel', N'classe')),
  CONSTRAINT CK_Evt_Classe CHECK ((PublicCible = N'classe' AND ClasseId IS NOT NULL) OR (PublicCible <> N'classe' AND ClasseId IS NULL))
);

CREATE TABLE dbo.Evaluation (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  EleveId             INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  AttributionCoursId  INT NOT NULL REFERENCES dbo.AttributionCours(Id),
  PeriodeId           INT NOT NULL REFERENCES dbo.Periode(Id),
  Type                NVARCHAR(40) NOT NULL,
  Intitule            NVARCHAR(200) NOT NULL,
  PointsObtenus       DECIMAL(8,2) NOT NULL,
  PointsMax           DECIMAL(8,2) NOT NULL,
  DateEvaluation      DATE NOT NULL,
  Publie              BIT NOT NULL CONSTRAINT DF_Eval_Publie DEFAULT (1),
  SaisiParId          INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  /* Moment réel de la saisie, distinct de la date de l'épreuve. */
  DateCreation        DATETIME2 NOT NULL CONSTRAINT DF_Eval_Creation DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_Eval_Type CHECK (Type IN (N'interrogation', N'devoir', N'tp', N'examen')),
  CONSTRAINT CK_Eval_Points CHECK (PointsMax > 0 AND PointsObtenus >= 0 AND PointsObtenus <= PointsMax)
);

CREATE TABLE dbo.Devoir (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  AttributionCoursId  INT NOT NULL REFERENCES dbo.AttributionCours(Id),
  Titre               NVARCHAR(200) NOT NULL,
  Description         NVARCHAR(MAX) NULL,
  Type                NVARCHAR(40) NOT NULL,
  DatePublication     DATE NOT NULL,
  DateLimite          DATE NOT NULL,
  NoteSur             DECIMAL(8,2) NULL,
  CONSTRAINT CK_Devoir_Type CHECK (Type IN (N'devoir', N'exercices', N'projet', N'lecture')),
  CONSTRAINT CK_Devoir_Dates CHECK (DateLimite >= DatePublication),
  CONSTRAINT CK_Devoir_Note CHECK (NoteSur IS NULL OR NoteSur > 0)
);

CREATE TABLE dbo.SoumissionDevoir (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  DevoirId        INT NOT NULL REFERENCES dbo.Devoir(Id),
  EleveId         INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  DateSoumission  DATE NULL,
  FichierUrl      NVARCHAR(300) NULL,
  Statut          NVARCHAR(40) NOT NULL,
  NoteObtenue     DECIMAL(8,2) NULL,
  CONSTRAINT CK_Soum_Statut CHECK (Statut IN (N'remis', N'non_remis', N'en_retard')),
  CONSTRAINT UQ_Soumission UNIQUE (DevoirId, EleveId)
);

CREATE TABLE dbo.Presence (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  EleveId             INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  ClasseId            INT NOT NULL REFERENCES dbo.Classe(Id),
  AttributionCoursId  INT NULL REFERENCES dbo.AttributionCours(Id),
  DatePresence        DATE NOT NULL,
  Statut              NVARCHAR(40) NOT NULL,
  Justificatif        NVARCHAR(300) NULL,
  /* Renseignés quand une demande du tuteur a été acceptée par le secrétariat. */
  StatutJustification NVARCHAR(40) NULL,
  JustifieeParId      INT NULL REFERENCES dbo.Utilisateur(Id),
  DateJustification   DATETIME2 NULL,
  SaisiParId          INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  CONSTRAINT CK_Presence_Statut CHECK (Statut IN (N'present', N'retard', N'absent', N'absent_justifie')),
  CONSTRAINT CK_Presence_Justif CHECK (StatutJustification IS NULL OR StatutJustification IN (N'en_attente', N'acceptee', N'refusee'))
);

CREATE TABLE dbo.Annonce (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  AuteurId          INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Titre             NVARCHAR(200) NOT NULL,
  Contenu           NVARCHAR(MAX) NOT NULL,
  RolesCibles       NVARCHAR(200) NOT NULL,
  Epinglee          BIT NOT NULL CONSTRAINT DF_Ann_Pin DEFAULT (0),
  DatePublication   DATE NOT NULL
);

CREATE TABLE dbo.Message (
  Id                    INT IDENTITY(1,1) PRIMARY KEY,
  ExpediteurId          INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  DestinataireId        INT NULL REFERENCES dbo.Utilisateur(Id),
  DestinataireRole      NVARCHAR(40) NULL,
  DestinataireClasseId  INT NULL REFERENCES dbo.Classe(Id),
  Objet                 NVARCHAR(200) NOT NULL,
  Contenu               NVARCHAR(MAX) NOT NULL,
  PieceJointeUrl        NVARCHAR(300) NULL,
  DateEnvoi             DATETIME2 NOT NULL CONSTRAINT DF_Msg_Date DEFAULT (SYSUTCDATETIME()),
  Lu                    BIT NOT NULL CONSTRAINT DF_Msg_Lu DEFAULT (0)
);

CREATE TABLE dbo.Notification (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  UtilisateurId   INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Type            NVARCHAR(60) NOT NULL,
  Contenu         NVARCHAR(500) NOT NULL,
  LienAction      NVARCHAR(200) NULL,
  Canal           NVARCHAR(40) NOT NULL,
  Lu              BIT NOT NULL CONSTRAINT DF_Notif_Lu DEFAULT (0),
  DateCreation    DATETIME2 NOT NULL CONSTRAINT DF_Notif_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_Notif_Canal CHECK (Canal IN (N'application', N'sms', N'whatsapp', N'email'))
);

CREATE TABLE dbo.FraisScolaire (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NOT NULL REFERENCES dbo.Etablissement(Id),
  AnneeScolaireId   INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  Libelle           NVARCHAR(150) NOT NULL,
  Montant           DECIMAL(12,2) NOT NULL,
  Devise            NVARCHAR(10) NOT NULL CONSTRAINT DF_Frais_Devise DEFAULT ('USD'),
  NiveauCible       NVARCHAR(80) NULL,
  ClasseId          INT NULL REFERENCES dbo.Classe(Id),
  Echeance          DATE NULL,
  CONSTRAINT CK_Frais_Montant CHECK (Montant > 0),
  CONSTRAINT CK_Frais_Devise CHECK (Devise IN (N'USD', N'CDF'))
);

CREATE TABLE dbo.Facture (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EleveId           INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  FraisScolaireId   INT NOT NULL REFERENCES dbo.FraisScolaire(Id),
  AnneeScolaireId   INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  MontantDu         DECIMAL(12,2) NOT NULL,
  MontantPaye       DECIMAL(12,2) NOT NULL CONSTRAINT DF_Fact_Paye DEFAULT (0),
  Solde             DECIMAL(12,2) NOT NULL,
  Devise            NVARCHAR(10) NOT NULL CONSTRAINT DF_Fact_Devise DEFAULT ('USD'),
  Statut            NVARCHAR(40) NOT NULL,
  DateEcheance      DATE NULL,
  CONSTRAINT CK_Facture_Montants CHECK (MontantDu >= 0 AND MontantPaye >= 0 AND Solde >= 0),
  CONSTRAINT CK_Facture_Devise CHECK (Devise IN (N'USD', N'CDF')),
  CONSTRAINT CK_Facture_Statut CHECK (Statut IN (N'impaye', N'partiel', N'solde')),
  CONSTRAINT UQ_Facture UNIQUE (EleveId, FraisScolaireId)
);

CREATE TABLE dbo.Paiement (
  Id          INT IDENTITY(1,1) PRIMARY KEY,
  /* Copie de l'école de la facture : porte l'unicité des numéros de reçu. */
  EtablissementId INT NOT NULL REFERENCES dbo.Etablissement(Id),
  FactureId   INT NOT NULL REFERENCES dbo.Facture(Id),
  Montant     DECIMAL(12,2) NOT NULL,
  Devise      NVARCHAR(10) NOT NULL,
  /* Un tuteur paie souvent en CDF une facture libellée en USD : on conserve le
     taux appliqué et la contre-valeur imputée à la facture. */
  TauxApplique      DECIMAL(12,4) NULL,
  MontantEquivalent DECIMAL(12,2) NULL,
  Methode     NVARCHAR(40) NOT NULL,
  Operateur   NVARCHAR(80) NULL,
  NumeroPayeur NVARCHAR(40) NULL,
  Reference   NVARCHAR(80) NOT NULL,
  RecuNumero  NVARCHAR(40) NULL,
  RecuUrl     NVARCHAR(300) NULL,
  Statut      NVARCHAR(40) NOT NULL,
  EncaisseParId INT NULL REFERENCES dbo.Utilisateur(Id),
  DatePaiement DATE NOT NULL,
  /* Moment réel de l'enregistrement, pour le contrôle de caisse. */
  DateCreation DATETIME2 NOT NULL CONSTRAINT DF_Paiement_Creation DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_Paiement_Montant CHECK (Montant > 0),
  CONSTRAINT CK_Paiement_Devise CHECK (Devise IN (N'USD', N'CDF')),
  CONSTRAINT CK_Paiement_Taux CHECK (TauxApplique IS NULL OR TauxApplique > 0),
  CONSTRAINT CK_Paiement_Statut CHECK (Statut IN (N'en_attente', N'confirme', N'echoue', N'annule')),
  CONSTRAINT CK_Paiement_Methode CHECK (Methode IN (N'mobile_money', N'especes', N'virement', N'cheque', N'm_pesa', N'orange_money', N'airtel_money', N'afrimoney'))
);

CREATE TABLE dbo.TauxChange (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId INT NOT NULL REFERENCES dbo.Etablissement(Id),
  DeviseSource    NVARCHAR(10) NOT NULL,
  DeviseCible     NVARCHAR(10) NOT NULL,
  Taux            DECIMAL(12,4) NOT NULL,
  DateEffet       DATE NOT NULL,
  DefiniParId     INT NULL REFERENCES dbo.Utilisateur(Id),
  CONSTRAINT CK_Taux_Devises CHECK (DeviseSource IN (N'USD', N'CDF') AND DeviseCible IN (N'USD', N'CDF') AND DeviseSource <> DeviseCible),
  CONSTRAINT CK_Taux_Valeur CHECK (Taux > 0)
);

CREATE TABLE dbo.OperateurPaiement (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Cle             NVARCHAR(40)  NOT NULL,
  Libelle         NVARCHAR(80)  NOT NULL,
  NumeroMarchand  NVARCHAR(40)  NULL,
  Devises         NVARCHAR(40)  NOT NULL CONSTRAINT DF_Operateur_Devises DEFAULT ('CDF,USD'),
  Actif           BIT           NOT NULL CONSTRAINT DF_Operateur_Actif DEFAULT (1),
  Ordre           INT           NULL,
  CONSTRAINT UQ_Operateur UNIQUE (EtablissementId, Cle)
);

CREATE TABLE dbo.AbonnementPlateforme (
  Id                    INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId       INT NOT NULL REFERENCES dbo.Etablissement(Id),
  [Plan]                NVARCHAR(40) NOT NULL,
  PrixParEleve          DECIMAL(12,2) NOT NULL,
  NombreElevesFactures  INT NOT NULL,
  DateDebut             DATE NOT NULL,
  DateRenouvellement    DATE NOT NULL,
  Statut                NVARCHAR(40) NOT NULL
);

/* ------------------------------------------------------------------ */
/* Modules activables par établissement                                */
/* ------------------------------------------------------------------ */

/* Une ligne par module et par école. L'absence de ligne vaut la valeur par
   défaut du catalogue défini dans @eduram/shared. */
CREATE TABLE dbo.ConfigurationModule (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId INT NOT NULL REFERENCES dbo.Etablissement(Id),
  CleModule       NVARCHAR(60) NOT NULL,
  Actif           BIT NOT NULL CONSTRAINT DF_ConfMod_Actif DEFAULT (1),
  Ordre           INT NULL,
  ModifieParId    INT NULL REFERENCES dbo.Utilisateur(Id),
  DateModification DATETIME2 NOT NULL CONSTRAINT DF_ConfMod_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT UQ_ConfMod UNIQUE (EtablissementId, CleModule)
);

/* ------------------------------------------------------------------ */
/* SOI - suivi des observations et interventions                        */
/* ------------------------------------------------------------------ */

/* Banque de descripteurs gradués. EtablissementId NULL = descripteur du
   catalogue commun, repris par toutes les écoles. */
CREATE TABLE dbo.DescripteurSOI (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId INT NULL REFERENCES dbo.Etablissement(Id),
  Categorie       NVARCHAR(40)  NOT NULL,
  Libelle         NVARCHAR(200) NOT NULL,
  /* 1 = comportement positif … 4 = comportement grave. */
  Gravite         INT NOT NULL CONSTRAINT DF_Desc_Gravite DEFAULT (1),
  Actif           BIT NOT NULL CONSTRAINT DF_Desc_Actif DEFAULT (1),
  CONSTRAINT CK_Desc_Categorie CHECK (Categorie IN (N'positif', N'a_surveiller', N'a_modifier', N'grave')),
  CONSTRAINT CK_Desc_Gravite CHECK (Gravite BETWEEN 1 AND 4)
);

CREATE TABLE dbo.Observation (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EleveId         INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  DescripteurId   INT NOT NULL REFERENCES dbo.DescripteurSOI(Id),
  AuteurId        INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  ClasseId        INT NULL REFERENCES dbo.Classe(Id),
  DateObservation DATE NOT NULL,
  Lieu            NVARCHAR(80)  NULL,
  Commentaire     NVARCHAR(MAX) NULL,
  PartageParent   BIT NOT NULL CONSTRAINT DF_Obs_PartParent DEFAULT (0),
  PartageEleve    BIT NOT NULL CONSTRAINT DF_Obs_PartEleve DEFAULT (0),
  DateCreation    DATETIME2 NOT NULL CONSTRAINT DF_Obs_Date DEFAULT (SYSUTCDATETIME())
);

CREATE TABLE dbo.Intervention (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EleveId           INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  /* Renseigné quand l'intervention répond à une observation précise. */
  ObservationId     INT NULL REFERENCES dbo.Observation(Id),
  AuteurId          INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Type              NVARCHAR(60)  NOT NULL,
  Libelle           NVARCHAR(200) NOT NULL,
  Description       NVARCHAR(MAX) NULL,
  DateIntervention  DATE NOT NULL,
  Resultat          NVARCHAR(60)  NULL,
  PartageParent     BIT NOT NULL CONSTRAINT DF_Interv_PartParent DEFAULT (0),
  DateCreation      DATETIME2 NOT NULL CONSTRAINT DF_Interv_Date DEFAULT (SYSUTCDATETIME())
);

/* Règle d'alerte : au-delà de N observations d'une catégorie sur une fenêtre
   de jours, les rôles listés sont notifiés. */
CREATE TABLE dbo.ProtocoleAlerte (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId     INT NOT NULL REFERENCES dbo.Etablissement(Id),
  Nom                 NVARCHAR(150) NOT NULL,
  CategorieDeclencheur NVARCHAR(40) NOT NULL,
  GraviteMinimale     INT NOT NULL CONSTRAINT DF_Proto_Gravite DEFAULT (2),
  SeuilOccurrences    INT NOT NULL CONSTRAINT DF_Proto_Seuil DEFAULT (3),
  FenetreJours        INT NOT NULL CONSTRAINT DF_Proto_Fenetre DEFAULT (30),
  RolesNotifies       NVARCHAR(200) NOT NULL,
  NotifierTuteur      BIT NOT NULL CONSTRAINT DF_Proto_Tuteur DEFAULT (0),
  Actif               BIT NOT NULL CONSTRAINT DF_Proto_Actif DEFAULT (1),
  CreeParId           INT NULL REFERENCES dbo.Utilisateur(Id),
  CONSTRAINT CK_Proto_Valeurs CHECK (GraviteMinimale BETWEEN 1 AND 4 AND SeuilOccurrences > 0 AND FenetreJours > 0)
);

CREATE TABLE dbo.DeclenchementProtocole (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  ProtocoleId         INT NOT NULL REFERENCES dbo.ProtocoleAlerte(Id),
  EleveId             INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  ObservationId       INT NULL REFERENCES dbo.Observation(Id),
  NombreOccurrences   INT NOT NULL,
  DateDeclenchement   DATETIME2 NOT NULL CONSTRAINT DF_Decl_Date DEFAULT (SYSUTCDATETIME()),
  Traite              BIT NOT NULL CONSTRAINT DF_Decl_Traite DEFAULT (0),
  TraiteParId         INT NULL REFERENCES dbo.Utilisateur(Id),
  DateTraitement      DATETIME2 NULL,
  Commentaire         NVARCHAR(MAX) NULL
);

/* ------------------------------------------------------------------ */
/* Ressources partagées                                                */
/* ------------------------------------------------------------------ */

CREATE TABLE dbo.DossierRessource (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId INT NOT NULL REFERENCES dbo.Etablissement(Id),
  ProprietaireId  INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Nom             NVARCHAR(150) NOT NULL,
  ParentDossierId INT NULL REFERENCES dbo.DossierRessource(Id),
  /* etablissement | cours */
  Portee          NVARCHAR(40) NOT NULL CONSTRAINT DF_Dossier_Portee DEFAULT ('cours'),
  DateCreation    DATETIME2 NOT NULL CONSTRAINT DF_Dossier_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_Dossier_Portee CHECK (Portee IN (N'etablissement', N'cours'))
);

CREATE TABLE dbo.Ressource (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  DossierId           INT NULL REFERENCES dbo.DossierRessource(Id),
  EtablissementId     INT NOT NULL REFERENCES dbo.Etablissement(Id),
  ProprietaireId      INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  AttributionCoursId  INT NULL REFERENCES dbo.AttributionCours(Id),
  Titre               NVARCHAR(200) NOT NULL,
  /* lien | fichier | video */
  Type                NVARCHAR(40)  NOT NULL CONSTRAINT DF_Ress_Type DEFAULT ('lien'),
  Url                 NVARCHAR(500) NULL,
  TailleKo            INT NULL,
  Note                NVARCHAR(MAX) NULL,
  DateCreation        DATETIME2 NOT NULL CONSTRAINT DF_Ress_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_Ress_Type CHECK (Type IN (N'lien', N'fichier', N'video'))
);

/* Partage d'une ressource vers une classe, avec choix du public. */
CREATE TABLE dbo.RessourceClasse (
  RessourceId       INT NOT NULL REFERENCES dbo.Ressource(Id),
  ClasseId          INT NOT NULL REFERENCES dbo.Classe(Id),
  VisibleEleves     BIT NOT NULL CONSTRAINT DF_RessCl_Eleves DEFAULT (1),
  VisibleParents    BIT NOT NULL CONSTRAINT DF_RessCl_Parents DEFAULT (1),
  DatePartage       DATETIME2 NOT NULL CONSTRAINT DF_RessCl_Date DEFAULT (SYSUTCDATETIME()),
  PRIMARY KEY (RessourceId, ClasseId)
);

/* ------------------------------------------------------------------ */
/* Réinscription en ligne                                              */
/* ------------------------------------------------------------------ */

CREATE TABLE dbo.CampagneReinscription (
  Id                      INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId         INT NOT NULL REFERENCES dbo.Etablissement(Id),
  AnneeScolaireSourceId   INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  AnneeScolaireCibleId    INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  Libelle                 NVARCHAR(150) NOT NULL,
  DateOuverture           DATE NOT NULL,
  DateFermeture           DATE NOT NULL,
  MessageAccueil          NVARCHAR(MAX) NULL,
  Statut                  NVARCHAR(40) NOT NULL CONSTRAINT DF_Campagne_Statut DEFAULT ('ouverte'),
  CreeParId               INT NULL REFERENCES dbo.Utilisateur(Id),
  CONSTRAINT CK_Campagne_Dates CHECK (DateFermeture >= DateOuverture)
);

CREATE TABLE dbo.DemandeReinscription (
  Id                  INT IDENTITY(1,1) PRIMARY KEY,
  CampagneId          INT NOT NULL REFERENCES dbo.CampagneReinscription(Id),
  EleveId             INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  ParentId            INT NULL REFERENCES dbo.Utilisateur(Id),
  ClasseSouhaiteeId   INT NULL REFERENCES dbo.Classe(Id),
  /* en_attente | confirmee | validee | refusee | abandon */
  Statut              NVARCHAR(40) NOT NULL CONSTRAINT DF_DemRe_Statut DEFAULT ('en_attente'),
  DateDemande         DATETIME2 NULL,
  CommentaireParent   NVARCHAR(MAX) NULL,
  TuteurTelephone     NVARCHAR(40) NULL,
  TuteurEmail         NVARCHAR(150) NULL,
  AdresseMiseAJour    NVARCHAR(250) NULL,
  CommentaireEcole    NVARCHAR(MAX) NULL,
  TraiteParId         INT NULL REFERENCES dbo.Utilisateur(Id),
  DateTraitement      DATETIME2 NULL,
  InscriptionId       INT NULL REFERENCES dbo.Inscription(Id),
  CONSTRAINT UQ_DemRe UNIQUE (CampagneId, EleveId),
  CONSTRAINT CK_DemRe_Statut CHECK (Statut IN (N'en_attente', N'confirmee', N'validee', N'refusee', N'abandon'))
);

/* ------------------------------------------------------------------ */
/* Justification d'absence par le tuteur                               */
/* ------------------------------------------------------------------ */

/* PresenceId est NULL lorsque le tuteur annonce une absence à venir : la ligne
   de présence n'existe pas encore. */
CREATE TABLE dbo.DemandeJustification (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  PresenceId        INT NULL REFERENCES dbo.Presence(Id),
  EleveId           INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  DemandeParId      INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Categorie         NVARCHAR(60) NOT NULL,
  Motif             NVARCHAR(MAX) NOT NULL,
  DateDebut         DATE NOT NULL,
  DateFin           DATE NOT NULL,
  PieceJointeUrl    NVARCHAR(300) NULL,
  /* en_attente | acceptee | refusee */
  Statut            NVARCHAR(40) NOT NULL CONSTRAINT DF_DemJust_Statut DEFAULT ('en_attente'),
  CommentaireEcole  NVARCHAR(MAX) NULL,
  TraiteParId       INT NULL REFERENCES dbo.Utilisateur(Id),
  DateTraitement    DATETIME2 NULL,
  DateDemande       DATETIME2 NOT NULL CONSTRAINT DF_DemJust_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT CK_DemJust_Statut CHECK (Statut IN (N'en_attente', N'acceptee', N'refusee')),
  CONSTRAINT CK_DemJust_Categorie CHECK (Categorie IN (N'maladie', N'deuil', N'voyage', N'rendez_vous', N'obligation_familiale', N'transport', N'autre')),
  CONSTRAINT CK_DemJust_Dates CHECK (DateFin >= DateDebut)
);

/* Fichier joint par le tuteur (PDF, JPG ou PNG), conservé en base64. */
CREATE TABLE dbo.PieceJustificative (
  Id          INT IDENTITY(1,1) PRIMARY KEY,
  DemandeId   INT NOT NULL REFERENCES dbo.DemandeJustification(Id),
  NomFichier  NVARCHAR(150) NOT NULL,
  TypeMime    NVARCHAR(60) NOT NULL,
  Taille      INT NOT NULL,
  Contenu     NVARCHAR(MAX) NOT NULL,
  DateAjout   DATETIME2 NOT NULL CONSTRAINT DF_Piece_Date DEFAULT (SYSUTCDATETIME()),
  CONSTRAINT UQ_Piece_Demande UNIQUE (DemandeId)
);

/* Un parent ne retire pas lui-même un enfant de son compte : l'école décide. */
CREATE TABLE dbo.DemandeRetraitEnfant (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  ParentId          INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  EleveId           INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  Motif             NVARCHAR(500) NULL,
  Statut            NVARCHAR(40) NOT NULL CONSTRAINT DF_DemRetrait_Statut DEFAULT ('en_attente'),
  CommentaireEcole  NVARCHAR(500) NULL,
  TraiteParId       INT NULL REFERENCES dbo.Utilisateur(Id),
  DateDemande       DATETIME2 NOT NULL CONSTRAINT DF_DemRetrait_Date DEFAULT (SYSUTCDATETIME()),
  DateTraitement    DATETIME2 NULL,
  CONSTRAINT CK_DemRetrait_Statut CHECK (Statut IN (N'en_attente', N'acceptee', N'refusee'))
);

/* ------------------------------------------------------------------ */
/* Bulletins archivés                                                  */
/* ------------------------------------------------------------------ */

/* PeriodeId NULL = bulletin annuel de synthèse. */
CREATE TABLE dbo.Bulletin (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  EleveId         INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  AnneeScolaireId INT NOT NULL REFERENCES dbo.AnneeScolaire(Id),
  PeriodeId       INT NULL REFERENCES dbo.Periode(Id),
  ClasseId        INT NOT NULL REFERENCES dbo.Classe(Id),
  TotalPoints     DECIMAL(10,2) NULL,
  MaximaPoints    DECIMAL(10,2) NULL,
  Pourcentage     DECIMAL(6,2) NULL,
  Place           INT NULL,
  EffectifClasse  INT NULL,
  Mention         NVARCHAR(40) NULL,
  Format          NVARCHAR(40) NOT NULL CONSTRAINT DF_Bull_Format DEFAULT ('epst'),
  FichierUrl      NVARCHAR(300) NULL,
  Publie          BIT NOT NULL CONSTRAINT DF_Bull_Publie DEFAULT (0),
  GenereParId     INT NULL REFERENCES dbo.Utilisateur(Id),
  DateGeneration  DATETIME2 NOT NULL CONSTRAINT DF_Bull_Date DEFAULT (SYSUTCDATETIME())
);

/* ------------------------------------------------------------------ */
/* Notifications sortantes et synchronisation hors ligne               */
/* ------------------------------------------------------------------ */

/* File d'envoi SMS / WhatsApp / e-mail. Un travailleur la vide par lots, ce qui
   permet de survivre aux coupures réseau sans perdre de message. */
CREATE TABLE dbo.MessageSortant (
  Id                INT IDENTITY(1,1) PRIMARY KEY,
  EtablissementId   INT NULL REFERENCES dbo.Etablissement(Id),
  UtilisateurId     INT NULL REFERENCES dbo.Utilisateur(Id),
  Destinataire      NVARCHAR(150) NOT NULL,
  /* sms | whatsapp | email */
  Canal             NVARCHAR(40) NOT NULL,
  Gabarit           NVARCHAR(60) NULL,
  Contenu           NVARCHAR(1000) NOT NULL,
  /* en_file | envoye | echec | abandonne */
  Statut            NVARCHAR(40) NOT NULL CONSTRAINT DF_MsgSort_Statut DEFAULT ('en_file'),
  Tentatives        INT NOT NULL CONSTRAINT DF_MsgSort_Tent DEFAULT (0),
  DerniereErreur    NVARCHAR(300) NULL,
  ReferenceExterne  NVARCHAR(80) NULL,
  DateCreation      DATETIME2 NOT NULL CONSTRAINT DF_MsgSort_Date DEFAULT (SYSUTCDATETIME()),
  DateEnvoi         DATETIME2 NULL,
  CONSTRAINT CK_MsgSort_Canal CHECK (Canal IN (N'sms', N'whatsapp', N'email')),
  CONSTRAINT CK_MsgSort_Statut CHECK (Statut IN (N'en_file', N'envoye', N'echec', N'abandonne'))
);

/* Idempotence des saisies faites hors ligne : CleLocale est l'identifiant
   généré par le navigateur, rejoué tant que le serveur n'a pas confirmé. */
CREATE TABLE dbo.FileSynchronisation (
  Id              INT IDENTITY(1,1) PRIMARY KEY,
  UtilisateurId   INT NOT NULL REFERENCES dbo.Utilisateur(Id),
  CleLocale       NVARCHAR(80) NOT NULL,
  TypeOperation   NVARCHAR(60) NOT NULL,
  Charge          NVARCHAR(MAX) NOT NULL,
  Statut          NVARCHAR(40) NOT NULL CONSTRAINT DF_Sync_Statut DEFAULT ('recu'),
  Erreur          NVARCHAR(300) NULL,
  DateReception   DATETIME2 NOT NULL CONSTRAINT DF_Sync_Date DEFAULT (SYSUTCDATETIME()),
  DateTraitement  DATETIME2 NULL,
  CONSTRAINT UQ_Sync_Cle UNIQUE (UtilisateurId, CleLocale)
);
GO

CREATE INDEX IX_Utilisateur_Etab ON dbo.Utilisateur(EtablissementId);
CREATE INDEX IX_Classe_Etab ON dbo.Classe(EtablissementId);
CREATE INDEX IX_Evaluation_Eleve ON dbo.Evaluation(EleveId);
CREATE INDEX IX_Presence_Eleve ON dbo.Presence(EleveId);
CREATE INDEX IX_Facture_Eleve ON dbo.Facture(EleveId);

/* Email et Telephone sont facultatifs mais uniques quand ils sont renseignés :
   l'un ou l'autre sert d'identifiant de connexion. */
CREATE UNIQUE INDEX UX_Utilisateur_Email
  ON dbo.Utilisateur(Email) WHERE Email IS NOT NULL;
CREATE UNIQUE INDEX UX_Utilisateur_Telephone
  ON dbo.Utilisateur(Telephone) WHERE Telephone IS NOT NULL;

/* Une seule demande d'ouverture en cours par numéro d'agrément. */
CREATE UNIQUE INDEX UX_DemOuv_EnAttente
  ON dbo.DemandeOuverture(NumeroMinistere) WHERE Statut = N'en_attente';

/* Une seule demande de retrait en cours par parent et par enfant. */
CREATE UNIQUE INDEX UX_DemRetrait_EnAttente
  ON dbo.DemandeRetraitEnfant(ParentId, EleveId) WHERE Statut = N'en_attente';

CREATE INDEX IX_Evenement_Dates ON dbo.EvenementCalendrier(EtablissementId, DateDebut, DateFin);
CREATE INDEX IX_Eleve_Matricule ON dbo.ProfilEleve(Matricule);
/* Un seul appel par élève et par jour ; un seul relevé par cours et par jour. */
CREATE UNIQUE INDEX UX_Presence_Jour
  ON dbo.Presence(EleveId, DatePresence) WHERE AttributionCoursId IS NULL;
CREATE UNIQUE INDEX UX_Presence_Cours
  ON dbo.Presence(EleveId, DatePresence, AttributionCoursId) WHERE AttributionCoursId IS NOT NULL;
/* Un bulletin par élève et par période, plus un bulletin annuel (PeriodeId NULL). */
CREATE UNIQUE INDEX UX_Bulletin_Periode
  ON dbo.Bulletin(EleveId, AnneeScolaireId, PeriodeId) WHERE PeriodeId IS NOT NULL;
CREATE UNIQUE INDEX UX_Bulletin_Annuel
  ON dbo.Bulletin(EleveId, AnneeScolaireId) WHERE PeriodeId IS NULL;
CREATE UNIQUE INDEX UX_Paiement_Recu
  ON dbo.Paiement(EtablissementId, RecuNumero) WHERE RecuNumero IS NOT NULL;
/* Index des recherches les plus fréquentes. */
CREATE INDEX IX_Presence_Classe ON dbo.Presence(ClasseId, DatePresence);
CREATE INDEX IX_Evaluation_Attribution ON dbo.Evaluation(AttributionCoursId, PeriodeId);
CREATE INDEX IX_Notification_Utilisateur ON dbo.Notification(UtilisateurId, Lu);
CREATE INDEX IX_Message_Destinataire ON dbo.Message(DestinataireId, Lu);
CREATE INDEX IX_Paiement_Facture ON dbo.Paiement(FactureId);
CREATE INDEX IX_ParentEleve_Eleve ON dbo.ParentEleve(EleveId);
CREATE INDEX IX_Attribution_Enseignant ON dbo.AttributionCours(EnseignantId, AnneeScolaireId);
CREATE INDEX IX_Observation_Eleve ON dbo.Observation(EleveId, DateObservation);
CREATE INDEX IX_Intervention_Eleve ON dbo.Intervention(EleveId, DateIntervention);
CREATE INDEX IX_Ressource_Attribution ON dbo.Ressource(AttributionCoursId);
CREATE INDEX IX_DemJust_Eleve ON dbo.DemandeJustification(EleveId, Statut);
CREATE INDEX IX_DemRe_Campagne ON dbo.DemandeReinscription(CampagneId, Statut);
CREATE INDEX IX_Bulletin_Eleve ON dbo.Bulletin(EleveId, AnneeScolaireId);
CREATE INDEX IX_MsgSortant_Statut ON dbo.MessageSortant(Statut, DateCreation);
CREATE INDEX IX_EmploiDuTemps_Classe ON dbo.EmploiDuTemps(ClasseId, JourSemaine);
GO
